import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { renderScreen } from '@/__testUtils__/renderWithProviders';
import * as authService from '@/services/auth/authService';

import { ChangePasswordScreen } from './ChangePasswordScreen';

jest.mock('@/services/auth/authService');
const auth = jest.mocked(authService);

async function fill(current: string, next: string, confirm: string) {
  await fireEvent.changeText(screen.getByTestId('input-current'), current);
  await fireEvent.changeText(screen.getByTestId('input-next'), next);
  await fireEvent.changeText(screen.getByTestId('input-confirm'), confirm);
  await fireEvent.press(screen.getByTestId('btn-change-password-submit'));
}

beforeEach(() => jest.clearAllMocks());

describe('ChangePasswordScreen', () => {
  it('validates length and confirmation before calling Firebase', async () => {
    await renderScreen('ChangePassword', ChangePasswordScreen);
    await fill('actual', 'corta', 'otra');
    expect(
      await screen.findByText('⚠ La contraseña debe tener al menos 8 caracteres'),
    ).toBeOnTheScreen();
    expect(screen.getByText('⚠ Las contraseñas no coinciden')).toBeOnTheScreen();
    expect(auth.changePassword).not.toHaveBeenCalled();
  });

  it('re-authenticates with the current password and confirms the change', async () => {
    auth.changePassword.mockResolvedValue();
    await renderScreen('ChangePassword', ChangePasswordScreen);
    await fill('actual-1', 'Nueva-clave-2', 'Nueva-clave-2');
    await waitFor(() =>
      expect(auth.changePassword).toHaveBeenCalledWith(
        expect.anything(),
        'actual-1',
        'Nueva-clave-2',
      ),
    );
    expect(await screen.findByText('Contraseña cambiada correctamente.')).toBeOnTheScreen();
    expect(screen.getByTestId('input-current').props.value).toBe('');
  });

  it('shows a clear message when the current password is wrong', async () => {
    auth.changePassword.mockRejectedValue({ code: 'auth/invalid-credential' });
    await renderScreen('ChangePassword', ChangePasswordScreen);
    await fill('mala', 'Nueva-clave-2', 'Nueva-clave-2');
    expect(await screen.findByText('El email o la contraseña no son correctos.')).toBeOnTheScreen();
  });
});
