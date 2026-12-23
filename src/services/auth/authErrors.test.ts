import { AuthFlowError, authErrorMessage, errorCode, isCancellation } from './authErrors';

describe('authErrors', () => {
  it.each([
    ['auth/invalid-credential', 'El email o la contraseña no son correctos.'],
    ['auth/wrong-password', 'El email o la contraseña no son correctos.'],
    ['auth/email-already-in-use', 'Ya existe una cuenta con este email. Prueba a iniciar sesión.'],
    [
      'auth/network-request-failed',
      'No hay conexión a internet. Comprueba la conexión e inténtalo de nuevo.',
    ],
    ['auth/too-many-requests', 'Demasiados intentos. Espera unos minutos y vuelve a intentarlo.'],
    ['google/not-configured', 'El acceso con Google no está configurado todavía.'],
  ])('translates %s', (code, message) => {
    expect(authErrorMessage({ code })).toBe(message);
  });

  it('falls back to a generic message', () => {
    expect(authErrorMessage(new Error('boom'))).toBe(
      'Ha ocurrido un error inesperado. Inténtalo de nuevo.',
    );
    expect(authErrorMessage({ code: 'auth/unknown' })).toMatch(/error inesperado/);
    expect(authErrorMessage(null)).toMatch(/error inesperado/);
  });

  it('recognises cancellations (no message shown)', () => {
    expect(isCancellation({ code: 'auth/popup-closed-by-user' })).toBe(true);
    expect(isCancellation(new AuthFlowError('google/cancelled'))).toBe(true);
    expect(isCancellation({ code: 'auth/invalid-credential' })).toBe(false);
    expect(isCancellation('x')).toBe(false);
  });

  it('reads codes safely', () => {
    expect(errorCode({ code: 1 })).toBeUndefined();
    expect(errorCode(new AuthFlowError('google/cancelled'))).toBe('google/cancelled');
  });
});
