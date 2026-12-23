import { useQuery, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/app/queryClient';
import { SEED_CONDITIONS, SEED_RECOMMENDATIONS, SEED_RULES } from '@/domain/suitability/seed';
import { fetchCatalog, type Catalog } from '@/data/firebase/catalogRepo';
import { getFirebase } from '@/data/firebase/firebase';

export type CatalogResult = Catalog & {
  /** True when Firestore could not be read and the bundled seed is used. */
  fromSeed: boolean;
};

const ONE_DAY = 24 * 60 * 60 * 1000;

export const SEED_CATALOG: CatalogResult = {
  conditions: SEED_CONDITIONS.filter((c) => c.active).sort((a, b) => a.order - b.order),
  rules: SEED_RULES.filter((r) => r.active),
  recommendations: [...SEED_RECOMMENDATIONS].sort((a, b) => a.order - b.order),
  fromSeed: true,
};

/**
 * `previous` is the catalog already in the (offline) cache. When Firestore
 * cannot be read and that catalog came from Firestore, the error is passed on
 * so React Query keeps it and retries later; the bundled seed would be older.
 */
export async function loadCatalog(
  load: () => Promise<Catalog>,
  previous?: CatalogResult,
): Promise<CatalogResult> {
  try {
    const catalog = await load();
    // An empty catalog means the seed was never loaded: use the bundled one.
    if (catalog.conditions.length === 0 || catalog.rules.length === 0) return SEED_CATALOG;
    return { ...catalog, fromSeed: false };
  } catch (error) {
    if (previous && !previous.fromSeed) throw error;
    return SEED_CATALOG;
  }
}

/**
 * A catalog read from Firestore stays fresh for a day; the bundled seed is a
 * fallback (offline first launch, catalog not loaded yet), so it is fetched
 * again as soon as a screen needs it. Otherwise the saved copy would keep
 * the seed for a day even with the network back.
 */
export function catalogStaleTime(data: CatalogResult | undefined): number {
  return data && !data.fromSeed ? ONE_DAY : 0;
}

/**
 * Conditions, rules and recommendations, cached for a day (rules are data:
 * new diseases arrive without a new app version) with the seed as fallback.
 */
export function useCatalog() {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: queryKeys.catalog,
    queryFn: () =>
      loadCatalog(
        () => fetchCatalog(getFirebase().db),
        queryClient.getQueryData<CatalogResult>(queryKeys.catalog),
      ),
    staleTime: (query) => catalogStaleTime(query.state.data),
    placeholderData: SEED_CATALOG,
  });
}
