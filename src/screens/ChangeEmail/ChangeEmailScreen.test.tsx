import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { renderScreen } from '@/__testUtils__/renderWithProviders';
import * as authService from '@/services/auth/authService';

import { ChangeEmailScreen } from './ChangeEmailScreen';

jest.mock('@/services/auth/authService');
const auth = jest.mocked(authService);

async function fill(email: string, password: string) {
  await fireEvent.changeText(screen.getByTestId('input-new-email'), email);
  await fireEvent.changeText(screen.getByTestId('input-password'), password);
  await fireEvent.press(screen.getByTestId('btn-change-email-submit'));
}

beforeEach(() => jest.clearAllMocks());

describe('ChangeEmailScreen (D-30)', () => {
  it('shows the current email and explains that a link will be sent', async () => {
    await renderScreen('ChangeEmail', ChangeEmailScreen);
    expect(screen.getByTestId('input-current-email').props.value).toBe('ana@example.com');
    expect(screen.getByTestId('input-current-email').props.editable).toBe(false);
    expect(screen.getByText(/Te enviaremos un enlace al nuevo email/)).toBeOnTheScreen();
  });

  it('validates the new email and the password before calling Firebase', async () => {
    await renderScreen('ChangeEmail', ChangeEmailScreen);
    await fill('no-es-un-email', '');
    expect(await screen.findByText(/⚠ Escribe un email válido/)).toBeOnTheScreen();
    expect(screen.getByText('⚠ Este campo es obligatorio')).toBeOnTheScreen();

    await fill(' ANA@example.com ', 'clave');
    expect(await screen.findByText('⚠ Escribe un email distinto del actual')).toBeOnTheScreen();
    expect(auth.requestEmailChange).not.toHaveBeenCalled();
  });

  it('sends the link with the current password and says where it went', async () => {
    auth.requestEmailChange.mockResolvedValue();
    await renderScreen('ChangeEmail', ChangeEmailScreen);
    await fill(' ana.nueva@example.com ', 'actual-1');
    await waitFor(() =>
      expect(auth.requestEmailChange).toHaveBeenCalledWith(
        expect.objectContaining({ uid: 'u1' }),
        'actual-1',
        'ana.nueva@example.com',
      ),
    );
    expect(
      await screen.findByText(/Te hemos enviado un enlace a ana\.nueva@example\.com/),
    ).toBeOnTheScreen();
    expect(screen.getByTestId('input-new-email').props.value).toBe('');
    expect(screen.getByTestId('input-password').props.value).toBe('');
  });

  it.each([
    [{ code: 'auth/email-already-in-use' }, 'Ese email ya lo usa otra cuenta.'],
    [{ code: 'auth/invalid-credential' }, 'La contraseña actual no es correcta.'],
    [{ code: 'auth/wrong-password' }, 'La contraseña actual no es correcta.'],
    [{ code: 'auth/network-request-failed' }, /No hay conexión a internet/],
  ])('explains %j', async (error, message) => {
    auth.requestEmailChange.mockRejectedValue(error);
    await renderScreen('ChangeEmail', ChangeEmailScreen);
    await fill('ana.nueva@example.com', 'clave');
    expect(await screen.findByText(message)).toBeOnTheScreen();
    // The typed email stays, so the user can correct it.
    expect(screen.getByTestId('input-new-email').props.value).toBe('ana.nueva@example.com');
  });
});
