import {
  GoogleAuthProvider,
  reauthenticateWithPopup,
  signInWithPopup,
  type Auth,
  type User,
} from 'firebase/auth';

import type { SocialAuthProvider } from './types';

/**
 * Web: Firebase popup. Against the emulators the popup shows the emulator's
 * fake account chooser, so no Google configuration is needed in development.
 */
export const googleProvider: SocialAuthProvider = {
  id: 'google',
  isAvailable: () => true,
  signIn: (auth: Auth) => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    return signInWithPopup(auth, provider);
  },
  reauthenticate: async (user: User) => {
    await reauthenticateWithPopup(user, new GoogleAuthProvider());
  },
  signOut: async () => undefined,
};
