import { deleteApp, getApps, initializeApp as initializeAdminApp } from 'firebase-admin/app';
import { getFirestore as getAdminFirestore } from 'firebase-admin/firestore';

import { normalizeOffProduct } from '@/domain/product';
import { isStaleCache } from '@/domain/product/cachePolicy';
import { loadOffFixture } from '@/domain/product/__fixtures__/loadOffFixture';
import type { HistoryWrite, Product } from '@/types';

import { saveOffCopy } from '../../../functions/src/productsAdmin';
import { seedCatalog } from '../../../scripts/seedCatalog';
import {
  clearFirestoreEmulator,
  createSignedInClient,
  getAdminDb,
  PROJECT_ID,
  seedProduct,
  type TestClient,
} from '../../../tests/helpers/emulators';

import { fetchCatalog } from './catalogRepo';
import {
  deleteAllCompletions,
  deleteCompletion,
  listCompletions,
  saveCompletion,
} from './completionsRepo';
import {
  deleteAllHistory,
  getHistoryEntry,
  listHistory,
  recordScan,
  reevaluateHistoryEntry,
} from './historyRepo';
import { anonymizeUserProducts, getProduct } from './productsRepo';
import { avatarPath, deleteFolder, uploadImage } from './storageRepo';
import {
  createUserProfile,
  deleteUserProfile,
  getUserProfile,
  updateConditions,
  updatePersonalData,
  watchUserProfile,
} from './usersRepo';

let client: TestClient;

function nutella(): Product {
  const result = normalizeOffProduct('3017620422003', loadOffFixture('3017620422003').body);
  if (!result.found) throw new Error('fixture');
  return result.product;
}

beforeAll(async () => {
  await clearFirestoreEmulator();
});

beforeEach(async () => {
  client = await createSignedInClient();
});

afterEach(async () => {
  await client.cleanup();
});

describe('usersRepo', () => {
  it('creates the profile on consent and completes onboarding', async () => {
    const { db, uid, email } = client;
    expect(await getUserProfile(db, uid)).toBeNull();

    await createUserProfile(db, uid, { email, privacyVersion: '2026-12-draft', nombre: 'Ana' });
    const created = await getUserProfile(db, uid);
    expect(created).toMatchObject({
      email,
      nombre: 'Ana',
      conditionIds: [],
      profileCompleted: false,
    });
    expect(created?.privacyAcceptedAt).toBeInstanceOf(Date);

    await updatePersonalData(db, uid, {
      nombre: 'Ana',
      apellidos: 'García López',
      fechaNacimiento: new Date('1955-03-10T00:00:00Z'),
      genero: 'femenino',
    });
    await updateConditions(db, uid, ['diabetes', 'gluten', 'diabetes'], {
      completeOnboarding: true,
    });

    const profile = await getUserProfile(db, uid);
    expect(profile).toMatchObject({
      apellidos: 'García López',
      genero: 'femenino',
      conditionIds: ['diabetes', 'gluten'],
      profileCompleted: true,
    });
    expect(profile?.fechaNacimiento?.toISOString()).toBe('1955-03-10T00:00:00.000Z');

    await deleteUserProfile(db, uid);
    expect(await getUserProfile(db, uid)).toBeNull();
  });

  it('streams profile changes (null first, then the created profile)', async () => {
    const { db, uid, email } = client;
    const seen: (string | null)[] = [];
    await new Promise<void>((resolve, reject) => {
      const stop = watchUserProfile(
        db,
        uid,
        (profile) => {
          seen.push(profile ? (profile.nombre ?? '') : null);
          if (profile === null && seen.length === 1) {
            void createUserProfile(db, uid, { email, privacyVersion: 'v1', nombre: 'Luis' });
          }
          if (profile?.nombre === 'Luis') {
            stop();
            resolve();
          }
        },
        reject,
      );
    });
    expect(seen[0]).toBeNull();
    expect(seen.at(-1)).toBe('Luis');
  });
});

describe('historyRepo', () => {
  const entry = (overrides: Partial<HistoryWrite> = {}): HistoryWrite => ({
    barcode: '3017620422003',
    productName: 'Nutella',
    brand: 'Ferrero',
    nutriScoreGrade: 'e',
    nutriScoreSource: 'off',
    globalVerdict: 'NO_RECOMENDADO',
    verdicts: { diabetes: 'NO_RECOMENDADO', general: 'PRECAUCION' },
    conditionIdsAtScan: ['diabetes'],
    ...overrides,
  });

  it('records scans, increments the counter and replaces verdicts', async () => {
    const { db, uid } = client;
    await recordScan(db, uid, entry());
    await recordScan(
      db,
      uid,
      entry({
        verdicts: { general: 'PRECAUCION' },
        conditionIdsAtScan: [],
        globalVerdict: 'PRECAUCION',
      }),
    );
    const stored = await getHistoryEntry(db, uid, '3017620422003');
    expect(stored).toMatchObject({
      count: 2,
      globalVerdict: 'PRECAUCION',
      verdicts: { general: 'PRECAUCION' },
    });
    expect(stored?.scannedAt).toBeInstanceOf(Date);
  });

  it('keeps null Nutri-Score fields and lists most recent first', async () => {
    const { db, uid } = client;
    await recordScan(
      db,
      uid,
      entry({ barcode: '12345670', nutriScoreGrade: null, nutriScoreSource: null }),
    );
    await new Promise((r) => setTimeout(r, 20));
    await recordScan(db, uid, entry());
    const list = await listHistory(db, uid);
    expect(list.map((e) => e.barcode)).toEqual(['3017620422003', '12345670']);
    expect(list[1]).toMatchObject({ nutriScoreGrade: null, nutriScoreSource: null });

    const future = new Date(Date.now() + 60_000);
    expect(await listHistory(db, uid, { since: future })).toEqual([]);
    expect(await listHistory(db, uid, { max: 1 })).toHaveLength(1);

    expect(await deleteAllHistory(db, uid)).toBe(2);
    expect(await listHistory(db, uid)).toEqual([]);
  });

  it('re-evaluates an entry without counting a new scan (D-27)', async () => {
    const { db, uid } = client;
    expect(await reevaluateHistoryEntry(db, uid, '3017620422003', entry())).toBe(false);
    await recordScan(db, uid, entry());
    const before = await getHistoryEntry(db, uid, '3017620422003');
    expect(
      await reevaluateHistoryEntry(db, uid, '3017620422003', {
        globalVerdict: 'APTO',
        verdicts: { diabetes: 'APTO' },
        conditionIdsAtScan: ['diabetes'],
      }),
    ).toBe(true);
    const after = await getHistoryEntry(db, uid, '3017620422003');
    expect(after).toMatchObject({
      globalVerdict: 'APTO',
      verdicts: { diabetes: 'APTO' },
      count: 1,
    });
    expect(after?.scannedAt).toEqual(before?.scannedAt);
  });
});

