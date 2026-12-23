import { renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { makeProfile, makeSession, makeUser } from '@/__testUtils__/renderWithProviders';
import { SessionContext, type SessionValue } from '@/contexts/SessionContext';
import * as usersRepo from '@/data/firebase/usersRepo';

import { useProfileEmailSync } from './useProfileEmailSync';

jest.mock('@/data/firebase/usersRepo');
const users = jest.mocked(usersRepo);

async function renderWith(session: SessionValue) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <SessionContext.Provider value={session}>{children}</SessionContext.Provider>
  );
  return renderHook(() => useProfileEmailSync(), { wrapper });
}

beforeEach(() => {
  jest.clearAllMocks();
  users.updateProfileEmail.mockResolvedValue();
});

describe('useProfileEmailSync (D-30)', () => {
  it('copies the new account email into a profile that still has the old one', async () => {
    await renderWith(
      makeSession({
        user: makeUser({ email: 'ana.nueva@example.com' }),
        profile: makeProfile({ email: 'ana@example.com' }),
      }),
    );
    await waitFor(() =>
      expect(users.updateProfileEmail).toHaveBeenCalledWith(
        expect.anything(),
        'u1',
        'ana.nueva@example.com',
      ),
    );
  });

  it('does nothing when they match, or before the profile or the email are known', async () => {
    await renderWith(makeSession());
    await renderWith(makeSession({ profile: null }));
    await renderWith(makeSession({ user: makeUser({ email: null }) }));
    await renderWith(makeSession({ user: null, profile: null }));
    expect(users.updateProfileEmail).not.toHaveBeenCalled();
  });

  it('only reports a failed copy: it is retried on the next session change', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    users.updateProfileEmail.mockRejectedValue(new Error('offline'));
    await renderWith(
      makeSession({
        user: makeUser({ email: 'ana.nueva@example.com' }),
        profile: makeProfile({ email: 'ana@example.com' }),
      }),
    );
    await waitFor(() => expect(warn).toHaveBeenCalledWith('Background task failed:', 'Error'));
  });
});
