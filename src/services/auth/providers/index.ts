import { googleProvider } from './google';
import type { SocialAuthProvider, SocialProviderId } from './types';

export type { SocialAuthProvider, SocialProviderId } from './types';

/** Registered social providers, in display order. Add Facebook here in the future. */
const PROVIDERS: SocialAuthProvider[] = [googleProvider];

export function availableSocialProviders(): SocialAuthProvider[] {
  return PROVIDERS.filter((p) => p.isAvailable());
}

export function getSocialProvider(id: SocialProviderId): SocialAuthProvider {
  const provider = PROVIDERS.find((p) => p.id === id);
  if (!provider) throw new Error(`Unknown provider ${id}`);
  return provider;
}

export function allSocialProviders(): readonly SocialAuthProvider[] {
  return PROVIDERS;
}
