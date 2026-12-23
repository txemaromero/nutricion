import mockSafeAreaContext from 'react-native-safe-area-context/jest/mock';

jest.mock('react-native-safe-area-context', () => mockSafeAreaContext);

jest.mock('@react-native-async-storage/async-storage', () =>
  // jest.mock factories are hoisted: they must use require().
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

// Native module unavailable in Jest (the library's own mock is not exported).
jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: {
    configure: jest.fn(),
    hasPlayServices: jest.fn().mockResolvedValue(true),
    signIn: jest.fn(),
    signOut: jest.fn().mockResolvedValue(null),
  },
  statusCodes: {
    SIGN_IN_CANCELLED: 'SIGN_IN_CANCELLED',
    IN_PROGRESS: 'IN_PROGRESS',
    PLAY_SERVICES_NOT_AVAILABLE: 'PLAY_SERVICES_NOT_AVAILABLE',
  },
  isErrorWithCode: (e: unknown) =>
    typeof e === 'object' && e !== null && typeof (e as { code?: unknown }).code === 'string',
  isSuccessResponse: (r: { type?: string } | null) => r?.type === 'success',
}));

// Camera: a stub view that exposes its props, plus a controllable permission.
jest.mock('expo-camera', () => {
  const { View } = jest.requireActual('react-native');
  const state = {
    permission: { granted: true, canAskAgain: true, status: 'granted' },
    request: jest.fn(),
    lastProps: null as Record<string, unknown> | null,
  };
  return {
    __state: state,
    CameraView: (props: Record<string, unknown>) => {
      state.lastProps = props;
      return <View testID="camera" />;
    },
    useCameraPermissions: () => [state.permission, state.request],
  };
});

jest.mock('expo-speech', () => ({
  speak: jest.fn(),
  stop: jest.fn().mockResolvedValue(undefined),
  getAvailableVoicesAsync: jest.fn().mockResolvedValue([]),
}));

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn().mockResolvedValue(undefined),
  ImpactFeedbackStyle: { Light: 'light' },
}));

jest.mock('expo-network', () => ({
  useNetworkState: jest.fn(() => ({ isConnected: true, isInternetReachable: true })),
}));

// Unit tests never talk to Firebase: screens get stub instances and the
// services they call are mocked per test. Real Firebase is exercised by the
// emulator integration tests (*.int.test.ts).
// Food alert notifications and their background check (D-33): native modules.
jest.mock('expo-notifications', () => ({
  AndroidImportance: { HIGH: 6 },
  getPermissionsAsync: jest.fn(async () => ({ granted: false, canAskAgain: true })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true })),
  setNotificationChannelAsync: jest.fn(async () => null),
  scheduleNotificationAsync: jest.fn(async () => 'notification-id'),
  useLastNotificationResponse: jest.fn(() => null),
  clearLastNotificationResponse: jest.fn(),
}));

jest.mock('expo-background-task', () => ({
  BackgroundTaskResult: { Success: 1, Failed: 2 },
  registerTaskAsync: jest.fn(async () => undefined),
  unregisterTaskAsync: jest.fn(async () => undefined),
}));

jest.mock('expo-task-manager', () => ({
  defineTask: jest.fn(),
  isTaskDefined: jest.fn(() => false),
  isTaskRegisteredAsync: jest.fn(async () => true),
}));

jest.mock('@/data/firebase/firebase', () => ({
  getFirebase: () => ({
    app: {},
    auth: { currentUser: null },
    db: {},
    storage: {},
    functions: {},
    usingEmulators: true,
  }),
}));
