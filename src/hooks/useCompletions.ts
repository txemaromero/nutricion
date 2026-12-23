import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '@/app/queryClient';
import { useSession } from '@/contexts/SessionContext';
import { listCompletions } from '@/data/firebase/completionsRepo';
import { getFirebase } from '@/data/firebase/firebase';
import type { ProductCompletion } from '@/types';

const NONE = new Map<string, ProductCompletion>();

/**
 * The data the user completed from packagings (D-27), by barcode. A handful
 * of documents read once and kept (also offline) by React Query.
 */
export function useCompletions(): Map<string, ProductCompletion> {
  const { user } = useSession();
  const uid = user?.uid ?? '';
  const { data } = useQuery({
    queryKey: queryKeys.completions(uid),
    queryFn: () => listCompletions(getFirebase().db, uid),
    enabled: uid !== '',
    staleTime: 60 * 60 * 1000,
    select: (list) => new Map(list.map((c) => [c.barcode, c])),
  });
  return data ?? NONE;
}
