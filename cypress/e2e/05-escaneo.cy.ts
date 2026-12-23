import { E2E_PRODUCT } from '../../scripts/e2e-data';
import { auditA11y } from '../support/a11y';
import { byTestId, login } from '../support/app';

describe('(5) Escaneo con entrada manual de un código conocido', () => {
  it('shows Nutella as not recommended for diabetes, with the reason in the detail', () => {
    login();
    byTestId('tab-scan').click();
    byTestId('screen-scan').should('be.visible');
    auditA11y('Escanear');
    byTestId('btn-manual').click();
    byTestId('input-barcode').type(E2E_PRODUCT);
    byTestId('btn-manual-search').click();
    byTestId('scan-result').should('be.visible');
    byTestId('result-name').should('contain.text', 'Nutella');
    byTestId('result-verdict').should('contain.text', 'No recomendado');
    auditA11y('Resultado del escaneo');
    // The whole card is the button; "Ver detalle" is a text inside it.
    cy.contains('Ver detalle').click();
    // Screens left behind stay in the page, hidden: look only in the detail.
    byTestId('screen-product-detail').within(() => {
      cy.contains('Diabetes').should('be.visible');
      cy.contains('Alto contenido en azúcares').scrollIntoView().should('be.visible');
    });
    auditA11y('Detalle del producto');
  });
});
