import { auditA11y } from '../support/a11y';
import { byTestId, fillRegisterForm, openApp } from '../support/app';

describe('(2) Registro declinando la política', () => {
  it('confirms, deletes the new account and goes back to the welcome screen', () => {
    openApp();
    fillRegisterForm();
    byTestId('btn-privacy-decline').click();
    byTestId('dialog-decline').should('be.visible');
    // On the web the Modal becomes a dialog (role, focus trap) once it has
    // faded in: before that it is only half announced.
    cy.get('[role="dialog"][aria-modal="true"]').should('exist');
    auditA11y('Diálogo de declinar la política');
    byTestId('btn-decline-confirm').click();
    byTestId('banner-declined').should('be.visible');
    byTestId('screen-welcome').should('be.visible');
    auditA11y('Bienvenida con el aviso de cuenta no creada');
  });
});
