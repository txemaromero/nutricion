import type { Auth, User, UserCredential } from 'firebase/auth';

/**
 * Social sign-in providers are interchangeable: the UI renders one button per
 * available provider. Facebook (out of scope, see DECISIONES) would be added
 * as another implementation and registered in ./index.ts.
 */
export type SocialProviderId = 'google';

export interface SocialAuthProvider {
  id: SocialProviderId;
  /** False when the provider is not configured: its button is not shown. */
  isAvailable(): boolean;
  /** Throws AuthFlowError('google/cancelled') when the user cancels. */
  signIn(auth: Auth): Promise<UserCredential>;
  /** Confirms the identity again before sensitive operations (account deletion). */
  reauthenticate(user: User): Promise<void>;
  signOut(): Promise<void>;
}
