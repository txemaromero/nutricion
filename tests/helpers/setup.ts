import { setLogLevel } from 'firebase/firestore';

// Denied writes are expected in rules tests: keep the output readable.
setLogLevel('error');

// The Admin SDK (seed) must target the emulator even outside `emulators:exec`.
process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8080';
process.env.FIREBASE_STORAGE_EMULATOR_HOST ??= '127.0.0.1:9199';
process.env.FIREBASE_AUTH_EMULATOR_HOST ??= '127.0.0.1:9099';
