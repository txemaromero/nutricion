import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { MainTabs } from '@/app/navigation/MainTabs';
import { makeSession, makeUser, renderWithProviders } from '@/__testUtils__/renderWithProviders';
import * as usersRepo from '@/data/firebase/usersRepo';
import * as accountService from '@/services/accountService';
import * as authService from '@/services/auth/authService';
import * as photoService from '@/services/photoService';

jest.mock('@/data/firebase/usersRepo');
jest.mock('@/data/firebase/historyRepo', () => ({ listHistory: jest.fn().mockResolvedValue([]) }));
jest.mock('@/data/firebase/catalogRepo', () => ({
  fetchCatalog: jest.fn().mockRejectedValue(new Error('offline')),
}));
jest.mock('@/services/accountService');
jest.mock('@/services/auth/authService', () => ({
  ...jest.requireActual('@/services/auth/authService'),
  signOut: jest.fn().mockResolvedValue(undefined),
  reauthenticateWithPassword: jest.fn().mockResolvedValue(undefined),
  reauthenticateWithProvider: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('@/services/photoService', () => ({
  ...jest.requireActual('@/services/photoService'),
  pickPhoto: jest.fn(),
  prepareForUpload: jest.fn(),
  uploadPhoto: jest.fn(),
}));

const users = jest.mocked(usersRepo);
const account = jest.mocked(accountService);
const auth = jest.mocked(authService);
const photos = jest.mocked(photoService);

async function renderProfile(session = makeSession()) {
  await renderWithProviders(<MainTabs />, { session });
  await fireEvent.press(screen.getByTestId('tab-profile'));
  await screen.findByTestId('screen-profile');
  return session;
}

beforeEach(() => jest.clearAllMocks());

describe('ProfileScreen', () => {
  it('shows the personal data form with a read-only email and saves changes', async () => {
    users.updatePersonalData.mockResolvedValue();
    await renderProfile();
    expect(screen.getByTestId('input-nombre').props.value).toBe('Ana');
    expect(screen.getByTestId('input-email').props.editable).toBe(false);
    await fireEvent.changeText(screen.getByTestId('input-apellidos'), 'García Pérez');
    await fireEvent.press(screen.getByTestId('btn-save-profile'));
    await waitFor(() =>
      expect(users.updatePersonalData).toHaveBeenCalledWith(expect.anything(), 'u1', {
        nombre: 'Ana',
        apellidos: 'García Pérez',
        fechaNacimiento: new Date(1955, 2, 3),
        genero: 'femenino',
      }),
    );
    expect(await screen.findByText('Datos actualizados.')).toBeOnTheScreen();
  });

  it('changes the profile photo from the gallery', async () => {
    photos.pickPhoto.mockResolvedValue({ uri: 'file:///a.jpg', width: 2000, height: 2000 });
    photos.prepareForUpload.mockResolvedValue('file:///small.jpg');
    photos.uploadPhoto.mockResolvedValue('https://storage/avatar.jpg?alt=media&token=t');
    users.updatePhotoURL.mockResolvedValue();
    await renderProfile();
    expect(screen.getByTestId('avatar-initials')).toHaveAccessibleName(
      'Sin foto de perfil. Iniciales AG',
    );
    await fireEvent.press(screen.getByTestId('btn-edit-photo'));
    await fireEvent.press(await screen.findByTestId('btn-avatar-library'));
    await waitFor(() => expect(users.updatePhotoURL).toHaveBeenCalled());
    expect(photos.uploadPhoto).toHaveBeenCalledWith(
      expect.anything(),
      'avatars/u1/avatar.jpg',
      'file:///small.jpg',
    );
    expect(users.updatePhotoURL.mock.calls[0]![2]).toMatch(
      /^https:\/\/storage\/avatar\.jpg\?alt=media&token=t&v=\d+$/,
    );
  });

  it('offers email and password change only to email accounts', async () => {
    await renderProfile();
    expect(screen.getByTestId('btn-change-email')).toBeOnTheScreen();
    expect(screen.getByTestId('btn-change-password')).toBeOnTheScreen();
    expect(screen.getByText(/usa «Cambiar email» en los ajustes/)).toBeOnTheScreen();
  });

  it('hides email and password change for Google accounts', async () => {
    await renderProfile(
      makeSession({ user: makeUser({ providerData: [{ providerId: 'google.com' }] as never }) }),
    );
    expect(screen.queryByTestId('btn-change-email')).toBeNull();
    expect(screen.queryByTestId('btn-change-password')).toBeNull();
    expect(screen.getByText(/Es el email de tu cuenta de Google/)).toBeOnTheScreen();
  });

  it('deletes the account after confirming the password', async () => {
    account.deleteAccount.mockImplementation(async (_u, _s, reauth) => reauth());
    const session = await renderProfile();
    await fireEvent.press(screen.getByTestId('btn-delete-account'));
    expect(await screen.findByText(/Esta acción no se puede deshacer/)).toBeOnTheScreen();
    expect(screen.getByTestId('btn-confirm-delete')).toBeDisabled();
    await fireEvent.changeText(screen.getByTestId('input-delete-password'), 'secreta');
    await fireEvent.press(screen.getByTestId('btn-confirm-delete'));
    await waitFor(() => expect(auth.signOut).toHaveBeenCalled());
    expect(auth.reauthenticateWithPassword).toHaveBeenCalledWith(expect.anything(), 'secreta');
    expect(session.setNotice).toHaveBeenCalledWith('accountDeleted');
  });

  it('re-authenticates Google users with Google and reports wrong passwords', async () => {
    account.deleteAccount.mockImplementation(async (_u, _s, reauth) => reauth());
    await renderProfile(
      makeSession({ user: makeUser({ providerData: [{ providerId: 'google.com' }] as never }) }),
    );
    await fireEvent.press(screen.getByTestId('btn-delete-account'));
    expect(await screen.findByText(/volver a elegir tu cuenta de Google/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('btn-confirm-delete'));
    await waitFor(() =>
      expect(auth.reauthenticateWithProvider).toHaveBeenCalledWith(expect.anything(), 'google'),
    );
  });

  it('explains a failed deletion and keeps the user signed in', async () => {
    account.deleteAccount.mockRejectedValue({ code: 'auth/invalid-credential' });
    await renderProfile();
    await fireEvent.press(screen.getByTestId('btn-delete-account'));
    await fireEvent.changeText(await screen.findByTestId('input-delete-password'), 'mala');
    await fireEvent.press(screen.getByTestId('btn-confirm-delete'));
    expect(await screen.findByTestId('delete-error')).toBeOnTheScreen();
    expect(auth.signOut).not.toHaveBeenCalled();
  });

  it('signs out', async () => {
    await renderProfile();
    await fireEvent.press(screen.getByTestId('btn-sign-out'));
    expect(auth.signOut).toHaveBeenCalled();
  });
});
