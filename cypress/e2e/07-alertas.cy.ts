import { auditA11y } from '../support/a11y';
import { byTestId, login } from '../support/app';

describe('Alertas alimentarias (D-33)', () => {
  it('warns about the new alerts in Home and stops once they are seen', () => {
    login();
    byTestId('banner-alerts')
      .should('be.visible')
      .and('contain.text', 'Hay 2 alertas alimentarias nuevas');
    auditA11y('Inicio con alertas nuevas');
    byTestId('btn-home-alerts').click();
    byTestId('screen-alerts').should('be.visible');
    auditA11y('Alertas alimentarias');
    byTestId('alert-2026_81').scrollIntoView().should('contain.text', 'Listeria monocytogenes');
    // The header's back button has no testID on web: it is found by its name,
    // "Volver" (WebBackButton; React Navigation's own one said "Volver, back").
    // It may be a link or a button, depending on whether the screen has a URL.
    cy.get('[aria-label="Volver"]').filter(':visible').click();
    byTestId('card-alerts').should('exist');
    byTestId('banner-alerts').should('not.exist');
  });
});
