import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth';
import {
  connectFirestoreEmulator,
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions, type Functions } from 'firebase/functions';
import { connectStorageEmulator, getStorage, type FirebaseStorage } from 'firebase/storage';
import { Platform } from 'react-native';

import { planAppCheck, readAppCheckEnv, startAppCheck } from './appCheck';
import { createAuth } from './auth';
import {
  EMULATOR_PORTS,
  FUNCTIONS_REGION,
  readFirebaseConfig,
  resolveEmulatorHost,
} from './config';

export type FirebaseServices = {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  storage: FirebaseStorage;
  functions: Functions;
  usingEmulators: boolean;
};

let services: FirebaseServices | undefined;

/**
 * Lazily initialises Firebase once. Firestore drops `undefined` fields
 * (optional model fields) and, on web, keeps an IndexedDB cache. On Android
 * the JS SDK only has a memory cache: offline data comes from the persisted
 * React Query cache (see docs/DECISIONES.md D-03).
 */
export function getFirebase(): FirebaseServices {
  if (services) return services;
  const config = readFirebaseConfig();
  // Fast Refresh can evaluate this module again while the Firebase app and its
  // services survive: initialising them twice throws, so they are reused.
  const existing = getApps().length > 0;
  const app = existing ? getApp() : initializeApp(config.options);
  // App Check goes first: Firestore, Storage and Functions attach its token.
  if (!existing) {
    startAppCheck(
      app,
      planAppCheck(readAppCheckEnv(), {
        platform: Platform.OS,
        usingEmulators: config.useEmulators,
        isDev: __DEV__,
      }),
    );
  }
  const auth = existing ? getAuth(app) : createAuth(app);
  // Verification and password-reset emails in Spanish.
  auth.languageCode = 'es';
  const db = existing
    ? getFirestore(app)
    : initializeFirestore(app, {
        ignoreUndefinedProperties: true,
        localCache:
          Platform.OS === 'web'
            ? persistentLocalCache({ tabManager: persistentMultipleTabManager() })
            : memoryLocalCache(),
      });
  const storage = getStorage(app);
  const functions = getFunctions(app, FUNCTIONS_REGION);

  if (config.useEmulators) {
    const host = resolveEmulatorHost(config.emulatorHost, Platform.OS);
    connectAuthEmulator(auth, `http://${host}:${EMULATOR_PORTS.auth}`, { disableWarnings: true });
    connectFirestoreEmulator(db, host, EMULATOR_PORTS.firestore);
    connectStorageEmulator(storage, host, EMULATOR_PORTS.storage);
    connectFunctionsEmulator(functions, host, EMULATOR_PORTS.functions);
  }

  services = { app, auth, db, storage, functions, usingEmulators: config.useEmulators };
  return services;
}
