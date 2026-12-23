import { hasPersonalData, type UserProfile } from '@/types';

/**
 * Where a user is in the sign-up flow:
 * Registro → Política → Datos de perfil → Patologías → Inicio.
 * A signed-in user who skipped a step is always sent back to it.
 */
export type SessionStage =
  'loading' | 'signedOut' | 'privacy' | 'personalData' | 'conditions' | 'ready';

export function computeStage(params: {
  authReady: boolean;
  signedIn: boolean;
  profileLoading: boolean;
  profile: UserProfile | null;
}): SessionStage {
  const { authReady, signedIn, profileLoading, profile } = params;
  if (!authReady) return 'loading';
  if (!signedIn) return 'signedOut';
  if (profileLoading) return 'loading';
  // users/{uid} is only created when the privacy policy is accepted.
  if (!profile) return 'privacy';
  if (!hasPersonalData(profile)) return 'personalData';
  if (!profile.profileCompleted) return 'conditions';
  return 'ready';
}

/** Splits a Google display name ("Ana García López") into nombre/apellidos. */
export function splitDisplayName(displayName: string | null | undefined): {
  nombre?: string;
  apellidos?: string;
} {
  const parts = (displayName ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return {};
  const [nombre, ...rest] = parts;
  return { nombre, ...(rest.length > 0 && { apellidos: rest.join(' ') }) };
}
