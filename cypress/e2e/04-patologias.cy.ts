import { auditA11y } from '../support/a11y';
import { byTestId, login } from '../support/app';

function editConditions(): void {
  byTestId('btn-edit-conditions').click();
  byTestId('screen-conditions').should('be.visible');
}

function saveConditions(): void {
  byTestId('btn-save-conditions').click();
  byTestId('screen-profile').should('be.visible');
}

describe('(4) Marcar y desmarcar patologías', () => {
  it('adds high blood pressure, keeps it after saving and removes it again', () => {
    login();
    byTestId('tab-profile').click();
    byTestId('screen-profile').should('be.visible');
    auditA11y('Perfil');

    editConditions();
    auditA11y('Patologías (perfil)');
    byTestId('condition-diabetes').should('have.attr', 'aria-checked', 'true');
    byTestId('condition-hipertension').should('have.attr', 'aria-checked', 'false');
    byTestId('condition-hipertension').click().should('have.attr', 'aria-checked', 'true');
    saveConditions();

    editConditions();
    byTestId('condition-hipertension').should('have.attr', 'aria-checked', 'true');
    byTestId('condition-hipertension').click();
    saveConditions();

    editConditions();
    byTestId('condition-hipertension').should('have.attr', 'aria-checked', 'false');
    byTestId('condition-diabetes').should('have.attr', 'aria-checked', 'true');
  });
});
