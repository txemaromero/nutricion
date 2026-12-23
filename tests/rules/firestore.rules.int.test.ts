import {
  assertFails,
  assertSucceeds,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  increment,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';

import { createRulesEnvironment } from '../helpers/emulators';

let env: RulesTestEnvironment;

const ALICE = { uid: 'alice', email: 'alice@example.com' };
const BOB = { uid: 'bob', email: 'bob@example.com' };

const alice = () => env.authenticatedContext(ALICE.uid, { email: ALICE.email }).firestore();
const bob = () => env.authenticatedContext(BOB.uid, { email: BOB.email }).firestore();
const anonymous = () => env.unauthenticatedContext().firestore();

const newUser = (overrides: Record<string, unknown> = {}) => ({
  email: ALICE.email,
  nombre: 'Alicia',
  conditionIds: [],
  profileCompleted: false,
  privacyVersion: '2026-12-draft',
  privacyAcceptedAt: serverTimestamp(),
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
  ...overrides,
});

const historyEntry = (overrides: Record<string, unknown> = {}) => ({
  barcode: '3017620422003',
  productName: 'Nutella',
  nutriScoreGrade: 'e',
  nutriScoreSource: 'off',
  globalVerdict: 'NO_RECOMENDADO',
  verdicts: { diabetes: 'NO_RECOMENDADO', general: 'PRECAUCION' },
  conditionIdsAtScan: ['diabetes'],
  scannedAt: serverTimestamp(),
  count: 1,
  ...overrides,
});

const product = (overrides: Record<string, unknown> = {}) => ({
  barcode: '3017620422003',
  name: 'Nutella',
  nutriments: { sugars100g: 56.3 },
  labels: [],
  ingredientTags: [],
  categories: [],
  category: 'general',
  nutriScore: { grade: 'e', score: 31, source: 'off' },
  source: 'off',
  fetchedAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
  ...overrides,
});

/** Writes documents bypassing the rules (test setup). */
async function seed(path: string, data: Record<string, unknown>) {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), path), data);
  });
}

beforeAll(async () => {
  env = await createRulesEnvironment();
});

afterEach(async () => {
  await env.clearFirestore();
});

afterAll(async () => {
  await env.cleanup();
});

