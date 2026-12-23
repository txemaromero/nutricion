import {
  DEMO_PROJECT_ID,
  FUNCTIONS_REGION,
  readFirebaseConfig,
  resolveEmulatorHost,
  SCHEDULED_FUNCTIONS_REGION,
} from './config';

describe('readFirebaseConfig', () => {
  it('uses the demo project and the emulators when nothing is configured', () => {
    const config = readFirebaseConfig({});
    expect(config.options.projectId).toBe(DEMO_PROJECT_ID);
    expect(config.options.apiKey).toBe('demo-api-key');
    expect(config.useEmulators).toBe(true);
    expect(config.emulatorHost).toBe('localhost');
  });

  it('uses the real project when configured, without emulators by default', () => {
    const config = readFirebaseConfig({
      EXPO_PUBLIC_FIREBASE_API_KEY: 'key',
      EXPO_PUBLIC_FIREBASE_PROJECT_ID: 'mi-proyecto',
      EXPO_PUBLIC_FIREBASE_APP_ID: '1:2:web:3',
    });
    expect(config.options).toMatchObject({
      apiKey: 'key',
      projectId: 'mi-proyecto',
      authDomain: 'mi-proyecto.firebaseapp.com',
      appId: '1:2:web:3',
    });
    expect(config.useEmulators).toBe(false);
  });

  it('honours EXPO_PUBLIC_USE_EMULATORS and the emulator host', () => {
    const config = readFirebaseConfig({
      EXPO_PUBLIC_FIREBASE_PROJECT_ID: 'mi-proyecto',
      EXPO_PUBLIC_USE_EMULATORS: 'true',
      EXPO_PUBLIC_EMULATOR_HOST: '10.0.2.2',
    });
    expect(config.useEmulators).toBe(true);
    expect(config.emulatorHost).toBe('10.0.2.2');
    expect(readFirebaseConfig({ EXPO_PUBLIC_USE_EMULATORS: 'false' }).useEmulators).toBe(false);
  });
});

describe('resolveEmulatorHost', () => {
  it('maps localhost to the host computer inside the Android emulator', () => {
    expect(resolveEmulatorHost('localhost', 'android')).toBe('10.0.2.2');
    expect(resolveEmulatorHost('127.0.0.1', 'android')).toBe('10.0.2.2');
  });

  it('keeps explicit hosts and other platforms unchanged', () => {
    expect(resolveEmulatorHost('192.168.1.20', 'android')).toBe('192.168.1.20');
    expect(resolveEmulatorHost('localhost', 'web')).toBe('localhost');
  });
});

describe('function regions', () => {
  it('puts the scheduled functions where Cloud Scheduler exists: not in Madrid', () => {
    // Europe rows of https://docs.cloud.google.com/scheduler/docs/locations (21-12-2026).
    // Firebase creates the Cloud Scheduler job in the function's region.
    const schedulerInEurope = [
      'europe-central2',
      'europe-west1',
      'europe-west2',
      'europe-west3',
      'europe-west4',
      'europe-west6',
      'europe-west8',
      'europe-west9',
      'europe-west12',
    ];
    expect(schedulerInEurope).toContain(SCHEDULED_FUNCTIONS_REGION);
    expect(schedulerInEurope).not.toContain(FUNCTIONS_REGION);
  });
});
