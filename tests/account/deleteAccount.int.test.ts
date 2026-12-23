import { deleteApp, initializeApp as initializeAdminApp, type App } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

import { saveCompletion } from '@/data/firebase/completionsRepo';
import { recordScan } from '@/data/firebase/historyRepo';
import { avatarPath, uploadImage } from '@/data/firebase/storageRepo';
import { createUserProfile } from '@/data/firebase/usersRepo';
import { makeProduct } from '@/domain/__testUtils__/makeProduct';
import { deleteAccount } from '@/services/accountService';
import { reauthenticateWithPassword, signInWithEmail } from '@/services/auth/authService';

import {
  createSignedInClient,
  HOST,
  PORTS,
  PROJECT_ID,
  seedProduct,
  type TestClient,
} from '../helpers/emulators';

let client: TestClient;
let admin: App;

beforeAll(() => {
  admin = initializeAdminApp(
    { projectId: PROJECT_ID, storageBucket: `${PROJECT_ID}.appspot.com` },
    `admin-delete-${Date.now()}`,
  );
});

afterAll(async () => {
  await deleteApp(admin);
});

beforeEach(async () => {
  client = await createSignedInClient();
});

afterEach(async () => {
  await client.cleanup();
});

describe('delete account (GDPR right to erasure)', () => {
  it('removes profile, history, completions and avatar, anonymises products and deletes the login', async () => {
    const { db, storage, uid, email, auth } = client;
    await createUserProfile(db, uid, { email, privacyVersion: 'v1', nombre: 'Ana' });
    await recordScan(db, uid, {
      barcode: '3017620422003',
      productName: 'Nutella',
      nutriScoreGrade: 'e',
      nutriScoreSource: 'off',
      globalVerdict: 'NO_RECOMENDADO',
      verdicts: {},
      conditionIdsAtScan: [],
    });
    await saveCompletion(db, uid, {
      barcode: '3017620422003',
      nutriments: { salt100g: 0.1 },
      allergens: [],
    });
    const barcode = `8${String(Date.now()).slice(-11)}`;
    const product = makeProduct({ barcode: `${barcode}${checkDigit(barcode)}`, source: 'user' });
    await seedProduct(product, { createdBy: uid });
    await uploadImage(storage, avatarPath(uid), new Uint8Array([0xff, 0xd8, 0xff]));
    expect(await listStorage(`avatars/${uid}/`)).toHaveLength(1);

    await deleteAccount(auth.currentUser!, { db, storage }, () =>
      reauthenticateWithPassword(auth.currentUser!, 'Contraseña-segura-1'),
    );

    const firestore = getFirestore(admin);
    expect((await firestore.doc(`users/${uid}`).get()).exists).toBe(false);
    expect((await firestore.collection(`users/${uid}/history`).get()).empty).toBe(true);
    expect((await firestore.collection(`users/${uid}/completions`).get()).empty).toBe(true);
    const stored = await firestore.doc(`products/${product.barcode}`).get();
    expect(stored.exists).toBe(true);
    expect(stored.get('createdBy')).toBeUndefined();
    const files = await listStorage(`avatars/${uid}/`);
    expect(files).toHaveLength(0);
    await expect(signInWithEmail(auth, email, 'Contraseña-segura-1')).rejects.toMatchObject({
      code: 'auth/user-not-found',
    });
  });

  it('does not delete anything if re-authentication fails', async () => {
    const { db, storage, uid, email, auth } = client;
    await createUserProfile(db, uid, { email, privacyVersion: 'v1' });
    await expect(
      deleteAccount(auth.currentUser!, { db, storage }, () =>
        reauthenticateWithPassword(auth.currentUser!, 'incorrecta'),
      ),
    ).rejects.toBeDefined();
    expect((await getFirestore(admin).doc(`users/${uid}`).get()).exists).toBe(true);
  });
});

/** Storage emulator REST API; "Bearer owner" acts as admin (bypasses rules). */
async function listStorage(prefix: string): Promise<unknown[]> {
  const bucket = `${PROJECT_ID}.appspot.com`;
  const res = await fetch(
    `http://${HOST}:${PORTS.storage}/v0/b/${bucket}/o?prefix=${encodeURIComponent(prefix)}`,
    { headers: { Authorization: 'Bearer owner' } },
  );
  const body = (await res.json()) as { items?: unknown[] };
  return body.items ?? [];
}

function checkDigit(body12: string): number {
  const sum = [...body12]
    .map(Number)
    .reverse()
    .reduce((acc, d, i) => acc + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10;
}
