import {
  GoogleSignin,
  isErrorWithCode,
  isSuccessResponse,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import {
  GoogleAuthProvider,
  reauthenticateWithCredential,
  signInWithCredential,
  type Auth,
  type User,
} from 'firebase/auth';

import { readFirebaseConfig } from '@/data/firebase/config';

import { AuthFlowError } from '../authErrors';

import { reauthenticateWithEmulatedGoogle, signInWithEmulatedGoogle } from './emulatedGoogle';
import type { SocialAuthProvider } from './types';

const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '';
let configured = false;

function configure(): void {
  if (configured) return;
  // webClientId (OAuth "Web client" of the Firebase project) is needed to get an idToken.
  GoogleSignin.configure({ webClientId: WEB_CLIENT_ID });
  configured = true;
}

/** Native Google account chooser → Firebase credential. */
async function googleCredential() {
  configure();
  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const response = await GoogleSignin.signIn();
    if (!isSuccessResponse(response)) throw new AuthFlowError('google/cancelled');
    const { idToken } = response.data;
    if (!idToken) throw new AuthFlowError('google/not-configured');
    return GoogleAuthProvider.credential(idToken);
  } catch (error) {
    if (error instanceof AuthFlowError) throw error;
    if (isErrorWithCode(error)) {
      if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        throw new AuthFlowError('google/play-services-unavailable');
      }
      if (error.code === statusCodes.IN_PROGRESS) throw new AuthFlowError('google/cancelled');
    }
    throw error;
  }
}

/** Android/iOS: native Google Sign-In → Firebase credential. */
export const googleProvider: SocialAuthProvider = {
  id: 'google',

  isAvailable: () => WEB_CLIENT_ID !== '' || readFirebaseConfig().useEmulators,

  async signIn(auth: Auth) {
    if (!WEB_CLIENT_ID) {
      if (readFirebaseConfig().useEmulators) return signInWithEmulatedGoogle(auth);
      throw new AuthFlowError('google/not-configured');
    }
    return signInWithCredential(auth, await googleCredential());
  },

  async reauthenticate(user: User) {
    if (!WEB_CLIENT_ID) {
      if (readFirebaseConfig().useEmulators) return reauthenticateWithEmulatedGoogle(user);
      throw new AuthFlowError('google/not-configured');
    }
    await reauthenticateWithCredential(user, await googleCredential());
  },

  async signOut() {
    if (!configured) return;
    await GoogleSignin.signOut().catch(() => undefined);
  },
};
