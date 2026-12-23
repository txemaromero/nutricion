/**
 * Test data of the E2E tests, shared by scripts/e2e-setup.ts (which creates
 * it in the emulators) and the web tests (cypress/). The Maestro flows repeat
 * the account in their `env` (e2e/subflows/login.yaml, e2e/03-*.yaml).
 */
export const E2E_USER = {
  email: 'e2e@nutricion.test',
  // ASCII only: Maestro types through adb, which cannot enter "ñ".
  password: 'Segura-E2e-2026',
  nombre: 'Elena',
  apellidos: 'Prueba Maestro',
};

/** Nutella, saved in the product cache: no test calls Open Food Facts. */
export const E2E_PRODUCT = '3017620422003';
