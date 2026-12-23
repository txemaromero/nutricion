import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { renderScreen } from '@/__testUtils__/renderWithProviders';
import * as authService from '@/services/auth/authService';

import { LoginScreen } from './LoginScreen';

jest.mock('@/services/auth/authService');
const mocked = jest.mocked(authService);

const renderLogin = () => renderScreen('Login', LoginScreen);

beforeEach(() => jest.clearAllMocks());

describe('LoginScreen', () => {
  it('shows Google, email/password and the integrated password recovery (no Facebook)', async () => {
    await renderLogin();
    expect(screen.getByRole('button', { name: 'Continuar con Google' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Email')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '¿Olvidaste tu contraseña?' })).toBeOnTheScreen();
    expect(screen.queryByText(/facebook/i)).toBeNull();
  });

  it('validates the form before calling Firebase', async () => {
    await renderLogin();
    await fireEvent.press(screen.getByTestId('btn-login'));
    expect(await screen.findAllByText('⚠ Este campo es obligatorio')).toHaveLength(2);
    expect(mocked.signInWithEmail).not.toHaveBeenCalled();
  });

  it('signs in and shows translated errors', async () => {
    mocked.signInWithEmail.mockRejectedValueOnce({ code: 'auth/invalid-credential' });
    await renderLogin();
    await fireEvent.changeText(screen.getByTestId('input-email'), 'ana@example.com');
    await fireEvent.changeText(screen.getByTestId('input-password'), 'mala');
    await fireEvent.press(screen.getByTestId('btn-login'));
    expect(await screen.findByText('El email o la contraseña no son correctos.')).toBeOnTheScreen();
    expect(mocked.signInWithEmail).toHaveBeenCalledWith(
      expect.anything(),
      'ana@example.com',
      'mala',
    );
  });

  it('recovers the password with the email already typed (no second screen)', async () => {
    mocked.sendPasswordReset.mockResolvedValueOnce();
    await renderLogin();
    await fireEvent.changeText(screen.getByTestId('input-email'), 'ana@example.com');
    await fireEvent.press(screen.getByTestId('btn-forgot'));
    await waitFor(() =>
      expect(mocked.sendPasswordReset).toHaveBeenCalledWith(expect.anything(), 'ana@example.com'),
    );
    expect(screen.queryByTestId('dialog-forgot')).toBeNull();
    expect(await screen.findByTestId('login-info')).toHaveTextContent(/ana@example\.com/);
  });

  it('asks for the email in a dialog when the field is empty', async () => {
    mocked.sendPasswordReset.mockResolvedValueOnce();
    await renderLogin();
    await fireEvent.press(screen.getByTestId('btn-forgot'));
    expect(await screen.findByTestId('dialog-forgot')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('btn-forgot-send'));
    expect(
      screen.getByText('⚠ Escribe un email válido, por ejemplo nombre@dominio.com'),
    ).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId('input-forgot-email'), 'luis@example.com');
    await fireEvent.press(screen.getByTestId('btn-forgot-send'));
    await waitFor(() =>
      expect(mocked.sendPasswordReset).toHaveBeenCalledWith(expect.anything(), 'luis@example.com'),
    );
    // The email is copied to the login field, so it never has to be typed twice.
    expect(screen.getByTestId('input-email').props.value).toBe('luis@example.com');
  });

  it('does not reveal whether the account exists', async () => {
    mocked.sendPasswordReset.mockRejectedValueOnce({ code: 'auth/user-not-found' });
    await renderLogin();
    await fireEvent.changeText(screen.getByTestId('input-email'), 'nadie@example.com');
    await fireEvent.press(screen.getByTestId('btn-forgot'));
    expect(await screen.findByTestId('login-info')).toBeOnTheScreen();
  });

  it('ignores a cancelled Google sign-in', async () => {
    mocked.signInWithProvider.mockRejectedValueOnce({ code: 'google/cancelled' });
    await renderLogin();
    await fireEvent.press(screen.getByTestId('btn-google'));
    await waitFor(() =>
      expect(mocked.signInWithProvider).toHaveBeenCalledWith(expect.anything(), 'google'),
    );
    expect(screen.queryByTestId('login-error')).toBeNull();
  });
});