describe('completionsRepo (D-27)', () => {
  it('saves, lists, replaces and deletes what the user copied from the packaging', async () => {
    const { db, uid } = client;
    expect(await listCompletions(db, uid)).toEqual([]);
    await saveCompletion(db, uid, {
      barcode: '8410000000009',
      nutriments: { sugars100g: 0.3 },
      allergens: ['en:gluten'],
      traces: [],
    });
    await saveCompletion(db, uid, { barcode: '3017620422003', nutriments: { salt100g: 0.1 } });
    const list = await listCompletions(db, uid);
    expect(list).toHaveLength(2);
    expect(list.find((c) => c.barcode === '8410000000009')).toMatchObject({
      nutriments: { sugars100g: 0.3 },
      allergens: ['en:gluten'],
      traces: [],
    });
    expect(list[0]?.updatedAt).toBeInstanceOf(Date);

    await saveCompletion(db, uid, { barcode: '3017620422003', nutriments: { salt100g: 0.2 } });
    expect(
      (await listCompletions(db, uid)).find((c) => c.barcode === '3017620422003'),
    ).toMatchObject({ nutriments: { salt100g: 0.2 } });

    await deleteCompletion(db, uid, '8410000000009');
    expect(await listCompletions(db, uid)).toHaveLength(1);
    expect(await deleteAllCompletions(db, uid)).toBe(1);
    expect(await listCompletions(db, uid)).toEqual([]);
  });
});

describe('productsRepo', () => {
  it('reads back unchanged an OFF copy written by the server', async () => {
    const { db } = client;
    const product = nutella();
    await saveOffCopy(getAdminDb(), product);
    const stored = await getProduct(db, product.barcode);
    expect(stored).toMatchObject(product);
    expect(stored?.fetchedAt).toBeInstanceOf(Date);
    expect(isStaleCache(stored!)).toBe(false);
    expect(isStaleCache(stored!, new Date(Date.now() + 31 * 24 * 3600 * 1000))).toBe(true);
    expect(await getProduct(db, '00000000')).toBeNull();
  });

  it('reads user products and anonymises them on account deletion', async () => {
    const { db, uid } = client;
    const product: Product = { ...nutella(), barcode: '8410000000001', source: 'user' };
    // Registered by the registerProduct function (tests/functions).
    await seedProduct(product, { createdBy: uid });
    const stored = await getProduct(db, '8410000000001');
    expect(stored).toMatchObject({ source: 'user', createdBy: uid });
    // Checked against OFF again only after 30 days (D-31).
    const inDays = (days: number) => new Date(Date.now() + days * 24 * 3600 * 1000);
    expect(isStaleCache(stored!, inDays(29))).toBe(false);
    expect(isStaleCache(stored!, inDays(31))).toBe(true);

    expect(await anonymizeUserProducts(db, uid)).toBe(1);
    expect((await getProduct(db, '8410000000001'))?.createdBy).toBeUndefined();
  });
});

describe('catalogRepo + seed', () => {
  it('loads the seed into the emulator and reads the active catalog', async () => {
    const seedApp = `admin-${Date.now()}`;
    const admin = initializeAdminApp({ projectId: PROJECT_ID }, seedApp);
    try {
      const report = await seedCatalog(getAdminFirestore(admin), { prune: true });
      expect(report.conditions.written).toBe(13);
      expect(report.rules.written).toBe(32);
    } finally {
      await deleteApp(admin);
    }
    const catalog = await fetchCatalog(client.db);
    expect(catalog.conditions).toHaveLength(13);
    expect(catalog.conditions[0]?.name).toBe('Ansiedad crónica');
    expect(catalog.rules).toHaveLength(32);
    expect(catalog.rules.find((r) => r.id === 'gluten-alergeno')?.unless).toBeDefined();
    expect(catalog.recommendations.length).toBeGreaterThanOrEqual(26);
    // The seeding app was deleted (the shared test Admin app may remain).
    expect(getApps().map((a) => a.name)).not.toContain(seedApp);
  });
});

describe('storageRepo', () => {
  it('uploads an avatar and deletes the folder', async () => {
    const { storage, uid } = client;
    const url = await uploadImage(storage, avatarPath(uid), new Uint8Array([0xff, 0xd8, 0xff]));
    expect(url).toContain(encodeURIComponent(`avatars/${uid}/avatar.jpg`));
    expect(await deleteFolder(storage, `avatars/${uid}`)).toBe(1);
  });
});
