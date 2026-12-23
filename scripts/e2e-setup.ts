/**
 * Prepares the Firebase emulators for the E2E tests (Maestro, e2e/; Cypress,
 * cypress/):
 * - empty Auth and Firestore;
 * - the catalog (conditions, rules, recommendations);
 * - a complete test account (policy accepted, personal data, diabetes);
 * - one known product in the cache, so no flow calls Open Food Facts;
 * - AESAN food alerts from the saved pages (D-33): the account (diabetes)
 *   gets the two general ones.
 *
 *   npm run e2e          -> starts the emulators, runs this and the flows
 *   npm run e2e:flows    -> same against emulators that are already running
 *   npm run e2e:web      -> starts the emulators, runs this and the web tests
 *
 * Only for the emulators: it always targets them (project demo-nutricion).
 */
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';

import { fixtureAlerts } from '../src/data/aesan/__fixtures__/loadAesanFixtures';
import { loadOffFixture } from '../src/domain/product/__fixtures__/loadOffFixture';
import { normalizeOffProduct } from '../src/domain/product/normalizeOffProduct';
import { PRIVACY_POLICY_VERSION } from '../src/types/user';

import { E2E_PRODUCT, E2E_USER } from './e2e-data';
import { seedCatalog } from './seedCatalog';

const PROJECT_ID = 'demo-nutricion';

process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8080';
process.env.FIREBASE_AUTH_EMULATOR_HOST ??= '127.0.0.1:9099';

async function clearEmulators(): Promise<void> {
  const firestore = `http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/${PROJECT_ID}/databases/(default)/documents`;
  const auth = `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/emulator/v1/projects/${PROJECT_ID}/accounts`;
  for (const url of [firestore, auth]) {
    const response = await fetch(url, { method: 'DELETE' });
    if (!response.ok) throw new Error(`Could not clear ${url}: HTTP ${response.status}`);
  }
}

async function main(): Promise<void> {
  initializeApp({ projectId: PROJECT_ID });
  const db = getFirestore();
  db.settings({ ignoreUndefinedProperties: true });

  await clearEmulators();
  await seedCatalog(db);

  const user = await getAuth().createUser({
    email: E2E_USER.email,
    password: E2E_USER.password,
    emailVerified: true,
    displayName: `${E2E_USER.nombre} ${E2E_USER.apellidos}`,
  });
  const now = Timestamp.now();
  await db.doc(`users/${user.uid}`).set({
    nombre: E2E_USER.nombre,
    apellidos: E2E_USER.apellidos,
    email: E2E_USER.email,
    fechaNacimiento: Timestamp.fromDate(new Date(1955, 2, 3)),
    genero: 'femenino',
    conditionIds: ['diabetes'],
    privacyAcceptedAt: now,
    privacyVersion: PRIVACY_POLICY_VERSION,
    profileCompleted: true,
    createdAt: now,
    updatedAt: now,
  });

  const normalized = normalizeOffProduct(E2E_PRODUCT, loadOffFixture(E2E_PRODUCT).body);
  if (!normalized.found) throw new Error(`Fixture ${E2E_PRODUCT} is not a product`);
  const { createdBy: _ignored, ...product } = normalized.product;
  await db.doc(`products/${E2E_PRODUCT}`).set({
    ...product,
    source: 'off',
    fetchedAt: now,
    updatedAt: now,
  });

  const alerts = fixtureAlerts();
  await Promise.all(
    alerts.map((alert) => db.doc(`foodAlerts/${alert.id}`).set({ ...alert, fetchedAt: now })),
  );

  console.log(
    `E2E data ready: ${E2E_USER.email}, product ${E2E_PRODUCT}, ${alerts.length} food alerts.`,
  );
}

main().catch((error: unknown) => {
  console.error((error as Error).message);
  process.exit(1);
});
