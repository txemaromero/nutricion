import {
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';

import { userProfileSchema, type Gender, type PersonalData, type UserProfile } from '@/types';

import { parseDoc } from './converters';

export const userRef = (db: Firestore, uid: string) => doc(db, 'users', uid);

export async function getUserProfile(db: Firestore, uid: string): Promise<UserProfile | null> {
  return parseDoc(await getDoc(userRef(db, uid)), userProfileSchema);
}

/**
 * Streams users/{uid}. A "missing" snapshot that comes from the local cache
 * (e.g. offline at start-up) is ignored: it does not prove the profile does
 * not exist, and treating it as missing would send the user back to the
 * privacy step and overwrite their profile.
 */
export function watchUserProfile(
  db: Firestore,
  uid: string,
  onChange: (profile: UserProfile | null) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    userRef(db, uid),
    (snapshot) => {
      if (!snapshot.exists() && snapshot.metadata.fromCache) return;
      try {
        onChange(parseDoc(snapshot, userProfileSchema));
      } catch (error) {
        onError(error as Error);
      }
    },
    onError,
  );
}

export type InitialProfileData = {
  email: string;
  privacyVersion: string;
  nombre?: string;
  apellidos?: string;
  fechaNacimiento?: Date;
  genero?: Gender;
  photoURL?: string;
};

/**
 * Creates users/{uid} when the user accepts the privacy policy: the moment
 * from which personal data may be stored (GDPR consent).
 */
export async function createUserProfile(
  db: Firestore,
  uid: string,
  data: InitialProfileData,
): Promise<void> {
  await setDoc(userRef(db, uid), {
    ...data,
    conditionIds: [],
    profileCompleted: false,
    privacyAcceptedAt: serverTimestamp(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function updatePersonalData(
  db: Firestore,
  uid: string,
  data: PersonalData,
): Promise<void> {
  await updateDoc(userRef(db, uid), { ...data, updatedAt: serverTimestamp() });
}

/** Saves the selected conditions; `completeOnboarding` marks the profile complete. */
export async function updateConditions(
  db: Firestore,
  uid: string,
  conditionIds: string[],
  { completeOnboarding = false } = {},
): Promise<void> {
  await updateDoc(userRef(db, uid), {
    conditionIds: [...new Set(conditionIds)],
    ...(completeOnboarding && { profileCompleted: true }),
    updatedAt: serverTimestamp(),
  });
}

export async function updatePhotoURL(db: Firestore, uid: string, photoURL: string): Promise<void> {
  await updateDoc(userRef(db, uid), { photoURL, updatedAt: serverTimestamp() });
}

/**
 * Copies the account email into users/{uid} once it has changed (D-30). The
 * rules only accept the email of the signed-in account.
 */
export async function updateProfileEmail(db: Firestore, uid: string, email: string): Promise<void> {
  await updateDoc(userRef(db, uid), { email, updatedAt: serverTimestamp() });
}

export async function deleteUserProfile(db: Firestore, uid: string): Promise<void> {
  await deleteDoc(userRef(db, uid));
}
