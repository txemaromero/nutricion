import { useQueries, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { queryKeys } from '@/app/queryClient';
import { useSession } from '@/contexts/SessionContext';
import { getFirebase } from '@/data/firebase/firebase';
import { listHistory } from '@/data/firebase/historyRepo';
import { getProduct } from '@/data/firebase/productsRepo';
import {
  needsRecalculation,
  withEffectiveVerdicts,
  type HistoryItem,
} from '@/domain/history/history';
import { applyCompletion } from '@/domain/product/completion';
import type { Product } from '@/types';

import { SEED_CATALOG, useCatalog } from './useCatalog';
import { useCompletions } from './useCompletions';

const NO_CONDITIONS: string[] = [];

/**
 * The user's history (most recent first) with verdicts that apply to the
 * current conditions. Stale entries are re-evaluated with the cached product
 * (own Firestore cache only: never Open Food Facts, to respect its limits).
 */
export function useHistory() {
  const { user, profile } = useSession();
  const uid = user?.uid ?? '';
  const conditionIds = profile?.conditionIds ?? NO_CONDITIONS;
  const { data: catalog = SEED_CATALOG } = useCatalog();

  const history = useQuery({
    queryKey: queryKeys.history(uid),
    queryFn: () => listHistory(getFirebase().db, uid),
    enabled: uid !== '',
    staleTime: 60 * 1000,
  });

  const staleBarcodes = useMemo(
    () =>
      (history.data ?? [])
        .filter((entry) => needsRecalculation(entry, conditionIds))
        .map((entry) => entry.barcode),
    [history.data, conditionIds],
  );

  // `combine` keeps a stable reference while the results do not change.
  const products = useQueries({
    queries: staleBarcodes.map((barcode) => ({
      queryKey: ['storedProduct', barcode] as const,
      queryFn: () => getProduct(getFirebase().db, barcode),
      staleTime: 60 * 60 * 1000,
    })),
    combine: (results) => {
      const map = new Map<string, Product>();
      results.forEach((r) => {
        if (r.data) map.set(r.data.barcode, r.data);
      });
      return map;
    },
  });

  // Recalculated verdicts see the user's own data too (D-27).
  const completions = useCompletions();
  const completedProducts = useMemo(
    () =>
      new Map(
        [...products].map(([barcode, product]) => [
          barcode,
          applyCompletion(product, completions.get(barcode)).product,
        ]),
      ),
    [products, completions],
  );

  const items: HistoryItem[] = useMemo(
    () => withEffectiveVerdicts(history.data ?? [], conditionIds, catalog.rules, completedProducts),
    [history.data, conditionIds, catalog.rules, completedProducts],
  );

  return {
    items,
    isLoading: history.isLoading,
    // With saved data (offline cache) the list is shown instead of an error.
    isError: history.isError && history.data === undefined,
    showingSavedData: history.isError && history.data !== undefined,
    refetch: history.refetch,
  };
}
