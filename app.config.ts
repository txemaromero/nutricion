import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Expo app config. Values that change between environments come from `.env`
 * (see `.env.example`). Variables prefixed with EXPO_PUBLIC_ are inlined into
 * the JS bundle by Expo, so they must never hold real secrets.
 */
const APP_ID = process.env.APP_ID ?? 'com.nutricion.app';
/** iOS only (future): reversed iOS client id, "com.googleusercontent.apps.…". */
const GOOGLE_IOS_URL_SCHEME = process.env.GOOGLE_IOS_URL_SCHEME;

type PluginEntry = NonNullable<ExpoConfig['plugins']>[number];

const plugins: PluginEntry[] = [
  [
    'expo-splash-screen',
    {
      image: './assets/splash-icon.png',
      imageWidth: 200,
      resizeMode: 'contain',
      backgroundColor: '#FFFFFF',
    },
  ],
  [
    'expo-camera',
    {
      cameraPermission: 'Nutrición usa la cámara para leer el código de barras de los productos.',
      microphonePermission: false,
      recordAudioAndroid: false,
      barcodeScannerEnabled: true,
    },
  ],
  [
    'expo-image-picker',
    {
      photosPermission:
        'Nutrición accede a tus fotos para la imagen de perfil o la foto de un producto.',
      cameraPermission: 'Nutrición usa la cámara para hacer la foto de perfil o la de un producto.',
      microphonePermission: false,
    },
  ],
  // Food alert notifications (D-33): monochrome icon for the status bar.
  ['expo-notifications', { icon: './assets/android-icon-monochrome.png', color: '#1E5BD8' }],
  'expo-background-task',
  // Windows MAX_PATH workaround for the native C++ build (docs/DECISIONES.md D-17).
  './plugins/withCmakeObjectPathMax',
];

// Google Sign-In without the Firebase native SDK: Android needs no plugin
// (autolinking + SHA fingerprints registered in Firebase); iOS needs the URL scheme.
if (GOOGLE_IOS_URL_SCHEME) {
  plugins.push([
    '@react-native-google-signin/google-signin',
    { iosUrlScheme: GOOGLE_IOS_URL_SCHEME },
  ]);
}

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Nutrición',
  slug: 'nutricion',
  scheme: 'nutricion',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'light',
  ios: {
    bundleIdentifier: APP_ID,
    supportsTablet: false,
  },
  android: {
    package: APP_ID,
    adaptiveIcon: {
      backgroundColor: '#FFFFFF',
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
    blockedPermissions: ['android.permission.RECORD_AUDIO'],
  },
  web: {
    favicon: './assets/favicon.png',
    bundler: 'metro',
  },
  plugins,
});
