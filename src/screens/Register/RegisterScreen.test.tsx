import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { makeSession, renderScreen } from '@/__testUtils__/renderWithProviders';
import * as authService from '@/services/auth/authService';

import { RegisterScreen } from './RegisterScreen';

jest.mock('@/services/auth/authService');
const mocked = jest.mocked(authService);

beforeEach(() => jest.clearAllMocks());

async function fillForm() {
  await fireEvent.changeText(screen.getByTestId('input-nombre'), 'Ana');
  await fireEvent.changeText(screen.getByTestId('input-apellidos'), 'García');
  await fireEvent.changeText(screen.getByTestId('input-email'), 'ana@example.com');
  await fireEvent.changeText(screen.getByTestId('input-password'), 'Abcdefgh1!');
  await fireEvent.press(screen.getByTestId('radio-genero-femenino'));
}

describe('RegisterScreen', () => {
  it('has no privacy checkbox (prototype v2) and shows password strength', async () => {
    await renderScreen('Register', RegisterScreen, {
      session: makeSession({ stage: 'signedOut' }),
    });
    expect(screen.queryByRole('checkbox')).toBeNull();
    await fireEvent.changeText(screen.getByTestId('input-password'), 'abc');
    expect(screen.getByText('Seguridad de la contraseña: demasiado corta')).toBeOnTheScreen();
  });

  it('requires every field, including the birth date', async () => {
    await renderScreen('Register', RegisterScreen, {
      session: makeSession({ stage: 'signedOut' }),
    });
    await fillForm();
    await fireEvent.press(screen.getByTestId('btn-register'));
    expect(await screen.findByText('⚠ Indica tu fecha de nacimiento')).toBeOnTheScreen();
    expect(mocked.registerWithEmail).not.toHaveBeenCalled();
  });

  it('keeps the personal data as an in-memory draft and creates the account', async () => {
    const session = makeSession({ stage: 'signedOut' });
    mocked.registerWithEmail.mockResolvedValueOnce({} as never);
    await renderScreen('Register', RegisterScreen, { session });
    await fillForm();
    // iOS (Jest platform) date picker: open, accept the default date.
    await fireEvent.press(screen.getByTestId('input-fecha'));
    await fireEvent.press(await screen.findByRole('button', { name: 'Aceptar' }));
    await fireEvent.press(screen.getByTestId('btn-register'));
    await waitFor(() => expect(mocked.registerWithEmail).toHaveBeenCalled());
    expect(mocked.registerWithEmail.mock.calls[0]![1]).toEqual({
      email: 'ana@example.com',
      password: 'Abcdefgh1!',
      displayName: 'Ana García',
    });
    expect(session.setRegistrationDraft).toHaveBeenCalledWith(
      expect.objectContaining({ nombre: 'Ana', apellidos: 'García', genero: 'femenino' }),
    );
  });

  it('shows the Firebase error and drops the draft when the email is taken', async () => {
    const session = makeSession({ stage: 'signedOut' });
    mocked.registerWithEmail.mockRejectedValueOnce({ code: 'auth/email-already-in-use' });
    await renderScreen('Register', RegisterScreen, { session });
    await fillForm();
    await fireEvent.press(screen.getByTestId('input-fecha'));
    await fireEvent.press(await screen.findByRole('button', { name: 'Aceptar' }));
    await fireEvent.press(screen.getByTestId('btn-register'));
    expect(await screen.findByTestId('register-error')).toHaveTextContent(/Ya existe una cuenta/);
    expect(session.setRegistrationDraft).toHaveBeenLastCalledWith(null);
  });
});
