import { useEffect } from 'react';

import { useSession } from '@/contexts/SessionContext';
import { getFirebase } from '@/data/firebase/firebase';
import { updateProfileEmail } from '@/data/firebase/usersRepo';

import { reportBackgroundError } from './useProduct';

/**
 * Keeps users/{uid}.email equal to the account email (D-30). After an email
 * change, Firebase ends the sessions and the user signs in again with the
 * new address, while the profile still has the old one: this copies it (the
 * rules accept only the account's own email). A failed copy is retried the
 * next time the session or the profile changes.
 */
export function useProfileEmailSync(): void {
  const { user, profile } = useSession();
  const uid = user?.uid;
  const accountEmail = user?.email ?? null;
  const profileEmail = profile?.email;

  useEffect(() => {
    if (!uid || !accountEmail || !profileEmail || profileEmail === accountEmail) return;
    void updateProfileEmail(getFirebase().db, uid, accountEmail).catch(reportBackgroundError);
  }, [uid, accountEmail, profileEmail]);
}
