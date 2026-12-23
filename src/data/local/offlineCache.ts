import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import type { Query } from '@tanstack/react-query';
import type { PersistedClient } from '@tanstack/react-query-persist-client';

import type { UserProfile } from '@/types';

import { ALERTS_KEY_PREFIX } from './alertsState';
import { deserialize, serialize } from '@/utils/serialization';

/**
 * Offline data (RNF "sin conexión"). The Firestore JS SDK only has a memory
 * cache on React Native, so the app keeps its own copies in AsyncStorage:
 * - React Query cache (catalog, history, products) via the persister;
 * - the last known profile, so the app can open without network.
 * Everything is removed on sign-out and on account deletion.
 */
export const QUERY_CACHE_KEY = 'nutricion:query-cache';
const PROFILE_KEY_PREFIX = 'nutricion:profile:';
export const OFFLINE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

/** Bump when the shape of cached data changes (old caches are discarded). */
export const CACHE_BUSTER = 'v1';

const PERSISTED_QUERIES = new Set([
  'catalog',
  'history',
  'product',
  'storedProduct',
  'completions',
  'foodAlerts',
]);

/**
 * Queries with data are saved, also when their last refresh failed (offline):
 * dropping them then would lose the very copy the app needs without network.
 */
export function shouldPersistQuery(query: Pick<Query, 'queryKey' | 'state'>): boolean {
  return PERSISTED_QUERIES.has(String(query.queryKey[0])) && query.state.data !== undefined;
}

/** A query whose refresh failed is saved as its last good data, without the error. */
export function asLastGoodData(client: PersistedClient): PersistedClient {
  return {
    ...client,
    clientState: {
      ...client.clientState,
      queries: client.clientState.queries.map((query) =>
        query.state.status === 'error' && query.state.data !== undefined
          ? {
              ...query,
              state: {
                ...query.state,
                status: 'success',
                error: null,
                fetchFailureCount: 0,
                fetchFailureReason: null,
              },
            }
          : query,
      ),
    },
  };
}

export const queryPersister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: QUERY_CACHE_KEY,
  throttleTime: 1000,
  serialize: (client) => serialize(asLastGoodData(client)),
  deserialize,
});

export async function readCachedProfile(uid: string): Promise<UserProfile | null> {
  try {
    const text = await AsyncStorage.getItem(PROFILE_KEY_PREFIX + uid);
    return text ? deserialize<UserProfile>(text) : null;
  } catch {
    return null;
  }
}

export async function writeCachedProfile(uid: string, profile: UserProfile | null): Promise<void> {
  if (profile) await AsyncStorage.setItem(PROFILE_KEY_PREFIX + uid, serialize(profile));
  else await AsyncStorage.removeItem(PROFILE_KEY_PREFIX + uid);
}

/** Removes every local copy of personal or health data from the device. */
export async function clearOfflineData(): Promise<void> {
  const keys = await AsyncStorage.getAllKeys();
  const ours = keys.filter(
    (k) =>
      k.startsWith(PROFILE_KEY_PREFIX) || k.startsWith(ALERTS_KEY_PREFIX) || k === QUERY_CACHE_KEY,
  );
  if (ours.length > 0) await AsyncStorage.multiRemove(ours);
}