describe('users/{uid}', () => {
  it('lets a user create their own profile with server timestamps', async () => {
    await assertSucceeds(setDoc(doc(alice(), 'users/alice'), newUser()));
  });

  it('rejects creating another user’s profile', async () => {
    await assertFails(setDoc(doc(bob(), 'users/alice'), newUser()));
  });

  it('rejects unknown fields, invalid values and client timestamps', async () => {
    const ref = doc(alice(), 'users/alice');
    await assertFails(setDoc(ref, newUser({ isAdmin: true })));
    await assertFails(setDoc(ref, newUser({ genero: 'otro' })));
    await assertFails(setDoc(ref, newUser({ createdAt: Timestamp.fromMillis(0) })));
    await assertFails(setDoc(ref, newUser({ email: 'other@example.com' })));
    await assertFails(setDoc(ref, newUser({ nombre: '' })));
    await assertFails(setDoc(ref, newUser({ conditionIds: 'diabetes' })));
  });

  it('only lets the owner read and delete the profile', async () => {
    await seed('users/alice', newUser({ createdAt: Timestamp.now(), updatedAt: Timestamp.now() }));
    await assertSucceeds(getDoc(doc(alice(), 'users/alice')));
    await assertFails(getDoc(doc(bob(), 'users/alice')));
    await assertFails(getDoc(doc(anonymous(), 'users/alice')));
    await assertFails(deleteDoc(doc(bob(), 'users/alice')));
    await assertSucceeds(deleteDoc(doc(alice(), 'users/alice')));
  });

  it('allows updates that keep email and createdAt and stamp updatedAt', async () => {
    await seed(
      'users/alice',
      newUser({
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
        privacyAcceptedAt: Timestamp.now(),
      }),
    );
    const ref = doc(alice(), 'users/alice');
    await assertSucceeds(
      updateDoc(ref, {
        conditionIds: ['diabetes'],
        profileCompleted: true,
        updatedAt: serverTimestamp(),
      }),
    );
    await assertFails(updateDoc(ref, { conditionIds: [], updatedAt: Timestamp.now() }));
    await assertFails(updateDoc(ref, { email: 'x@example.com', updatedAt: serverTimestamp() }));
    await assertFails(
      updateDoc(ref, { createdAt: serverTimestamp(), updatedAt: serverTimestamp() }),
    );
  });

  it('lets the email follow only the account email after a change (D-30)', async () => {
    // The profile still has the old address; the account already has the new one.
    await seed(
      'users/alice',
      newUser({
        email: 'alicia-antes@example.com',
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
        privacyAcceptedAt: Timestamp.now(),
      }),
    );
    const ref = doc(alice(), 'users/alice');
    await assertFails(updateDoc(ref, { email: 'otra@example.com', updatedAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(ref, { email: ALICE.email, updatedAt: serverTimestamp() }));
    // Bob cannot copy his own email into Alice's profile either.
    await assertFails(
      updateDoc(doc(bob(), 'users/alice'), { email: BOB.email, updatedAt: serverTimestamp() }),
    );
  });
});

describe('users/{uid}/history/{barcode}', () => {
  const path = 'users/alice/history/3017620422003';

  it('lets the owner create an entry with count 1', async () => {
    await assertSucceeds(setDoc(doc(alice(), path), historyEntry()));
  });

  it('rejects other users, wrong counts, wrong ids and invalid verdicts', async () => {
    await assertFails(setDoc(doc(bob(), path), historyEntry()));
    await assertFails(setDoc(doc(alice(), path), historyEntry({ count: 2 })));
    await assertFails(setDoc(doc(alice(), path), historyEntry({ barcode: '12345678' })));
    await assertFails(setDoc(doc(alice(), path), historyEntry({ globalVerdict: 'OK' })));
    await assertFails(setDoc(doc(alice(), path), historyEntry({ scannedAt: Timestamp.now() })));
    await assertFails(
      setDoc(doc(alice(), 'users/alice/history/abc'), historyEntry({ barcode: 'abc' })),
    );
  });

  it('accepts a re-scan that increments the counter by exactly one', async () => {
    await seed(path, historyEntry({ scannedAt: Timestamp.now() }));
    const ref = doc(alice(), path);
    await assertSucceeds(
      setDoc(ref, { scannedAt: serverTimestamp(), count: increment(1) }, { merge: true }),
    );
    await assertFails(setDoc(ref, { scannedAt: serverTimestamp(), count: 10 }, { merge: true }));
  });

  it('is private to its owner', async () => {
    await seed(path, historyEntry({ scannedAt: Timestamp.now() }));
    await assertSucceeds(getDoc(doc(alice(), path)));
    await assertFails(getDoc(doc(bob(), path)));
    await assertSucceeds(deleteDoc(doc(alice(), path)));
  });

  it('accepts a re-evaluation that only changes the verdicts (D-27)', async () => {
    await seed(path, historyEntry({ scannedAt: Timestamp.now(), count: 3 }));
    const ref = doc(alice(), path);
    await assertSucceeds(
      updateDoc(ref, {
        globalVerdict: 'NO_RECOMENDADO',
        verdicts: { diabetes: 'APTO', gluten: 'NO_RECOMENDADO' },
        conditionIdsAtScan: ['diabetes', 'gluten'],
      }),
    );
    // Nothing else may change without counting a new scan.
    await assertFails(updateDoc(ref, { globalVerdict: 'APTO', productName: 'Otro' }));
    await assertFails(updateDoc(ref, { globalVerdict: 'APTO', count: 1 }));
    await assertFails(updateDoc(ref, { globalVerdict: 'BUENO' }));
    await assertFails(updateDoc(doc(bob(), path), { globalVerdict: 'APTO' }));
  });
});

describe('users/{uid}/completions/{barcode} (D-27)', () => {
  const path = 'users/alice/completions/8410000000009';
  const completion = (overrides: Record<string, unknown> = {}) => ({
    barcode: '8410000000009',
    nutriments: { sugars100g: 0.3, salt100g: 0.01 },
    allergens: ['en:gluten'],
    traces: [],
    ingredientsText: 'Agua, malta de cebada, lúpulo',
    updatedAt: serverTimestamp(),
    ...overrides,
  });

  it('lets the owner save, read and delete what they copied from the packaging', async () => {
    await assertSucceeds(setDoc(doc(alice(), path), completion()));
    await assertSucceeds(setDoc(doc(alice(), path), completion({ nutriments: {} })));
    await assertSucceeds(getDoc(doc(alice(), path)));
    await assertSucceeds(deleteDoc(doc(alice(), path)));
  });

  it('is private: nobody else can read or write it', async () => {
    await assertFails(setDoc(doc(bob(), path), completion()));
    await seed(path, { ...completion(), updatedAt: Timestamp.now() });
    await assertFails(getDoc(doc(bob(), path)));
    await assertFails(getDoc(doc(anonymous(), path)));
  });

  it('validates every field', async () => {
    const ref = doc(alice(), path);
    await assertFails(setDoc(ref, completion({ nutriments: { sugars100g: 150 } })));
    await assertFails(setDoc(ref, completion({ nutriments: { fat100g: 1 } })));
    await assertFails(setDoc(ref, completion({ nutriments: { salt100g: 'mucha' } })));
    await assertFails(setDoc(ref, completion({ price: 3 })));
    await assertFails(setDoc(ref, completion({ barcode: '3017620422003' })));
    await assertFails(setDoc(ref, completion({ updatedAt: Timestamp.now() })));
    await assertFails(setDoc(ref, completion({ ingredientsText: 'x'.repeat(2001) })));
    await assertFails(
      setDoc(ref, completion({ allergens: Array.from({ length: 21 }, (_, i) => `en:a${i}`) })),
    );
  });
});

describe('products/{barcode}', () => {
  const path = 'products/3017620422003';
  const userPath = 'products/8410000000001';
  const userProduct = (overrides: Record<string, unknown> = {}) =>
    product({
      barcode: '8410000000001',
      source: 'user',
      createdBy: 'alice',
      nutriScore: { source: 'calculated' },
      fetchedAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
      ...overrides,
    });

  it('requires authentication to read', async () => {
    await seed(path, product({ fetchedAt: Timestamp.now(), updatedAt: Timestamp.now() }));
    await assertFails(getDoc(doc(anonymous(), path)));
    await assertSucceeds(getDoc(doc(bob(), path)));
  });

  it('never lets clients create products: only the Cloud Functions (D-25, D-28)', async () => {
    await assertFails(setDoc(doc(alice(), path), product()));
    await assertFails(
      setDoc(
        doc(alice(), userPath),
        product({
          barcode: '8410000000001',
          source: 'user',
          createdBy: 'alice',
          nutriScore: { source: 'calculated' },
        }),
      ),
    );
  });

  it('never lets clients modify an OFF copy, nor take it over as a user product', async () => {
    await seed(path, product({ fetchedAt: Timestamp.now(), updatedAt: Timestamp.now() }));
    await assertFails(setDoc(doc(bob(), path), product({ name: 'Nutella 400 g' })));
    await assertFails(
      updateDoc(doc(bob(), path), { name: 'Sin azúcar', updatedAt: serverTimestamp() }),
    );
    await assertFails(setDoc(doc(bob(), path), product({ source: 'user', createdBy: 'bob' })));
  });

  it('lets the creator of a user product only anonymise it (account deletion)', async () => {
    await seed(userPath, userProduct());
    const anonymise = { createdBy: deleteField(), updatedAt: serverTimestamp() };
    // Nobody edits the data, not even its creator.
    await assertFails(
      updateDoc(doc(alice(), userPath), { name: 'Galletas', updatedAt: serverTimestamp() }),
    );
    await assertFails(
      updateDoc(doc(alice(), userPath), {
        ...anonymise,
        nutriScore: { grade: 'a', source: 'calculated' },
      }),
    );
    await assertFails(
      updateDoc(doc(alice(), userPath), { createdBy: 'bob', updatedAt: serverTimestamp() }),
    );
    await assertFails(updateDoc(doc(alice(), userPath), { createdBy: deleteField() }));
    await assertFails(updateDoc(doc(bob(), userPath), anonymise));
    await assertSucceeds(updateDoc(doc(alice(), userPath), anonymise));
    // Once anonymous, nobody can touch it.
    await assertFails(updateDoc(doc(alice(), userPath), { updatedAt: serverTimestamp() }));
  });

  it('never allows deletes from the client', async () => {
    await seed(path, product({ fetchedAt: Timestamp.now(), updatedAt: Timestamp.now() }));
    await seed(userPath, userProduct());
    await assertFails(deleteDoc(doc(alice(), path)));
    await assertFails(deleteDoc(doc(alice(), userPath)));
  });
});

describe('foodAlerts/{id} (D-33)', () => {
  it('is readable by signed-in users and written only by the server', async () => {
    const path = 'foodAlerts/2026_89';
    await seed(path, { title: 'Advertencia para personas con alergia a la mostaza' });
    await assertSucceeds(getDoc(doc(alice(), path)));
    await assertFails(getDoc(doc(anonymous(), path)));
    await assertFails(setDoc(doc(alice(), 'foodAlerts/2026_999'), { title: 'Alerta falsa' }));
    await assertFails(updateDoc(doc(alice(), path), { title: 'Cambiada' }));
    await assertFails(deleteDoc(doc(alice(), path)));
  });
});

describe('offMisses/{barcode} (D-28)', () => {
  it('is reserved to the Cloud Functions', async () => {
    const missPath = 'offMisses/8419999999998';
    await seed(missPath, { checkedAt: Timestamp.now() });
    await assertFails(getDoc(doc(alice(), missPath)));
    await assertFails(
      setDoc(doc(alice(), 'offMisses/3017620422003'), { checkedAt: serverTimestamp() }),
    );
    await assertFails(deleteDoc(doc(alice(), missPath)));
  });
});

describe('catalog collections', () => {
  it.each(['conditions', 'rules', 'recommendations'])(
    '%s is readable by signed-in users only and never writable',
    async (collection) => {
      await seed(`${collection}/x`, { name: 'x' });
      await assertSucceeds(getDoc(doc(alice(), `${collection}/x`)));
      await assertFails(getDoc(doc(anonymous(), `${collection}/x`)));
      await assertFails(setDoc(doc(alice(), `${collection}/y`), { name: 'y' }));
      await assertFails(deleteDoc(doc(alice(), `${collection}/x`)));
    },
  );
});
