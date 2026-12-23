import { E2E_USER } from '../../scripts/e2e-data';

/** react-native-web turns each `testID` into `data-testid`: the same ids as the Maestro flows. */
export function byTestId(id: string): Cypress.Chainable<JQuery<HTMLElement>> {
  return cy.get(`[data-testid="${id}"]`);
}

/**
 * Opens the app signed out and with no saved data. Cypress clears the local
 * storage between tests, but not IndexedDB, where Firebase keeps the session.
 */
export function openApp(): void {
  cy.visit('/', {
    onBeforeLoad(win) {
      win.indexedDB.deleteDatabase('firebaseLocalStorageDb');
    },
  });
  byTestId('screen-welcome').should('be.visible');
}

/** Signs in with the account created by scripts/e2e-setup.ts (e2e/subflows/login.yaml). */
export function login(): void {
  openApp();
  byTestId('btn-go-login').click();
  byTestId('input-email').type(E2E_USER.email);
  byTestId('input-password').type(E2E_USER.password);
  byTestId('btn-login').click();
  byTestId('screen-home').should('be.visible');
}

/** Fills and sends the registration form with a new email (e2e/subflows/register-form.yaml). */
export function fillRegisterForm(): void {
  byTestId('btn-go-register').click();
  byTestId('input-nombre').type('Marta');
  byTestId('input-apellidos').type('Prueba Registro');
  byTestId('input-email').type(`marta.${Date.now()}@nutricion.test`);
  byTestId('input-password').type(E2E_USER.password);
  // The browser's date field takes the value as yyyy-mm-dd.
  byTestId('input-fecha').type('1960-01-01');
  byTestId('radio-genero-femenino').click();
  byTestId('btn-register').click();
  byTestId('screen-privacy').should('be.visible');
}
