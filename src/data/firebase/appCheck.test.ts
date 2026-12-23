import {
  CustomProvider,
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
} from 'firebase/app-check';

import { planAppCheck, startAppCheck, type AppCheckEnv, type NativeAppCheck } from './appCheck';

jest.mock('firebase/app-check', () => ({
  initializeAppCheck: jest.fn(() => ({ app: 'checked' })),
  CustomProvider: jest.fn(function CustomProvider(this: object, options: object) {
    Object.assign(this, { options });
  }),
  ReCaptchaEnterpriseProvider: jest.fn(function ReCaptchaEnterpriseProvider(
    this: object,
    siteKey: string,
  ) {
    Object.assign(this, { siteKey });
  }),
}));

const full: AppCheckEnv = {
  EXPO_PUBLIC_FIREBASE_ANDROID_APP_ID: '1:123:android:abc',
  EXPO_PUBLIC_FIREBASE_ANDROID_API_KEY: 'android-key',
  EXPO_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY: 'site-key',
};
const prod = { usingEmulators: false, isDev: false };
const app = { options: { projectId: 'nutricion-real' } } as never;

describe('planAppCheck', () => {
  it('never uses App Check against the emulators', () => {
    expect(planAppCheck(full, { platform: 'android', usingEmulators: true, isDev: true })).toEqual({
      kind: 'none',
      reason: 'emulators',
    });
  });

  it('uses Play Integrity on Android and reCAPTCHA Enterprise on the web', () => {
    expect(planAppCheck(full, { platform: 'android', ...prod })).toEqual({
      kind: 'playIntegrity',
      appId: '1:123:android:abc',
      apiKey: 'android-key',
    });
    expect(planAppCheck(full, { platform: 'web', ...prod })).toEqual({
      kind: 'recaptcha',
      siteKey: 'site-key',
    });
    expect(planAppCheck(full, { platform: 'ios', ...prod })).toEqual({
      kind: 'none',
      reason: 'unsupported',
    });
  });

  it('reports a missing configuration', () => {
    expect(planAppCheck({}, { platform: 'android', ...prod })).toMatchObject({
      reason: 'not_configured',
    });
    expect(planAppCheck({}, { platform: 'web', ...prod })).toMatchObject({
      reason: 'not_configured',
    });
  });

  it('accepts a debug token only in development builds', () => {
    const env = { ...full, EXPO_PUBLIC_APPCHECK_DEBUG_TOKEN: ' 1234-uuid ' };
    expect(planAppCheck(env, { platform: 'android', usingEmulators: false, isDev: true })).toEqual({
      kind: 'debug',
      token: '1234-uuid',
    });
    expect(planAppCheck(env, { platform: 'android', ...prod })).toMatchObject({
      kind: 'playIntegrity',
    });
  });
});

describe('startAppCheck', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    delete (globalThis as { FIREBASE_APPCHECK_DEBUG_TOKEN?: string }).FIREBASE_APPCHECK_DEBUG_TOKEN;
  });

  it('does nothing without a provider', () => {
    expect(startAppCheck(app, { kind: 'none', reason: 'emulators' }, null)).toBeNull();
    expect(initializeAppCheck).not.toHaveBeenCalled();
  });

  it('feeds the JS SDK with tokens from the native Play Integrity module', async () => {
    const native: NativeAppCheck = {
      configure: jest.fn(),
      getToken: jest.fn().mockResolvedValue({ token: 'jwt', expireTimeMillis: 42 }),
    };
    const plan = { kind: 'playIntegrity', appId: 'android-app', apiKey: 'key' } as const;
    expect(startAppCheck(app, plan, native)).toEqual({ app: 'checked' });
    expect(native.configure).toHaveBeenCalledWith('nutricion-real', 'android-app', 'key');
    const { provider, isTokenAutoRefreshEnabled } = jest.mocked(initializeAppCheck).mock
      .calls[0][1] as unknown as {
      provider: { options: { getToken: () => Promise<unknown> } };
      isTokenAutoRefreshEnabled: boolean;
    };
    expect(isTokenAutoRefreshEnabled).toBe(true);
    await expect(provider.options.getToken()).resolves.toEqual({
      token: 'jwt',
      expireTimeMillis: 42,
    });
    expect(native.getToken).toHaveBeenCalledWith(false);
  });

  it('skips Play Integrity when the build lacks the native module', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(startAppCheck(app, { kind: 'playIntegrity', appId: 'a', apiKey: 'k' }, null)).toBeNull();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('uses reCAPTCHA Enterprise on the web', () => {
    startAppCheck(app, { kind: 'recaptcha', siteKey: 'site-key' }, null);
    expect(ReCaptchaEnterpriseProvider).toHaveBeenCalledWith('site-key');
  });

  it('sets the debug token for the JS SDK in development builds', async () => {
    startAppCheck(app, { kind: 'debug', token: 'debug-uuid' }, null);
    expect(
      (globalThis as { FIREBASE_APPCHECK_DEBUG_TOKEN?: string }).FIREBASE_APPCHECK_DEBUG_TOKEN,
    ).toBe('debug-uuid');
    expect(CustomProvider).toHaveBeenCalled();
    const { provider } = jest.mocked(initializeAppCheck).mock.calls[0][1] as unknown as {
      provider: { options: { getToken: () => Promise<unknown> } };
    };
    await expect(provider.options.getToken()).rejects.toThrow('debug mode');
  });
});
