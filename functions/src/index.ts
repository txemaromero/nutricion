/**
 * Cloud Functions of Nutrición. They are the only writers of the shared
 * product cache, products/{barcode} (firestore.rules):
 * - lookupProduct (D-25): the app asks for a barcode that is missing (or
 *   stale) in the cache; the function asks Open Food Facts and caches the
 *   answer. It also checks products registered by users against OFF every
 *   30 days (D-31).
 * - registerProduct (D-28): the app registers a product nobody knows; the
 *   function checks first that Open Food Facts does not know it either.
 * - syncFoodAlerts (D-33): every 6 hours, copies the new AESAN food alerts
 *   to foodAlerts/{id}, which the app reads (it never writes them).
 *
 * Built with esbuild into lib/index.js together with the app code it shares
 * (src/domain, src/data/off, src/types): `npm --prefix functions run build`.
 */
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import {
  HttpsError,
  onCall,
  type CallableOptions,
  type CallableRequest,
  type FunctionsErrorCode,
} from 'firebase-functions/https';
import { defineBoolean, defineString } from 'firebase-functions/params';
import { onSchedule } from 'firebase-functions/scheduler';

import { AESAN_LIST_PATH, alertPath, fetchAesanPage } from '@/data/aesan/aesanClient';
import { parseAlertList, parseAlertPage } from '@/data/aesan/parseAesan';
import { FUNCTIONS_REGION, SCHEDULED_FUNCTIONS_REGION } from '@/data/firebase/config';
import { fetchOffProduct, OffError, type OffErrorKind } from '@/data/off/offClient';
import { normalizeBarcode } from '@/domain/product/barcode';
import { isProductPhotoUrl } from '@/domain/product/photo';
import { lookupOnServer, type LookupResponse } from '@/domain/product/serverLookup';
import { syncFoodAlerts as syncAlerts } from '@/domain/alerts/sync';
import { registerOnServer, type RegisterResponse } from '@/domain/product/serverRegistration';
import { userProductInputSchema } from '@/types';

import { knownAlertIds, saveAlert } from './alertsAdmin';
import {
  createUserProduct,
  getCachedProduct,
  getOffMissDate,
  markUserProductChecked,
  saveOffCopy,
  saveOffMiss,
} from './productsAdmin';

/** Contact for the User-Agent Open Food Facts requires (functions/.env.<project>). */
const offContactEmail = defineString('OFF_CONTACT_EMAIL', {
  default: '',
  description: 'Email de contacto para el User-Agent de Open Food Facts',
});

/**
 * App Check is required by default. During the rollout (until the app sends
 * valid tokens) it can be switched off with ENFORCE_APP_CHECK=false. The
 * emulator never enforces it: it has no real App Check.
 */
const enforceAppCheck = defineBoolean('ENFORCE_APP_CHECK', {
  default: true,
  description: 'Rechazar las llamadas sin un token válido de App Check',
});
const inEmulator = process.env.FUNCTIONS_EMULATOR === 'true';

initializeApp();
const db = getFirestore();
db.settings({ ignoreUndefinedProperties: true });

const CALLABLE_OPTIONS: CallableOptions = {
  region: FUNCTIONS_REGION,
  enforceAppCheck: inEmulator ? false : enforceAppCheck,
  // Up to two OFF attempts of 8 s plus backoff fit with room to spare.
  timeoutSeconds: 30,
  memory: '256MiB',
  // Caps the cost of a burst (and the pressure on Open Food Facts).
  maxInstances: 10,
};

const ERROR_CODES: Record<OffErrorKind, FunctionsErrorCode> = {
  network: 'unavailable',
  server: 'unavailable',
  timeout: 'deadline-exceeded',
  rate_limited: 'resource-exhausted',
};

function requireUser(request: CallableRequest<unknown>, message: string): string {
  if (!request.auth) throw new HttpsError('unauthenticated', message);
  return request.auth.uid;
}

/** Open Food Facts problems keep their kind, so the app shows the same messages. */
function toHttpsError(error: unknown, name: string, message: string): HttpsError {
  if (error instanceof OffError) {
    return new HttpsError(ERROR_CODES[error.kind], error.message, { kind: error.kind });
  }
  // Never log product or user data.
  logger.error(`${name} failed`, { name: (error as Error)?.name });
  return new HttpsError('internal', message);
}

