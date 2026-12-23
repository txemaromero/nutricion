import {
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  reauthenticateWithCredential,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updatePassword,
  updateProfile,
  verifyBeforeUpdateEmail,
  type Auth,
  type User,
} from 'firebase/auth';

import { errorCode } from './authErrors';
import { allSocialProviders, getSocialProvider, type SocialProviderId } from './providers';

/**
 * Authentication use cases. Every function receives the Auth instance, so
 * the same code runs in the app and in the emulator integration tests.
 */

export async function registerWithEmail(
  auth: Auth,
  { email, password, displayName }: { email: string; password: string; displayName: string },
): Promise<User> {
  const { user } = await createUserWithEmailAndPassword(auth, email.trim(), password);
  await updateProfile(user, { displayName }).catch(() => undefined);
  // Verification is requested but not required to enter (RF-6).
  void sendEmailVerification(user).catch(() => undefined);
  return user;
}

export async function signInWithEmail(auth: Auth, email: string, password: string): Promise<User> {
  const { user } = await signInWithEmailAndPassword(auth, email.trim(), password);
  return user;
}

export async function signInWithProvider(auth: Auth, id: SocialProviderId): Promise<User> {
  const { user } = await getSocialProvider(id).signIn(auth);
  return user;
}

export function sendPasswordReset(auth: Auth, email: string): Promise<void> {
  return sendPasswordResetEmail(auth, email.trim());
}

export function resendVerificationEmail(user: User): Promise<void> {
  return sendEmailVerification(user);
}

/**
 * Reads the account again and says whether its email is verified. The link is
 * opened in the mail app or the browser, and the SDK only notices after a
 * reload (it does one itself when the app starts).
 */
export async function refreshEmailVerified(user: User): Promise<boolean> {
  await reload(user);
  return user.emailVerified;
}

export async function signOut(auth: Auth): Promise<void> {
  await Promise.all(allSocialProviders().map((p) => p.signOut()));
  await firebaseSignOut(auth);
}

/** True for accounts that can sign in with email and password. */
export function hasPasswordProvider(user: Pick<User, 'providerData'>): boolean {
  return user.providerData.some((p) => p.providerId === 'password');
}

/**
 * The user declined the privacy policy: undo the sign-up. The account was
 * just created, so deletion normally succeeds; if Firebase requires a recent
 * login we sign out instead (no personal data was stored before consent).
 */
export async function cancelRegistration(auth: Auth): Promise<'deleted' | 'signedOut'> {
  const user = auth.currentUser;
  if (!user) return 'signedOut';
  try {
    await deleteUser(user);
    await signOut(auth);
    return 'deleted';
  } catch (error) {
    if (errorCode(error) !== 'auth/requires-recent-login') throw error;
    await signOut(auth);
    return 'signedOut';
  }
}

/** Re-authenticates an email/password user (needed for sensitive operations). */
export async function reauthenticateWithPassword(user: User, password: string): Promise<void> {
  if (!user.email) throw new Error('User without email');
  await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
}

/** Social provider of a user without password (e.g. Google), if any. */
export function socialProviderOf(user: Pick<User, 'providerData'>): SocialProviderId | undefined {
  return user.providerData.some((p) => p.providerId === 'google.com') ? 'google' : undefined;
}

export function reauthenticateWithProvider(user: User, id: SocialProviderId): Promise<void> {
  return getSocialProvider(id).reauthenticate(user);
}

/**
 * Starts an email change (accounts with a password, D-30): re-authenticates
 * and sends a link to the new address. Firebase changes the email only when
 * that link is opened, so a typo never locks the user out.
 */
export async function requestEmailChange(
  user: User,
  currentPassword: string,
  newEmail: string,
): Promise<void> {
  await reauthenticateWithPassword(user, currentPassword);
  await verifyBeforeUpdateEmail(user, newEmail.trim());
}

export async function changePassword(
  user: User,
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  await reauthenticateWithPassword(user, currentPassword);
  await updatePassword(user, newPassword);
}
