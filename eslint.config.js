// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierRecommended = require('eslint-plugin-prettier/recommended');

module.exports = defineConfig([
  expoConfig,
  prettierRecommended,
  {
    ignores: [
      'dist/*',
      'web-build/*',
      'coverage/*',
      'android/*',
      'ios/*',
      '.expo/*',
      'functions/lib/*',
    ],
  },
  {
    rules: {
      'no-console': ['warn', { allow: ['warn', 'error'] }],
    },
  },
  {
    // Cypress tests (web E2E): Mocha and Cypress globals.
    files: ['cypress/**/*.ts'],
    languageOptions: {
      globals: {
        cy: 'readonly',
        Cypress: 'readonly',
        describe: 'readonly',
        it: 'readonly',
        before: 'readonly',
        beforeEach: 'readonly',
        after: 'readonly',
        afterEach: 'readonly',
        expect: 'readonly',
      },
    },
  },
  {
    files: ['scripts/**', '*.config.js', '*.config.ts'],
    // Node CommonJS files: ESLint's commonjs globals leave out __dirname.
    languageOptions: { globals: { __dirname: 'readonly' } },
    rules: { 'no-console': 'off' },
  },
]);
