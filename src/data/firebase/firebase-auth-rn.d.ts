import type { Persistence, ReactNativeAsyncStorage } from 'firebase/auth';

/**
 * `firebase/auth` public typings omit getReactNativePersistence (it only
 * exists in the React Native build that Metro resolves at runtime).
 * Verified with firebase 13.5 on 2026-12-15.
 */
declare module 'firebase/auth' {
  export function getReactNativePersistence(storage: ReactNativeAsyncStorage): Persistence;
}
