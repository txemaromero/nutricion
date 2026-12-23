import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { AppState, Platform } from 'react-native';

import { queryKeys } from '@/app/queryClient';
import { useSession } from '@/contexts/SessionContext';
import { listRecentAlerts } from '@/data/firebase/alertsRepo';
import { getFirebase } from '@/data/firebase/firebase';
import { markAlertsSeen, readSeenAlerts } from '@/data/local/alertsState';
import { alertsForProfile, unseenAlerts } from '@/domain/alerts/relevance';
import type { FoodAlert } from '@/types';

import { SEED_CATALOG, useCatalog } from './useCatalog';
import { reportBackgroundError } from './useProduct';

const NO_IDS: ReadonlySet<string> = new Set();
// New alerts arrive every few days and the server copies them every 6 hours.
const ALERTS_STALE_TIME = 30 * 60 * 1000;

/**
 * AESAN food alerts for the signed-in user (D-33): the general ones and those
 * of their allergies and intolerances, worked out on the phone. `unseen` are
 * the ones not shown yet in the Alertas screen; `markSeen` records them.
 */
export function useFoodAlerts() {
  const { user, profile } = useSession();
  const uid = user?.uid;
  const queryClient = useQueryClient();
  const { data: catalog = SEED_CATALOG } = useCatalog();

  const alertsQuery = useQuery({
    queryKey: queryKeys.foodAlerts,
    queryFn: () => listRecentAlerts(getFirebase().db),
    enabled: uid !== undefined,
    staleTime: ALERTS_STALE_TIME,
  });
  // On the web React Query refetches when the tab comes back; on the phone it
  // does not, and Home stays mounted: an app kept in memory for days would
  // never show the alerts found meanwhile. The age is checked against the clock
  // now: the timer that marks the list stale may not have run in the background.
  useEffect(() => {
    if (Platform.OS === 'web' || uid === undefined) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      void queryClient.refetchQueries(
        {
          queryKey: queryKeys.foodAlerts,
          type: 'active',
          predicate: (query) => query.isStaleByTime(ALERTS_STALE_TIME),
        },
        { cancelRefetch: false },
      );
    });
    return () => subscription.remove();
  }, [uid, queryClient]);
  const seenQuery = useQuery({
    queryKey: queryKeys.alertsSeen(uid ?? ''),
    queryFn: () => readSeenAlerts(uid ?? ''),
    enabled: uid !== undefined,
    staleTime: Infinity,
  });

  const conditionIds = profile?.conditionIds;
  const alerts = useMemo<FoodAlert[]>(
    () => alertsForProfile(alertsQuery.data ?? [], conditionIds ?? [], catalog.rules),
    [alertsQuery.data, conditionIds, catalog.rules],
  );
  const unseen = useMemo(
    () => unseenAlerts(alerts, seenQuery.data ?? NO_IDS),
    [alerts, seenQuery.data],
  );

  // markSeen keeps its identity while the list changes (the catalog arriving,
  // a refresh): a screen that calls it on blur must not run it before then.
  const latest = useRef(alerts);
  useEffect(() => {
    latest.current = alerts;
  }, [alerts]);
  const markSeen = useCallback(() => {
    const ids = latest.current.map((a) => a.id);
    if (!uid || ids.length === 0) return;
    void markAlertsSeen(uid, ids)
      .then((seen) => queryClient.setQueryData(queryKeys.alertsSeen(uid), seen))
      .catch(reportBackgroundError);
  }, [uid, queryClient]);

  return {
    alerts,
    unseen,
    isLoading: alertsQuery.isLoading,
    error: alertsQuery.error,
    refetch: alertsQuery.refetch,
    markSeen,
  };
}
