import { normalizeOffProduct } from '@/domain/product/normalizeOffProduct';
import type { Product } from '@/types';

import { OFF_FIELDS } from './fields';

/**
 * Open Food Facts API v3 client (docs/DECISIONES.md D-05, D-29).
 * - Identifies the app: User-Agent "Nutricion/1.0 (contact)". Browsers do
 *   not allow setting User-Agent, so X-User-Agent is sent too (OFF's CORS
 *   policy allows it).
 * - 8 s timeout per attempt and retries with exponential backoff for network
 *   errors, timeouts, 429 (honouring Retry-After) and 5xx.
 * - Returns the internal Product model: the rest of the app never sees OFF data.
 */
export const OFF_BASE_URL = 'https://world.openfoodfacts.org';

/**
 * API version, pinned (D-29). v2 is deprecated. From v3.5 on, the nutrition
 * facts come in a new structure that OFF still marks as under development and
 * that mixes estimated values with those on the packaging; v3.4 still returns
 * `nutriments` as v2 did. OFF converts responses to the version requested, so
 * the format only changes when this constant does.
 */
export const OFF_API_VERSION = 'v3.4';
const APP_ID = 'Nutricion/1.0';

export type OffLookup = { status: 'found'; product: Product } | { status: 'not_found' };

export type OffErrorKind = 'network' | 'timeout' | 'rate_limited' | 'server';

export class OffError extends Error {
  constructor(
    readonly kind: OffErrorKind,
    message: string,
  ) {
    super(message);
    this.name = 'OffError';
  }
}

export type OffClientOptions = {
  fetchFn?: typeof fetch;
  /**
   * Contact email for the User-Agent. The Cloud Functions pass theirs
   * (OFF_CONTACT_EMAIL); it is never read from an EXPO_PUBLIC_ variable,
   * which would put it inside the app.
   */
  contactEmail?: string;
  baseUrl?: string;
  timeoutMs?: number;
  retries?: number;
  backoffMs?: number;
  sleep?: (ms: number) => Promise<void>;
};

export function userAgent(contactEmail?: string): string {
  return `${APP_ID} (${contactEmail?.trim() || 'sin contacto'})`;
}

export function productUrl(barcode: string, baseUrl = OFF_BASE_URL): string {
  return `${baseUrl}/api/${OFF_API_VERSION}/product/${encodeURIComponent(barcode)}?fields=${OFF_FIELDS.join(',')}`;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function attempt(
  fetchFn: typeof fetch,
  url: string,
  headers: Record<string, string>,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchFn(url, { headers, signal: controller.signal });
  } catch (error) {
    if (controller.signal.aborted) throw new OffError('timeout', 'Open Food Facts timed out');
    throw new OffError('network', (error as Error).message || 'Network error');
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchOffProduct(
  barcode: string,
  {
    fetchFn = fetch,
    contactEmail,
    baseUrl = OFF_BASE_URL,
    timeoutMs = 8000,
    retries = 2,
    backoffMs = 500,
    sleep = defaultSleep,
  }: OffClientOptions = {},
): Promise<OffLookup> {
  const ua = userAgent(contactEmail);
  const headers = { Accept: 'application/json', 'User-Agent': ua, 'X-User-Agent': ua };
  const url = productUrl(barcode, baseUrl);

  let lastError: OffError = new OffError('network', 'No attempt made');
  for (let i = 0; i <= retries; i += 1) {
    if (i > 0) await sleep(backoffMs * 2 ** (i - 1));
    let response: Response;
    try {
      response = await attempt(fetchFn, url, headers, timeoutMs);
    } catch (error) {
      lastError = error as OffError;
      continue;
    }

    if (response.status === 429) {
      lastError = new OffError('rate_limited', 'Open Food Facts rate limit');
      const retryAfter = Number(response.headers.get('Retry-After'));
      if (Number.isFinite(retryAfter) && retryAfter > 0 && i < retries) {
        await sleep(Math.min(retryAfter, 10) * 1000);
      }
      continue;
    }
    if (response.status >= 500) {
      lastError = new OffError('server', `Open Food Facts error ${response.status}`);
      continue;
    }
    // 404 = product not found, or not a food product (status "failure").
    if (response.status === 404) return { status: 'not_found' };

    let body: unknown;
    try {
      body = await response.json();
    } catch {
      lastError = new OffError('server', 'Invalid JSON from Open Food Facts');
      continue;
    }
    const result = normalizeOffProduct(barcode, body);
    return result.found ? { status: 'found', product: result.product } : { status: 'not_found' };
  }
  throw lastError;
}
