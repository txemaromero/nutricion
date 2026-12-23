import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import { MainTabs } from '@/app/navigation/MainTabs';
import {
  makeProfile,
  makeSession,
  makeUser,
  renderScreen,
  renderWithProviders,
} from '@/__testUtils__/renderWithProviders';
import * as usersRepo from '@/data/firebase/usersRepo';
import * as authService from '@/services/auth/authService';

import { PersonalDataScreen } from './PersonalData/PersonalDataScreen';
import { SessionErrorScreen } from './SessionError/SessionErrorScreen';
import { WelcomeScreen } from './Welcome/WelcomeScreen';

jest.mock('@/services/auth/authService', () => ({
  ...jest.requireActual('@/services/auth/authService'),
  signOut: jest.fn().mockResolvedValue(undefined),
  resendVerificationEmail: jest.fn().mockResolvedValue(undefined),
  refreshEmailVerified: jest.fn(),
}));
jest.mock('@/data/firebase/usersRepo');
jest.mock('@/data/firebase/historyRepo', () => ({ listHistory: jest.fn().mockResolvedValue([]) }));
jest.mock('@/data/firebase/catalogRepo', () => ({
  fetchCatalog: jest.fn().mockRejectedValue(new Error('offline')),
}));
const auth = jest.mocked(authService);
const users = jest.mocked(usersRepo);

beforeEach(() => jest.clearAllMocks());

describe('WelcomeScreen', () => {
  it('shows the purpose text and the decline notice', async () => {
    await renderScreen('Welcome', WelcomeScreen, {
      session: makeSession({ stage: 'signedOut', notice: 'privacyDeclined' }),
    });
    expect(screen.getByText(/recibirás recomendaciones personalizadas/)).toBeOnTheScreen();
    expect(screen.getByTestId('banner-declined')).toBeOnTheScreen();
  });
});

describe('Home (unverified email) and Profile', () => {
  it('warns about an unverified email and resends the verification', async () => {
    const user = makeUser({ emailVerified: false });
    await renderWithProviders(<MainTabs />, { session: makeSession({ user }) });
    expect(screen.getByTestId('banner-unverified')).toBeOnTheScreen();
    expect(await screen.findByTestId('home-empty')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Reenviar email' }));
    expect(auth.resendVerificationEmail).toHaveBeenCalledWith(user);
    expect(
      await screen.findByText('Te hemos enviado de nuevo el email de verificación.'),
    ).toBeOnTheScreen();
  });

  it('drops the warning when the user comes back after opening the link elsewhere', async () => {
    // Already a mock in the React Native preset: only its calls are read.
    const addListener = jest.mocked(AppState.addEventListener);
    // Only the listeners still subscribed, as on the phone.
    const appTo = (state: AppStateStatus) =>
      act(async () => {
        addListener.mock.calls.forEach(([type, handler], i) => {
          const subscription = addListener.mock.results[i]?.value as { remove: jest.Mock };
          if (type === 'change' && subscription.remove.mock.calls.length === 0) handler(state);
        });
        await Promise.resolve();
      });
    const user = makeUser({ emailVerified: false });
    await renderWithProviders(<MainTabs />, { session: makeSession({ user }) });
    expect(await screen.findByTestId('home-empty')).toBeOnTheScreen();

    await appTo('background');
    expect(auth.refreshEmailVerified).not.toHaveBeenCalled();

    // Offline, or the link not opened yet: the warning stays.
    auth.refreshEmailVerified.mockRejectedValueOnce(new Error('auth/network-request-failed'));
    await appTo('active');
    auth.refreshEmailVerified.mockResolvedValueOnce(false);
    await appTo('active');
    expect(screen.getByTestId('banner-unverified')).toBeOnTheScreen();

    auth.refreshEmailVerified.mockResolvedValueOnce(true);
    await appTo('active');
    expect(auth.refreshEmailVerified).toHaveBeenCalledWith(user);
    await waitFor(() => expect(screen.queryByTestId('banner-unverified')).toBeNull());
    expect(auth.refreshEmailVerified).toHaveBeenCalledTimes(3);

    // Verified: nothing more to check.
    await appTo('active');
    expect(auth.refreshEmailVerified).toHaveBeenCalledTimes(3);
  });

  it('does not warn Google users or verified users', async () => {
    await renderWithProviders(<MainTabs />, {
      session: makeSession({
        user: makeUser({
          emailVerified: false,
          providerData: [{ providerId: 'google.com' }] as never,
        }),
      }),
    });
    expect(screen.queryByTestId('banner-unverified')).toBeNull();
    expect(await screen.findByTestId('home-empty')).toBeOnTheScreen();
  });

  it('profile offers conditions, privacy policy and sign out', async () => {
    await renderWithProviders(<MainTabs />);
    await fireEvent.press(screen.getByTestId('tab-profile'));
    expect((await screen.findByTestId('input-nombre')).props.value).toBe('Ana');
    expect(screen.getByTestId('btn-edit-conditions')).toBeOnTheScreen();
    expect(screen.getByTestId('btn-privacy-policy')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('btn-sign-out'));
    expect(auth.signOut).toHaveBeenCalled();
  });
});

describe('PersonalDataScreen', () => {
  it('pre-fills from the Google name, shows the email read-only and saves', async () => {
    users.updatePersonalData.mockResolvedValueOnce();
    await renderScreen('PersonalData', PersonalDataScreen, {
      session: makeSession({
        stage: 'personalData',
        user: makeUser({ displayName: 'Luis Pérez Gil', email: 'luis@gmail.com' }),
        profile: makeProfile({
          nombre: undefined,
          apellidos: undefined,
          fechaNacimiento: new Date(1950, 0, 1),
          genero: 'masculino',
        }),
      }),
    });
    expect(screen.getByTestId('input-nombre').props.value).toBe('Luis');
    expect(screen.getByTestId('input-apellidos').props.value).toBe('Pérez Gil');
    expect(screen.getByDisplayValue('luis@gmail.com').props.editable).toBe(false);
    await fireEvent.press(screen.getByTestId('btn-personal-data'));
    await waitFor(() =>
      expect(users.updatePersonalData).toHaveBeenCalledWith(expect.anything(), 'u1', {
        nombre: 'Luis',
        apellidos: 'Pérez Gil',
        fechaNacimiento: new Date(1950, 0, 1),
        genero: 'masculino',
      }),
    );
  });

  it('shows an error when saving fails', async () => {
    users.updatePersonalData.mockRejectedValueOnce({ code: 'unavailable' });
    await renderScreen('PersonalData', PersonalDataScreen, {
      session: makeSession({ stage: 'personalData' }),
    });
    await fireEvent.press(screen.getByTestId('btn-personal-data'));
    expect(await screen.findByText(/error inesperado/)).toBeOnTheScreen();
  });
});

describe('SessionErrorScreen', () => {
  it('retries or signs out without touching data', async () => {
    const session = makeSession({ stage: 'error' });
    await renderWithProviders(<SessionErrorScreen />, { session });
    await fireEvent.press(screen.getByTestId('btn-retry'));
    expect(session.retry).toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Cerrar sesión' }));
    expect(auth.signOut).toHaveBeenCalled();
  });
});
