import { E2E_USER } from '../../scripts/e2e-data';
import { auditA11y } from '../support/a11y';
import { byTestId, openApp } from '../support/app';

describe('(3) Login con email y recuperación de la contraseña', () => {
  it('sends the reset link to the email written, then signs in', () => {
    openApp();
    byTestId('btn-go-login').click();
    auditA11y('Iniciar sesión');
    byTestId('input-email').type(E2E_USER.email);
    // With the email written, the link is sent straight away.
    byTestId('btn-forgot').click();
    byTestId('login-info').should('be.visible').and('contain.text', E2E_USER.email);
    auditA11y('Iniciar sesión con el aviso del enlace enviado');
    byTestId('input-password').type(E2E_USER.password);
    byTestId('btn-login').click();
    byTestId('home-greeting').should('contain.text', E2E_USER.nombre);
  });
});
