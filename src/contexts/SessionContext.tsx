import { useQueryClient } from '@tanstack/react-query';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { getFirebase } from '@/data/firebase/firebase';
import { clearOfflineData, readCachedProfile, writeCachedProfile } from '@/data/local/offlineCache';
import { watchUserProfile } from '@/data/firebase/usersRepo';
import { computeStage, type SessionStage } from '@/services/session/onboarding';
import type { PersonalData, UserProfile } from '@/types';

/** Data typed in the Registro form, kept in memory until the policy is accepted. */
export type RegistrationDraft = Partial<PersonalData>;

export type SessionNotice = 'privacyDeclined' | 'accountDeleted';

export type SessionValue = {
  stage: SessionStage | 'error';
  user: User | null;
  profile: UserProfile | null;
  error: Error | null;
  registrationDraft: RegistrationDraft | null;
  setRegistrationDraft: (draft: RegistrationDraft | null) => void;
  notice: SessionNotice | null;
  setNotice: (notice: SessionNotice | null) => void;
  /** Re-subscribes to the profile after an error. */
  retry: () => void;
};

export const SessionContext = createContext<SessionValue | null>(null);

/** `cached`: restored from the device while Firestore is unreachable. */
type ProfileSnapshot = {
  uid: string;
  profile: UserProfile | null;
  error: Error | null;
  cached?: boolean;
};

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession must be used inside <SessionProvider>');
  return value;
}

/** The signed-in user (only valid in screens shown after sign-in). */
export function useCurrentUser(): User {
  const { user } = useSession();
  if (!user) throw new Error('No signed-in user');
  return user;
}

/**
 * Listens to Firebase Auth and to users/{uid}, and derives the navigation
 * stage. No personal data is written here: screens call the services.
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  // Snapshot of users/{uid}, tagged with the uid it belongs to: a different
  // (or no) uid means "not loaded yet", so nothing has to be reset in effects.
  const [snapshot, setSnapshot] = useState<ProfileSnapshot | null>(null);
  const [registrationDraft, setRegistrationDraft] = useState<RegistrationDraft | null>(null);
  const [notice, setNotice] = useState<SessionNotice | null>(null);
  const [attempt, setAttempt] = useState(0);
  const queryClient = useQueryClient();
  const previousUid = useRef<string | null>(null);

  useEffect(() => {
    const { auth } = getFirebase();
    return onAuthStateChanged(auth, (next) => {
      // Signed out: remove every local copy of personal and health data.
      if (!next && previousUid.current) {
        queryClient.clear();
        void clearOfflineData();
      }
      previousUid.current = next?.uid ?? null;
      setUser(next);
      setAuthReady(true);
    });
  }, [queryClient]);

  const uid = user?.uid;
  useEffect(() => {
    if (!uid) return undefined;
    let active = true;
    // Offline start: use the last known profile until Firestore answers.
    void readCachedProfile(uid).then((cached) => {
      if (active && cached) {
        setSnapshot((s) =>
          s?.uid === uid ? s : { uid, profile: cached, error: null, cached: true },
        );
      }
    });
    const { db } = getFirebase();
    const unsubscribe = watchUserProfile(
      db,
      uid,
      (profile) => {
        setSnapshot({ uid, profile, error: null });
        void writeCachedProfile(uid, profile).catch(() => undefined);
      },
      // Keep a cached profile when the live read fails (e.g. offline).
      (error) =>
        setSnapshot((s) => (s?.uid === uid && s.profile ? s : { uid, profile: null, error })),
    );
    return () => {
      active = false;
      unsubscribe();
    };
  }, [uid, attempt]);

  const retry = useCallback(() => {
    setSnapshot(null);
    setAttempt((n) => n + 1);
  }, []);

  const current = snapshot && snapshot.uid === uid ? snapshot : null;
  const profile = current?.profile ?? null;
  const error = current?.error ?? null;
  const profileLoading = uid !== undefined && current === null;

  const value = useMemo<SessionValue>(
    () => ({
      stage: error
        ? 'error'
        : computeStage({ authReady, signedIn: user !== null, profileLoading, profile }),
      user,
      profile,
      error,
      registrationDraft,
      setRegistrationDraft,
      notice,
      setNotice,
      retry,
    }),
    [authReady, user, profileLoading, profile, error, registrationDraft, notice, retry],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
