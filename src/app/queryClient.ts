import { onlineManager, QueryClient } from '@tanstack/react-query';
import { addNetworkStateListener } from 'expo-network';

import { OFFLINE_MAX_AGE_MS } from '@/data/local/offlineCache';

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: 1,
        staleTime: 60 * 1000,
        // Unused data is kept as long as the offline copy is valid: a shorter
        // gcTime would drop restored data before it can be used.
        gcTime: OFFLINE_MAX_AGE_MS,
      },
      mutations: { retry: 0 },
    },
  });
}

/** React Query pauses network-dependent queries while the device is offline. */
export function connectOnlineManager(): void {
  onlineManager.setEventListener((setOnline) => {
    const subscription = addNetworkStateListener((state) => {
      setOnline(state.isConnected !== false && state.isInternetReachable !== false);
    });
    return () => subscription.remove();
  });
}

export const queryKeys = {
  catalog: ['catalog'] as const,
  foodAlerts: ['foodAlerts'] as const,
  alertsSeen: (uid: string) => ['alertsSeen', uid] as const,
  history: (uid: string) => ['history', uid] as const,
  completions: (uid: string) => ['completions', uid] as const,
  product: (barcode: string) => ['product', barcode] as const,
};
