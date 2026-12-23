import type { FirebaseApp } from 'firebase/app';
import {
  CustomProvider,
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
  type AppCheck,
} from 'firebase/app-check';
import { requireOptionalNativeModule } from 'expo';

/**
 * Firebase App Check (docs/DECISIONES.md D-25): Firestore, Storage and the
 * lookupProduct function only answer the genuine app.
 * - Android: Play Integrity through the local module modules/nutricion-app-check
 *   (the JS SDK on React Native only accepts a CustomProvider).
 * - Web: reCAPTCHA Enterprise.
 * - iOS: not published yet, so no provider.
 * - Development builds against the real project: a registered debug token.
 * - Emulators: no App Check (they do not enforce it).
 */
export type AppCheckEnv = {
  EXPO_PUBLIC_FIREBASE_ANDROID_APP_ID?: string;
  EXPO_PUBLIC_FIREBASE_ANDROID_API_KEY?: string;
  EXPO_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY?: string;
  EXPO_PUBLIC_APPCHECK_DEBUG_TOKEN?: string;
};

export type AppCheckPlan =
  | { kind: 'none'; reason: 'emulators' | 'unsupported' | 'not_configured' }
  | { kind: 'debug'; token: string }
  | { kind: 'playIntegrity'; appId: string; apiKey: string }
  | { kind: 'recaptcha'; siteKey: string };

export function readAppCheckEnv(): AppCheckEnv {
  // Static process.env.X reads: Expo inlines them at build time.
  return {
    EXPO_PUBLIC_FIREBASE_ANDROID_APP_ID: process.env.EXPO_PUBLIC_FIREBASE_ANDROID_APP_ID,
    EXPO_PUBLIC_FIREBASE_ANDROID_API_KEY: process.env.EXPO_PUBLIC_FIREBASE_ANDROID_API_KEY,
    EXPO_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY:
      process.env.EXPO_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY,
    EXPO_PUBLIC_APPCHECK_DEBUG_TOKEN: process.env.EXPO_PUBLIC_APPCHECK_DEBUG_TOKEN,
  };
}

/** Chooses how this build proves it is the genuine app. */
export function planAppCheck(
  env: AppCheckEnv,
  {
    platform,
    usingEmulators,
    isDev,
  }: { platform: string; usingEmulators: boolean; isDev: boolean },
): AppCheckPlan {
  if (usingEmulators) return { kind: 'none', reason: 'emulators' };
  // Debug tokens only in development builds: they would let anyone through.
  const debugToken = env.EXPO_PUBLIC_APPCHECK_DEBUG_TOKEN?.trim();
  if (isDev && debugToken) return { kind: 'debug', token: debugToken };

  if (platform === 'android') {
    const appId = env.EXPO_PUBLIC_FIREBASE_ANDROID_APP_ID?.trim();
    const apiKey = env.EXPO_PUBLIC_FIREBASE_ANDROID_API_KEY?.trim();
    return appId && apiKey
      ? { kind: 'playIntegrity', appId, apiKey }
      : { kind: 'none', reason: 'not_configured' };
  }
  if (platform === 'web') {
    const siteKey = env.EXPO_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY?.trim();
    return siteKey ? { kind: 'recaptcha', siteKey } : { kind: 'none', reason: 'not_configured' };
  }
  return { kind: 'none', reason: 'unsupported' };
}

/** Native half of the Android provider (null on web, iOS and in tests). */
export type NativeAppCheck = {
  configure(projectId: string, appId: string, apiKey: string): void;
  getToken(forceRefresh: boolean): Promise<{ token: string; expireTimeMillis: number }>;
};

export function loadNativeAppCheck(): NativeAppCheck | null {
  return requireOptionalNativeModule<NativeAppCheck>('NutricionAppCheck');
}

/**
 * Starts App Check for the app. Must run before Firestore, Storage or
 * Functions are used. Returns null when this build has no provider.
 */
export function startAppCheck(
  app: FirebaseApp,
  plan: AppCheckPlan,
  native: NativeAppCheck | null = loadNativeAppCheck(),
): AppCheck | null {
  switch (plan.kind) {
    case 'none':
      return null;
    case 'debug':
      // With this global the JS SDK exchanges the debug token itself and
      // never calls the provider (the token must be registered in Firebase).
      (globalThis as { FIREBASE_APPCHECK_DEBUG_TOKEN?: string }).FIREBASE_APPCHECK_DEBUG_TOKEN =
        plan.token;
      return initializeAppCheck(app, {
        provider: new CustomProvider({
          getToken: () => Promise.reject(new Error('App Check debug mode')),
        }),
        isTokenAutoRefreshEnabled: true,
      });
    case 'recaptcha':
      return initializeAppCheck(app, {
        provider: new ReCaptchaEnterpriseProvider(plan.siteKey),
        isTokenAutoRefreshEnabled: true,
      });
    case 'playIntegrity': {
      if (!native) {
        console.warn('App Check: native module not available in this build');
        return null;
      }
      native.configure(app.options.projectId ?? '', plan.appId, plan.apiKey);
      return initializeAppCheck(app, {
        provider: new CustomProvider({ getToken: () => native.getToken(false) }),
        isTokenAutoRefreshEnabled: true,
      });
    }
  }
}
