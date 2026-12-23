/**
 * Integration tests against the Firebase Emulator Suite (*.int.test.ts).
 * Run with `npm run test:integration`, which starts the emulators.
 */
module.exports = {
  preset: 'jest-expo/node',
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    // functions/src runs against the project's firebase-admin: the copy in
    // functions/node_modules would not share its classes (FieldValue…).
    '^firebase-admin/(app|firestore)$': '<rootDir>/node_modules/firebase-admin/lib/$1/index.js',
  },
  testMatch: ['<rootDir>/src/**/*.int.test.ts', '<rootDir>/tests/**/*.int.test.ts'],
  setupFiles: ['<rootDir>/tests/helpers/setup.ts'],
  modulePathIgnorePatterns: ['<rootDir>/functions/lib/'],
  testTimeout: 30000,
  maxWorkers: 1,
};