const fetchOff = (barcode: string) =>
  fetchOffProduct(barcode, { contactEmail: offContactEmail.value() });

/** The project's bucket (FIREBASE_CONFIG is set by Cloud Functions and the emulator). */
function storageBucket(): string {
  try {
    const config = JSON.parse(process.env.FIREBASE_CONFIG ?? '{}') as { storageBucket?: string };
    return config.storageBucket ?? '';
  } catch {
    return '';
  }
}

export const lookupProduct = onCall<{ barcode?: unknown }, Promise<LookupResponse>>(
  CALLABLE_OPTIONS,
  async (request) => {
    requireUser(request, 'Hay que iniciar sesión para consultar productos.');
    const code = normalizeBarcode(String(request.data?.barcode ?? ''));
    if (!code.ok) throw new HttpsError('invalid-argument', 'Código de barras no válido.');

    try {
      return await lookupOnServer(code.code, {
        getCached: (barcode) => getCachedProduct(db, barcode),
        saveOff: (product) => saveOffCopy(db, product),
        fetchOff,
        saveMiss: (barcode) => saveOffMiss(db, barcode),
        markChecked: (barcode) => markUserProductChecked(db, barcode),
      });
    } catch (error) {
      throw toHttpsError(error, 'lookupProduct', 'No se ha podido consultar el producto.');
    }
  },
);

export const registerProduct = onCall<unknown, Promise<RegisterResponse>>(
  CALLABLE_OPTIONS,
  async (request) => {
    const uid = requireUser(request, 'Hay que iniciar sesión para registrar productos.');
    const parsed = userProductInputSchema.safeParse(request.data);
    if (!parsed.success) {
      throw new HttpsError('invalid-argument', 'Los datos del producto no son válidos.');
    }
    const input = parsed.data;
    // The app sends the canonical code: it names the document and the photo.
    const code = normalizeBarcode(input.barcode);
    if (!code.ok || code.code !== input.barcode) {
      throw new HttpsError('invalid-argument', 'Código de barras no válido.');
    }
    if (
      input.imageUrl !== undefined &&
      !isProductPhotoUrl(input.imageUrl, input.barcode, {
        bucket: storageBucket(),
        anyOrigin: inEmulator,
      })
    ) {
      throw new HttpsError('invalid-argument', 'La foto no corresponde al producto.');
    }

    try {
      return await registerOnServer(input, {
        getCached: (barcode) => getCachedProduct(db, barcode),
        getMissDate: (barcode) => getOffMissDate(db, barcode),
        fetchOff,
        saveOff: (product) => saveOffCopy(db, product),
        createUserProduct: (product) => createUserProduct(db, product, uid),
      });
    } catch (error) {
      throw toHttpsError(error, 'registerProduct', 'No se ha podido registrar el producto.');
    }
  },
);

/**
 * Copies the new AESAN food alerts (D-33). AESAN has no feed: the function
 * reads its public pages, about two new alerts a week. One instance at a
 * time, with a pause between pages; a run that fails is simply repeated six
 * hours later.
 */
export const syncFoodAlerts = onSchedule(
  {
    schedule: 'every 6 hours',
    timeZone: 'Europe/Madrid',
    region: SCHEDULED_FUNCTIONS_REGION,
    timeoutSeconds: 300,
    memory: '256MiB',
    maxInstances: 1,
    retryCount: 0,
  },
  async () => {
    const options = { contactEmail: offContactEmail.value() };
    const result = await syncAlerts({
      fetchList: async () => parseAlertList(await fetchAesanPage(AESAN_LIST_PATH, options)),
      fetchAlert: async (listed) =>
        parseAlertPage(await fetchAesanPage(alertPath(listed.id), options)),
      knownIds: (ids) => knownAlertIds(db, ids),
      save: (alert) => saveAlert(db, alert),
      pause: () => new Promise((resolve) => setTimeout(resolve, 1000)),
    });
    logger.info('syncFoodAlerts', result);
    if (result.failed.length > 0) logger.warn('syncFoodAlerts: some alerts failed', result.failed);
  },
);
