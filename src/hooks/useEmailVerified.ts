import type { User } from 'firebase/auth';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { hasPasswordProvider, refreshEmailVerified } from '@/services/auth/authService';

/**
 * Whether the account's email is verified (RF-6). The user opens the link
 * outside the app and comes back to it: each time the app returns to the
 * front, an unverified password account is read again, so the Home warning
 * goes away without restarting. Without connection the check is skipped and
 * runs again on the next return.
 */
export function useEmailVerified(user: User): boolean {
  const [confirmedUid, setConfirmedUid] = useState<string | null>(null);
  const verified = user.emailVerified || confirmedUid === user.uid;
  const pending = !verified && hasPasswordProvider(user);

  useEffect(() => {
    if (!pending) return;
    let mounted = true;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      void refreshEmailVerified(user)
        .then((ok) => {
          if (ok && mounted) setConfirmedUid(user.uid);
        })
        .catch(() => undefined);
    });
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, [user, pending]);

  return verified;
}
