import type { FirebaseOptions } from 'firebase/app';

/**
 * Firebase configuration from EXPO_PUBLIC_* variables (.env). Expo inlines
 * them at build time, so they must be read with static `process.env.X`.
 * Without a real project the app runs against the Emulator Suite with the
 * "demo-" project id (no cloud resources are ever touched).
 */
export const DEMO_PROJECT_ID = 'demo-nutricion';

export const EMULATOR_PORTS = {
  auth: 9099,
  firestore: 8080,
  storage: 9199,
  functions: 5001,
} as const;

/**
 * Region of the Cloud Functions, shared by the app and functions/: Madrid,
 * in the cheapest pricing tier. Create Firestore in the same location
 * (docs/INSTALACION.md) so the function reads the cache with low latency.
 */
export const FUNCTIONS_REGION = 'europe-southwest1';

/**
 * Region of the scheduled functions (syncFoodAlerts, D-33). Cloud Scheduler,
 * which runs them, is not offered in Madrid, and Firebase creates its job in
 * the function's region: Belgium, in the same price tier. They only read AESAN
 * and write to Firestore four times a day, so the distance does not matter.
 */
export const SCHEDULED_FUNCTIONS_REGION = 'europe-west1';

/**
 * In the Android emulator "localhost" is the device itself; the host
 * computer (where the Firebase emulators run) is reachable at 10.0.2.2.
 */
export function resolveEmulatorHost(host: string, platform: string): string {
  return platform === 'android' && (host === 'localhost' || host === '127.0.0.1')
    ? '10.0.2.2'
    : host;
}

export type FirebaseRuntimeConfig = {
  options: FirebaseOptions;
  useEmulators: boolean;
  emulatorHost: string;
};

export function readFirebaseConfig(
  env: Record<string, string | undefined> = {
    EXPO_PUBLIC_FIREBASE_API_KEY: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
    EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
    EXPO_PUBLIC_FIREBASE_PROJECT_ID: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
    EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
    EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    EXPO_PUBLIC_FIREBASE_APP_ID: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
    EXPO_PUBLIC_USE_EMULATORS: process.env.EXPO_PUBLIC_USE_EMULATORS,
    EXPO_PUBLIC_EMULATOR_HOST: process.env.EXPO_PUBLIC_EMULATOR_HOST,
  },
): FirebaseRuntimeConfig {
  const projectId = env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || DEMO_PROJECT_ID;
  // Emulators by default while there is no real project configured.
  const useEmulators =
    env.EXPO_PUBLIC_USE_EMULATORS !== undefined && env.EXPO_PUBLIC_USE_EMULATORS !== ''
      ? env.EXPO_PUBLIC_USE_EMULATORS === 'true'
      : projectId === DEMO_PROJECT_ID;

  return {
    options: {
      apiKey: env.EXPO_PUBLIC_FIREBASE_API_KEY || 'demo-api-key',
      authDomain: env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || `${projectId}.firebaseapp.com`,
      projectId,
      storageBucket: env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || `${projectId}.appspot.com`,
      messagingSenderId: env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || undefined,
      appId: env.EXPO_PUBLIC_FIREBASE_APP_ID || undefined,
    },
    useEmulators,
    emulatorHost: env.EXPO_PUBLIC_EMULATOR_HOST || 'localhost',
  };
}
