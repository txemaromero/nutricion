import { auditA11y } from '../support/a11y';
import { byTestId, fillRegisterForm, openApp } from '../support/app';

describe('(1) Registro completo aceptando la política', () => {
  it('registers, accepts the policy, picks diabetes and greets the new user', () => {
    openApp();
    auditA11y('Bienvenida');
    fillRegisterForm();
    auditA11y('Política de privacidad');
    byTestId('btn-privacy-accept').click();
    byTestId('screen-conditions').should('be.visible');
    auditA11y('Patologías (registro)');
    byTestId('condition-diabetes').click().should('have.attr', 'aria-checked', 'true');
    byTestId('btn-save-conditions').click();
    byTestId('home-greeting').should('contain.text', 'Marta');
    auditA11y('Inicio (usuario nuevo)');
  });
});
