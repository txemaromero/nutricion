import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '@/app/queryClient';
import { getFirebase } from '@/data/firebase/firebase';
import { callLookupProduct } from '@/data/firebase/lookupFunction';
import { getProduct } from '@/data/firebase/productsRepo';
import { OffError } from '@/data/off/offClient';
import { t } from '@/i18n';
import { lookupProduct, type LookupDeps, type LookupResult } from '@/services/scanService';

/** Logs background failures without any product or health data. */
export function reportBackgroundError(error: unknown): void {
  console.warn('Background task failed:', (error as Error)?.name ?? 'Error');
}

export function productLookupDeps(): LookupDeps {
  const { db, functions } = getFirebase();
  return {
    getCached: (barcode) => getProduct(db, barcode),
    lookupRemote: (barcode) => callLookupProduct(functions, barcode),
    onBackgroundError: reportBackgroundError,
  };
}

export const productQuery = (barcode: string) => ({
  queryKey: queryKeys.product(barcode),
  queryFn: (): Promise<LookupResult> => lookupProduct(barcode, productLookupDeps()),
  staleTime: 5 * 60 * 1000,
  // Never pause while offline: the scanner must answer (or explain) at once.
  networkMode: 'always' as const,
});

/** Product by barcode: shared cache → `lookupProduct` function (React Query cache). */
export function useProduct(barcode: string) {
  return useQuery(productQuery(barcode));
}

export function scanErrorMessage(error: unknown): string {
  if (error instanceof OffError) {
    if (error.kind === 'network') return t('scan.errorNetwork');
    if (error.kind === 'timeout') return t('scan.errorTimeout');
    if (error.kind === 'rate_limited') return t('scan.errorRateLimited');
    return t('scan.errorServer');
  }
  return t('errors.generic');
}
