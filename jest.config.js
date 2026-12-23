const { realpathSync } = require('node:fs');
const path = require('node:path');

/**
 * src/domain as an absolute path, written the way the coverage data writes
 * it. Jest resolves a relative threshold key ('./src/domain/') against the
 * working directory and compares it with the covered files case-sensitively.
 * On Windows the working directory may start with "c:\" (VS Code terminals)
 * while the coverage data uses the real path ("C:\"): no file matched, the
 * 90 % threshold was never checked and the run failed with "Coverage data
 * for ./src/domain/ was not found". realpathSync.native gives the same path
 * Jest uses for rootDir, whatever the working directory.
 */
const DOMAIN_DIR = path.join(realpathSync.native(__dirname), 'src', 'domain') + path.sep;

/** Unit and component tests (no Firebase emulators). */
module.exports = {
  preset: 'jest-expo',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.tsx'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  testPathIgnorePatterns: ['/node_modules/', '/e2e/', '\\.int\\.test\\.[jt]sx?$'],
  modulePathIgnorePatterns: ['<rootDir>/functions/lib/', '<rootDir>/functions/node_modules/'],
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    '!src/**/*.d.ts',
    '!src/**/__fixtures__/**',
    '!src/**/__testUtils__/**',
    '!src/**/*.int.test.{ts,tsx}',
    // Covered by the emulator integration tests (npm run test:integration).
    '!src/data/firebase/{firebase,auth,auth.native}.ts',
    '!src/data/firebase/*Repo.ts',
    '!src/data/firebase/index.ts',
    '!src/services/auth/authService.ts',
    '!src/services/auth/providers/emulatedGoogle.ts',
    // Web popup (signInWithPopup): only testable in a browser.
    '!src/services/auth/providers/google.ts',
  ],
  coverageThreshold: {
    global: { statements: 70, branches: 70, functions: 70, lines: 70 },
    [DOMAIN_DIR]: { statements: 90, branches: 90, functions: 90, lines: 90 },
  },
};
