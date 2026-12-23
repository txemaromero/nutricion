import type { Product, StoredProduct } from '@/types';

import { isStaleCache } from './cachePolicy';
import { hasCoreNutriments } from './normalizeOffProduct';

/** What Open Food Facts answered (normalised to the internal model). */
export type OffAnswer = { status: 'found'; product: Product } | { status: 'not_found' };

/** Where the returned product comes from: OFF now, the shared cache or a user. */
export type LookupSource = 'off' | 'cache' | 'user';

/** Response of the `lookupProduct` Cloud Function (also its client contract). */
export type LookupResponse =
  { status: 'found'; source: LookupSource; product: Product } | { status: 'not_found' };

export type ServerLookupDeps = {
  getCached: (barcode: string) => Promise<StoredProduct | null>;
  saveOff: (product: Product) => Promise<void>;
  fetchOff: (barcode: string) => Promise<OffAnswer>;
  /**
   * Notes that Open Food Facts does not know the barcode, so that registering
   * it right afterwards does not ask again (D-28). Best effort.
   */
  saveMiss: (barcode: string) => Promise<void>;
  /**
   * Notes that OFF was asked again about a product registered by a user and
   * did not replace it (its fetchedAt), so it is not asked again for 30 days
   * (D-31). Best effort.
   */
  markChecked: (barcode: string) => Promise<void>;
  now?: () => Date;
};

/** Product as sent to clients: no cache dates and no creator id. */
export function toPublicProduct(stored: StoredProduct | Product): Product {
  const {
    fetchedAt: _fetchedAt,
    updatedAt: _updatedAt,
    createdBy: _createdBy,
    ...product
  } = stored as StoredProduct;
  return product;
}

/**
 * Server side of RF-1, run by the `lookupProduct` Cloud Function, the only
 * writer of Open Food Facts copies in the shared cache (clients could
 * otherwise publish made-up data for everyone).
 * - A fresh copy is returned as it is.
 * - Otherwise Open Food Facts is asked and the answer cached. If OFF fails or
 *   no longer knows the product, a stale copy is still better than nothing.
 * - Products registered by users are checked against OFF every 30 days, and
 *   replaced by the OFF copy once it knows them with nutrition data (D-31).
 * - A barcode OFF does not know is noted, for its registration (D-28).
 */
export async function lookupOnServer(
  barcode: string,
  { getCached, saveOff, fetchOff, saveMiss, markChecked, now = () => new Date() }: ServerLookupDeps,
): Promise<LookupResponse> {
  const cached = await getCached(barcode);
  const fromCache = (stored: StoredProduct): LookupResponse => ({
    status: 'found',
    source: stored.source === 'user' ? 'user' : 'cache',
    product: toPublicProduct(stored),
  });
  if (cached && !isStaleCache(cached, now())) return fromCache(cached);

  let answer: OffAnswer;
  try {
    answer = await fetchOff(barcode);
  } catch (error) {
    if (cached) return fromCache(cached);
    throw error;
  }
  // A product registered by a user gives way only to an OFF product with
  // nutrition data: one with just a name would leave the user with less (D-31).
  if (
    cached?.source === 'user' &&
    (answer.status === 'not_found' || !hasCoreNutriments(answer.product.nutriments))
  ) {
    await markChecked(barcode).catch(() => undefined);
    return fromCache(cached);
  }
  if (answer.status === 'not_found') {
    if (cached) return fromCache(cached);
    // Without the note, the registration just asks Open Food Facts again.
    await saveMiss(barcode).catch(() => undefined);
    return { status: 'not_found' };
  }

  const product = toPublicProduct(answer.product);
  await saveOff(product);
  return { status: 'found', source: 'off', product };
}
