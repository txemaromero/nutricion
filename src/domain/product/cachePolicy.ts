import { PRODUCT_CACHE_TTL_DAYS, type StoredProduct } from '@/types';

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

/**
 * Products registered by users are checked against Open Food Facts again
 * after this many days (D-31): OFF may have learned them since.
 */
export const USER_PRODUCT_RECHECK_DAYS = 30;

/**
 * Whether a cached product has to be looked up in Open Food Facts again.
 * `fetchedAt` is when OFF was last asked about it:
 * - Open Food Facts copies are refreshed after 30 days;
 * - products registered by users are checked again after 30 days, in case
 *   OFF knows them by now (D-31). Their data never changes otherwise.
 */
export function isStaleCache(
  product: Pick<StoredProduct, 'source' | 'fetchedAt'>,
  now: Date = new Date(),
): boolean {
  const days = product.source === 'off' ? PRODUCT_CACHE_TTL_DAYS : USER_PRODUCT_RECHECK_DAYS;
  return now.getTime() - product.fetchedAt.getTime() > days * DAY_MS;
}

/**
 * How long a "not found" answer from Open Food Facts is trusted (D-28). The
 * user registers a product right after a scan that found nothing, so the
 * registration does not need to ask Open Food Facts again (its read limit is
 * shared by every user). Only a product added to OFF in between could slip
 * through.
 */
export const OFF_MISS_TRUST_HOURS = 24;

export function isRecentOffMiss(checkedAt: Date | null, now: Date = new Date()): boolean {
  if (!checkedAt) return false;
  const age = now.getTime() - checkedAt.getTime();
  return age >= 0 && age <= OFF_MISS_TRUST_HOURS * HOUR_MS;
}
