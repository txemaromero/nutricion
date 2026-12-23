import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  getAuth,
  type Auth,
} from 'firebase/auth';
import { getApps as getAdminApps, initializeApp as initializeAdminApp } from 'firebase-admin/app';
import {
  FieldValue,
  getFirestore as getAdminFirestore,
  type Firestore as AdminFirestore,
} from 'firebase-admin/firestore';
import { connectFirestoreEmulator, initializeFirestore, type Firestore } from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions, type Functions } from 'firebase/functions';
import { connectStorageEmulator, getStorage, type FirebaseStorage } from 'firebase/storage';

import { FUNCTIONS_REGION } from '@/data/firebase/config';
import type { Product } from '@/types';

export const PROJECT_ID = 'demo-nutricion';
export const HOST = '127.0.0.1';
export const PORTS = { auth: 9099, firestore: 8080, storage: 9199, functions: 5001 } as const;
const ROOT = join(__dirname, '..', '..');

/** Rules test environment (Firestore + Storage) with the project's rule files. */
export function createRulesEnvironment(): Promise<RulesTestEnvironment> {
  return initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      host: HOST,
      port: PORTS.firestore,
      rules: readFileSync(join(ROOT, 'firestore.rules'), 'utf8'),
    },
    storage: {
      host: HOST,
      port: PORTS.storage,
      rules: readFileSync(join(ROOT, 'storage.rules'), 'utf8'),
    },
  });
}

/** Deletes every Firestore document in the emulator (independent test runs). */
export async function clearFirestoreEmulator(): Promise<void> {
  const url = `http://${HOST}:${PORTS.firestore}/emulator/v1/projects/${PROJECT_ID}/databases/(default)/documents`;
  const response = await fetch(url, { method: 'DELETE' });
  if (!response.ok) throw new Error(`Could not clear the Firestore emulator: ${response.status}`);
}

/** Deletes every account in the Auth emulator. */
export async function clearAuthEmulator(): Promise<void> {
  const url = `http://${HOST}:${PORTS.auth}/emulator/v1/projects/${PROJECT_ID}/accounts`;
  const response = await fetch(url, { method: 'DELETE' });
  if (!response.ok) throw new Error(`Could not clear the Auth emulator: ${response.status}`);
}

let adminDb: AdminFirestore | undefined;

/** Admin SDK Firestore on the emulator: what the Cloud Function uses. */
export function getAdminDb(): AdminFirestore {
  if (adminDb) return adminDb;
  const app =
    getAdminApps().find((a) => a.name === 'tests-admin') ??
    initializeAdminApp({ projectId: PROJECT_ID }, 'tests-admin');
  adminDb = getAdminFirestore(app);
  adminDb.settings({ ignoreUndefinedProperties: true });
  return adminDb;
}

/**
 * Writes products/{barcode} as the Cloud Functions do (Admin SDK): clients
 * cannot create products (firestore.rules, D-28). `extra` adds or overrides
 * fields, e.g. `{ createdBy: uid }` for a product registered by a user.
 */
export async function seedProduct(
  product: Product,
  extra: Record<string, unknown> = {},
): Promise<void> {
  await getAdminDb()
    .collection('products')
    .doc(product.barcode)
    .set({
      ...product,
      fetchedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
      ...extra,
    });
}

export type TestClient = {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  storage: FirebaseStorage;
  functions: Functions;
  uid: string;
  email: string;
  cleanup: () => Promise<void>;
};

let counter = 0;

/**
 * A real modular client signed in against the Auth emulator: exercises the
 * repositories exactly as the app does, security rules included.
 */
export async function createSignedInClient(): Promise<TestClient> {
  counter += 1;
  const name = `client-${Date.now()}-${counter}`;
  const app = initializeApp(
    { apiKey: 'demo-api-key', projectId: PROJECT_ID, storageBucket: `${PROJECT_ID}.appspot.com` },
    name,
  );
  const auth = getAuth(app);
  connectAuthEmulator(auth, `http://${HOST}:${PORTS.auth}`, { disableWarnings: true });
  const db = initializeFirestore(app, { ignoreUndefinedProperties: true });
  connectFirestoreEmulator(db, HOST, PORTS.firestore);
  const storage = getStorage(app);
  connectStorageEmulator(storage, HOST, PORTS.storage);
  const functions = getFunctions(app, FUNCTIONS_REGION);
  connectFunctionsEmulator(functions, HOST, PORTS.functions);

  const email = `${name}@example.com`;
  const credential = await createUserWithEmailAndPassword(auth, email, 'Contraseña-segura-1');
  return {
    app,
    auth,
    db,
    storage,
    functions,
    uid: credential.user.uid,
    email,
    cleanup: () => deleteApp(app),
  };
}
