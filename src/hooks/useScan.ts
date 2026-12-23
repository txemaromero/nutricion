import { onlineManager, useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef, useState } from 'react';

import { queryKeys } from '@/app/queryClient';
import { useSession } from '@/contexts/SessionContext';
import { getFirebase } from '@/data/firebase/firebase';
import { recordScan } from '@/data/firebase/historyRepo';
import { normalizeBarcode, type BarcodeType } from '@/domain/product/barcode';
import { OffError } from '@/data/off/offClient';
import { applyCompletion } from '@/domain/product/completion';
import { evaluateScan, type LookupResult, type ScanEvaluation } from '@/services/scanService';
import { logTiming } from '@/utils/perf';

import { SEED_CATALOG, useCatalog } from './useCatalog';
import { useCompletions } from './useCompletions';
import { productQuery, reportBackgroundError, scanErrorMessage } from './useProduct';

export type ScanState =
  | { status: 'idle' }
  | { status: 'loading'; barcode: string }
  | { status: 'found'; result: ScanEvaluation; elapsedMs: number }
  | { status: 'not_found'; barcode: string }
  | { status: 'invalid'; reason: 'format' | 'checksum' }
  | { status: 'error'; message: string };

/** The same code read again within this window is ignored (scanner debounce). */
export const DUPLICATE_WINDOW_MS = 3000;

/**
 * Scan use case for the Capture screen: normalise the code, look it up
 * (cache → OFF), evaluate it for the user's conditions and record the
 * history entry in the background (the result is shown without waiting).
 */
export function useScan(now: () => number = Date.now) {
  const queryClient = useQueryClient();
  const { user, profile } = useSession();
  const conditionIds = profile?.conditionIds;
  const { data: catalog = SEED_CATALOG } = useCatalog();
  const completions = useCompletions();
  const [state, setState] = useState<ScanState>({ status: 'idle' });
  const busy = useRef(false);
  const last = useRef<{ code: string; at: number } | null>(null);

  const scan = useCallback(
    async (raw: string, type?: BarcodeType): Promise<void> => {
      const normalized = normalizeBarcode(raw, type);
      if (!normalized.ok) {
        setState({ status: 'invalid', reason: normalized.reason });
        return;
      }
      const code = normalized.code;
      const previous = last.current;
      if (busy.current) return;
      if (type && previous?.code === code && now() - previous.at < DUPLICATE_WINDOW_MS) return;

      busy.current = true;
      const started = now();
      setState({ status: 'loading', barcode: code });
      try {
        let found: LookupResult;
        try {
          // Offline and never consulted: fail at once instead of waiting for timeouts.
          if (!onlineManager.isOnline() && !queryClient.getQueryData(queryKeys.product(code))) {
            throw new OffError('network', 'offline');
          }
          found = await queryClient.fetchQuery(productQuery(code));
        } catch (error) {
          // Offline: fall back to the last known data for this product, if any.
          const cached = queryClient.getQueryData<LookupResult>(queryKeys.product(code));
          if (cached === undefined) throw error;
          found = cached;
        }
        if (!found) {
          logTiming('scan not found', now() - started);
          setState({ status: 'not_found', barcode: code });
          return;
        }
        // The user's own data for this product fills in what it lacks (D-27).
        const { product } = applyCompletion(found.product, completions.get(found.product.barcode));
        const result = evaluateScan({ ...found, product }, conditionIds ?? [], catalog.rules);
        if (user) {
          const { db } = getFirebase();
          void recordScan(db, user.uid, result.history)
            .then(() => queryClient.invalidateQueries({ queryKey: queryKeys.history(user.uid) }))
            .catch(reportBackgroundError);
        }
        const elapsedMs = now() - started;
        logTiming(`scan ${found.source}`, elapsedMs);
        setState({ status: 'found', result, elapsedMs });
      } catch (error) {
        setState({ status: 'error', message: scanErrorMessage(error) });
      } finally {
        busy.current = false;
        last.current = { code, at: now() };
      }
    },
    [catalog.rules, completions, conditionIds, now, queryClient, user],
  );

  const reset = useCallback(() => {
    last.current = null;
    setState({ status: 'idle' });
  }, []);

  return { state, scan, reset };
}
