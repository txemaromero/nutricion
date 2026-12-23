import {
  GoogleAuthProvider,
  reauthenticateWithCredential,
  signInWithCredential,
  type Auth,
  type User,
} from 'firebase/auth';

/**
 * Development only: the Firebase Auth emulator accepts unsigned ID tokens,
 * so the Google flow (first sign-in → onboarding with pre-filled data) can be
 * tested without a real Google client ID. Never used against a real project.
 */
export const EMULATED_GOOGLE_ACCOUNT = {
  sub: 'emulated-google-user',
  email: 'usuario.google@example.com',
  email_verified: true,
  name: 'Usuario Google Prueba',
};

const emulatedCredential = () =>
  GoogleAuthProvider.credential(JSON.stringify(EMULATED_GOOGLE_ACCOUNT));

export function signInWithEmulatedGoogle(auth: Auth) {
  return signInWithCredential(auth, emulatedCredential());
}

export async function reauthenticateWithEmulatedGoogle(user: User): Promise<void> {
  await reauthenticateWithCredential(user, emulatedCredential());
}
