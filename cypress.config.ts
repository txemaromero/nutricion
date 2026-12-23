import { defineConfig } from 'cypress';

/**
 * Web E2E tests (D-24): the tasks of the Maestro flows (e2e/) on the web
 * version of the app, against the Firebase Emulator Suite with the data of
 * scripts/e2e-setup.ts. `npm run e2e:web` exports the web app, serves it on
 * port 8090 (scripts/e2e-web.ts) and runs them.
 */
export default defineConfig({
  e2e: {
    baseUrl: 'http://127.0.0.1:8090',
    specPattern: 'cypress/e2e/**/*.cy.ts',
    supportFile: false,
    // A phone screen (Pixel 7 in CSS pixels), like the Android flows.
    viewportWidth: 412,
    viewportHeight: 915,
    // Sign-in and the first Firestore reads go through the emulators.
    defaultCommandTimeout: 15000,
    video: false,
  },
});
