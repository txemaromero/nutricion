import AsyncStorage from '@react-native-async-storage/async-storage';
import type { FirebaseApp } from 'firebase/app';
import { getReactNativePersistence, initializeAuth, type Auth } from 'firebase/auth';

/**
 * Android/iOS: session persisted in AsyncStorage. Metro resolves
 * `@firebase/auth` to its React Native build, which exports
 * getReactNativePersistence (types: see firebase-auth-rn.d.ts).
 */
export function createAuth(app: FirebaseApp): Auth {
  return initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
}
