import AsyncStorage from '@react-native-async-storage/async-storage';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react-native';
import type { User } from 'firebase/auth';
import { Text } from 'react-native';

import { makeProfile, makeUser, testQueryClient } from '@/__testUtils__/renderWithProviders';
import * as usersRepo from '@/data/firebase/usersRepo';
import { QUERY_CACHE_KEY, writeCachedProfile } from '@/data/local/offlineCache';
import type { UserProfile } from '@/types';

import { SessionProvider, useSession } from './SessionContext';

let authListener: ((user: User | null) => void) | undefined;
jest.mock('firebase/auth', () => ({
  onAuthStateChanged: (_auth: unknown, cb: (user: User | null) => void) => {
    authListener = cb;
    return () => undefined;
  },
}));
jest.mock('@/data/firebase/usersRepo');
const users = jest.mocked(usersRepo);

let profileListener: { onChange: (p: UserProfile | null) => void; onError: (e: Error) => void };
beforeEach(async () => {
  await AsyncStorage.clear();
  users.watchUserProfile.mockImplementation((_db, _uid, onChange, onError) => {
    profileListener = { onChange, onError };
    return () => undefined;
  });
});

function Probe() {
  const session = useSession();
  return (
    <>
      <Text testID="stage">{session.stage}</Text>
      <Text testID="name">{session.profile?.nombre ?? ''}</Text>
    </>
  );
}

const stage = () => screen.getByTestId('stage').props.children as string;

async function renderSession(queryClient = testQueryClient()) {
  await render(
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <Probe />
      </SessionProvider>
    </QueryClientProvider>,
  );
  return queryClient;
}

describe('SessionProvider', () => {
  it('derives the stage from Firebase Auth and the profile document', async () => {
    await renderSession();
    expect(stage()).toBe('loading');

    await act(async () => authListener!(null));
    expect(stage()).toBe('signedOut');

    await act(async () => authListener!(makeUser()));
    expect(stage()).toBe('loading'); // waiting for users/{uid}

    await act(async () => profileListener.onChange(null));
    expect(stage()).toBe('privacy');

    await act(async () => profileListener.onChange(makeProfile({ profileCompleted: false })));
    expect(stage()).toBe('conditions');

    await act(async () => profileListener.onChange(makeProfile()));
    expect(stage()).toBe('ready');
  });

  it('shows an error stage (never "privacy") when the profile cannot be read', async () => {
    await renderSession();
    await act(async () => authListener!(makeUser()));
    await act(async () => profileListener.onError(new Error('offline')));
    expect(stage()).toBe('error');
  });

  it('opens offline with the profile stored on the device', async () => {
    await writeCachedProfile('u1', makeProfile({ nombre: 'Rosa' }));
    await renderSession();
    await act(async () => authListener!(makeUser()));
    await waitFor(() => expect(stage()).toBe('ready'));
    expect(screen.getByTestId('name')).toHaveTextContent('Rosa');

    // A failing live read keeps the cached profile instead of an error.
    await act(async () => profileListener.onError(new Error('unavailable')));
    expect(stage()).toBe('ready');
  });

  it('stores live profiles and wipes local data on sign-out', async () => {
    const queryClient = await renderSession();
    queryClient.setQueryData(['history', 'u1'], []);
    await AsyncStorage.setItem(QUERY_CACHE_KEY, '{}');
    await act(async () => authListener!(makeUser()));
    await act(async () => profileListener.onChange(makeProfile({ nombre: 'Luis' })));
    await waitFor(async () =>
      expect(await AsyncStorage.getItem('nutricion:profile:u1')).toContain('Luis'),
    );

    await act(async () => authListener!(null));
    await waitFor(async () => expect(await AsyncStorage.getAllKeys()).toEqual([]));
    expect(queryClient.getQueryData(['history', 'u1'])).toBeUndefined();
  });

  it('throws when used outside the provider', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await expect(render(<Probe />)).rejects.toThrow('useSession must be used inside');
  });
});
