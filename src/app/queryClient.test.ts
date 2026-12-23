import { onlineManager } from '@tanstack/react-query';
import { addNetworkStateListener } from 'expo-network';

import { OFFLINE_MAX_AGE_MS } from '@/data/local/offlineCache';

import { connectOnlineManager, createQueryClient, queryKeys } from './queryClient';

jest.mock('expo-network', () => ({
  addNetworkStateListener: jest.fn(),
  useNetworkState: jest.fn(),
}));

describe('queryClient', () => {
  it('follows the device connectivity', () => {
    let listener: (state: { isConnected?: boolean; isInternetReachable?: boolean }) => void = () =>
      undefined;
    const remove = jest.fn();
    jest.mocked(addNetworkStateListener).mockImplementation((cb) => {
      listener = cb as typeof listener;
      return { remove } as never;
    });
    connectOnlineManager();
    listener({ isConnected: false });
    expect(onlineManager.isOnline()).toBe(false);
    listener({ isConnected: true, isInternetReachable: true });
    expect(onlineManager.isOnline()).toBe(true);
  });

  it('keeps data as long as the offline copy and builds stable keys', () => {
    const client = createQueryClient();
    expect(client.getDefaultOptions().queries?.gcTime).toBe(OFFLINE_MAX_AGE_MS);
    expect(queryKeys.history('u1')).toEqual(['history', 'u1']);
    expect(queryKeys.product('1')).toEqual(['product', '1']);
  });
});
