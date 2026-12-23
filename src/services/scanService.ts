import { isStaleCache } from '@/domain/product/cachePolicy';
import type { LookupResponse } from '@/domain/product/serverLookup';
import { evaluateSuitability, type SuitabilityResult } from '@/domain/suitability/evaluate';
import type { HistoryWrite, Product, Rule, StoredProduct } from '@/types';

/** Where the product data came from (shown in the product detail). */
export type ProductSource = 'cache' | 'off' | 'user';

export type LookupResult = { product: Product; source: ProductSource } | null;

export type LookupDeps = {
  /** Reads products/{barcode} directly: the fast path, no function call. */
  getCached: (barcode: string) => Promise<StoredProduct | null>;
  /** The `lookupProduct` Cloud Function (shared cache → Open Food Facts). */
  lookupRemote: (barcode: string) => Promise<LookupResponse>;
  now?: () => Date;
  /** Background work (refreshes) must never break a scan. */
  onBackgroundError?: (error: unknown) => void;
};

/**
 * RF-1 lookup order: own cache (products/{barcode}) → Open Food Facts →
 * not found. The app reads the cache itself; when the product is missing it
 * asks the `lookupProduct` function, which calls Open Food Facts and caches
 * the answer (only the server writes OFF copies). Copies older than 30 days
 * are shown at once and refreshed by the function in the background; so are
 * products registered by users, which it checks against OFF again (D-31).
 */
export async function lookupProduct(barcode: string, deps: LookupDeps): Promise<LookupResult> {
  const { getCached, lookupRemote, now = () => new Date(), onBackgroundError } = deps;

  // A failing cache read (e.g. offline) must not block the remote lookup.
  const cached = await getCached(barcode).catch((error: unknown) => {
    onBackgroundError?.(error);
    return null;
  });
  if (cached) {
    if (isStaleCache(cached, now())) {
      lookupRemote(barcode).catch((error: unknown) => onBackgroundError?.(error));
    }
    return { product: cached, source: cached.source === 'user' ? 'user' : 'cache' };
  }

  const remote = await lookupRemote(barcode);
  if (remote.status === 'not_found') return null;
  return { product: remote.product, source: remote.source };
}

/** Minimal copy stored in users/{uid}/history/{barcode} (RF-4). */
export function toHistoryWrite(
  product: Product,
  evaluation: SuitabilityResult,
  conditionIds: readonly string[],
): HistoryWrite {
  const grade = product.nutriScore.grade ?? null;
  return {
    barcode: product.barcode,
    productName: product.name,
    ...(product.brand !== undefined && { brand: product.brand }),
    ...(product.imageUrl !== undefined && { imageUrl: product.imageUrl }),
    nutriScoreGrade: grade,
    nutriScoreSource: grade ? product.nutriScore.source : null,
    globalVerdict: evaluation.globalVerdict,
    verdicts: Object.fromEntries(evaluation.results.map((r) => [r.conditionId, r.verdict])),
    conditionIdsAtScan: [...conditionIds],
  };
}

export type ScanEvaluation = {
  product: Product;
  source: ProductSource;
  evaluation: SuitabilityResult;
  history: HistoryWrite;
};

export function evaluateScan(
  found: NonNullable<LookupResult>,
  conditionIds: readonly string[],
  rules: readonly Rule[],
): ScanEvaluation {
  const evaluation = evaluateSuitability(found.product, conditionIds, rules);
  return { ...found, evaluation, history: toHistoryWrite(found.product, evaluation, conditionIds) };
}
