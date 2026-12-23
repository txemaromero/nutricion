import { auditA11y } from '../support/a11y';
import { byTestId, login } from '../support/app';

describe('(6) Edición del perfil', () => {
  it('saves a new name and greets the user with it', () => {
    login();
    byTestId('tab-profile').click();
    byTestId('input-nombre').clear().type('Carmen');
    byTestId('btn-save-profile').click();
    byTestId('profile-message').should('contain.text', 'Datos actualizados.');
    auditA11y('Perfil con el aviso de datos guardados');
    byTestId('tab-home').click();
    byTestId('home-greeting').should('contain.text', 'Carmen');
  });
});
