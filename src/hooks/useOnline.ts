import { useNetworkState } from 'expo-network';

/**
 * False only when the device is known to be offline (unknown states count
 * as online, so the app never blocks the user on a missing reading).
 */
export function useOnline(): boolean {
  const state = useNetworkState();
  return state.isConnected !== false && state.isInternetReachable !== false;
}
