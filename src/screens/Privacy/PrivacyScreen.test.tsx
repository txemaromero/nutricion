import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { makeSession, makeUser, renderScreen } from '@/__testUtils__/renderWithProviders';
import * as usersRepo from '@/data/firebase/usersRepo';
import * as authService from '@/services/auth/authService';

import { PrivacyScreen } from './PrivacyScreen';

jest.mock('@/services/auth/authService');
jest.mock('@/data/firebase/usersRepo');
const auth = jest.mocked(authService);
const users = jest.mocked(usersRepo);

beforeEach(() => jest.clearAllMocks());

const onboarding = (overrides = {}) =>
  makeSession({ stage: 'privacy', profile: null, ...overrides });

describe('PrivacyScreen', () => {
  it('shows the policy with Aceptar and Declinar', async () => {
    await renderScreen('Privacy', PrivacyScreen, { session: onboarding() });
    expect(screen.getByText('2. Qué datos tratamos')).toBeOnTheScreen();
    expect(screen.getByTestId('btn-privacy-accept')).toBeOnTheScreen();
    expect(screen.getByTestId('btn-privacy-decline')).toBeOnTheScreen();
  });

  it('creates the profile with consent data and the registration draft on accept', async () => {
    const draft = { nombre: 'Ana', apellidos: 'García', genero: 'femenino' as const };
    users.createUserProfile.mockResolvedValueOnce();
    await renderScreen('Privacy', PrivacyScreen, {
      session: onboarding({ registrationDraft: draft }),
    });
    await fireEvent.press(screen.getByTestId('btn-privacy-accept'));
    await waitFor(() => expect(users.createUserProfile).toHaveBeenCalled());
    expect(users.createUserProfile.mock.calls[0]!.slice(1)).toEqual([
      'u1',
      expect.objectContaining({
        email: 'ana@example.com',
        privacyVersion: expect.any(String),
        ...draft,
      }),
    ]);
  });

  it('pre-fills a Google user from the account name', async () => {
    users.createUserProfile.mockResolvedValueOnce();
    const user = makeUser({ displayName: 'Luis Pérez', photoURL: 'https://example.com/p.jpg' });
    await renderScreen('Privacy', PrivacyScreen, { session: onboarding({ user }) });
    await fireEvent.press(screen.getByTestId('btn-privacy-accept'));
    await waitFor(() =>
      expect(users.createUserProfile.mock.calls[0]![2]).toMatchObject({
        nombre: 'Luis',
        apellidos: 'Pérez',
        photoURL: 'https://example.com/p.jpg',
      }),
    );
  });

  it('explains the consequences before declining and undoes the sign-up', async () => {
    auth.cancelRegistration.mockResolvedValueOnce('deleted');
    const session = onboarding();
    await renderScreen('Privacy', PrivacyScreen, { session });
    await fireEvent.press(screen.getByTestId('btn-privacy-decline'));
    expect(await screen.findByText(/no es posible usar la aplicación/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('btn-decline-confirm'));
    await waitFor(() => expect(auth.cancelRegistration).toHaveBeenCalled());
    expect(session.setNotice).toHaveBeenCalledWith('privacyDeclined');
    expect(users.createUserProfile).not.toHaveBeenCalled();
  });

  it('can go back to reading instead of declining', async () => {
    await renderScreen('Privacy', PrivacyScreen, { session: onboarding() });
    await fireEvent.press(screen.getByTestId('btn-privacy-decline'));
    await fireEvent.press(await screen.findByTestId('btn-keep-reading'));
    expect(auth.cancelRegistration).not.toHaveBeenCalled();
  });

  it('is read-only from the profile', async () => {
    await renderScreen('PrivacyPolicy', PrivacyScreen);
    expect(screen.queryByTestId('btn-privacy-accept')).toBeNull();
  });
});
