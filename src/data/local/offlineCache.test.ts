import AsyncStorage from '@react-native-async-storage/async-storage';

import { makeProfile } from '@/__testUtils__/renderWithProviders';
import { deserialize, serialize } from '@/utils/serialization';

import {
  asLastGoodData,
  clearOfflineData,
  QUERY_CACHE_KEY,
  readCachedProfile,
  shouldPersistQuery,
  writeCachedProfile,
} from './offlineCache';

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('serialization', () => {
  it('round-trips nested dates', () => {
    const value = { at: new Date('2026-12-15T10:00:00Z'), list: [{ d: new Date(0) }], n: 1 };
    const back = deserialize<typeof value>(serialize(value));
    expect(back.at).toBeInstanceOf(Date);
    expect(back).toEqual(value);
  });

  it('does not turn look-alike objects into dates', () => {
    expect(deserialize(serialize({ $date: 'x', other: 1 }))).toEqual({ $date: 'x', other: 1 });
  });
});

describe('offline cache', () => {
  it('persists catalog, history and product queries that hold data', () => {
    const q = (key: string, status: 'success' | 'error' = 'success', data: unknown = {}) =>
      ({ queryKey: [key], state: { status, data } }) as never;
    expect(shouldPersistQuery(q('history'))).toBe(true);
    expect(shouldPersistQuery(q('catalog'))).toBe(true);
    expect(shouldPersistQuery(q('product'))).toBe(true);
    // A failed refresh keeps its previous data: still worth saving.
    expect(shouldPersistQuery(q('history', 'error'))).toBe(true);
    const failedFirstLoad = { queryKey: ['history'], state: { status: 'error', data: undefined } };
    expect(shouldPersistQuery(failedFirstLoad as never)).toBe(false);
    expect(shouldPersistQuery(q('other'))).toBe(false);
    const noData = { queryKey: ['product'], state: { status: 'success', data: undefined } };
    expect(shouldPersistQuery(noData as never)).toBe(false);
  });

  it('saves a failed refresh as its last good data', () => {
    const state = (status: string, data: unknown) => ({
      status,
      data,
      error: status === 'error' ? new Error('offline') : null,
      fetchFailureCount: status === 'error' ? 2 : 0,
      fetchFailureReason: status === 'error' ? new Error('offline') : null,
    });
    const client = {
      timestamp: 1,
      buster: 'v1',
      clientState: {
        mutations: [],
        queries: [
          { queryKey: ['history', 'u1'], queryHash: 'h', state: state('error', [1]) },
          { queryKey: ['catalog'], queryHash: 'c', state: state('success', { a: 1 }) },
        ],
      },
    } as never;
    const [history, catalog] = asLastGoodData(client).clientState.queries;
    expect(history.state).toMatchObject({
      status: 'success',
      data: [1],
      error: null,
      fetchFailureCount: 0,
    });
    expect(catalog).toBe(
      (client as { clientState: { queries: unknown[] } }).clientState.queries[1],
    );
  });

  it('stores and restores the profile with its dates', async () => {
    const profile = makeProfile();
    await writeCachedProfile('u1', profile);
    const restored = await readCachedProfile('u1');
    expect(restored).toEqual(profile);
    expect(restored?.fechaNacimiento).toBeInstanceOf(Date);
    await writeCachedProfile('u1', null);
    expect(await readCachedProfile('u1')).toBeNull();
  });

  it('returns null for corrupt data', async () => {
    await AsyncStorage.setItem('nutricion:profile:u1', '{not json');
    expect(await readCachedProfile('u1')).toBeNull();
  });

  it('clears only the app data', async () => {
    await writeCachedProfile('u1', makeProfile());
    await AsyncStorage.setItem(QUERY_CACHE_KEY, '{}');
    await AsyncStorage.setItem('other-library', 'keep');
    await clearOfflineData();
    expect(await AsyncStorage.getAllKeys()).toEqual(['other-library']);
    await clearOfflineData();
  });
});
