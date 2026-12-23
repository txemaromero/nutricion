import { Timestamp } from 'firebase-admin/firestore';

import { getHistoryEntry, recordScan } from '@/data/firebase/historyRepo';
import { getProduct } from '@/data/firebase/productsRepo';
import type { OffLookup } from '@/data/off/offClient';
import { normalizeOffProduct } from '@/domain/product';
import { loadOffFixture } from '@/domain/product/__fixtures__/loadOffFixture';
import { lookupOnServer } from '@/domain/product/serverLookup';
import { SEED_RULES } from '@/domain/suitability/seed';
import { makeProduct } from '@/domain/__testUtils__/makeProduct';
import { evaluateScan, lookupProduct, type LookupDeps } from '@/services/scanService';

import {
  getCachedProduct,
  getOffMissDate,
  markUserProductChecked,
  saveOffCopy,
  saveOffMiss,
} from '../../functions/src/productsAdmin';
import {
  clearFirestoreEmulator,
  createSignedInClient,
  getAdminDb,
  type TestClient,
} from '../helpers/emulators';

/** Open Food Facts simulated with real recorded responses (no network). */
function fakeOff(): jest.Mock<Promise<OffLookup>, [string]> {
  return jest.fn(async (barcode: string): Promise<OffLookup> => {
    try {
      const result = normalizeOffProduct(barcode, loadOffFixture(barcode).body);
      return result.found ? { status: 'found', product: result.product } : { status: 'not_found' };
    } catch {
      return { status: 'not_found' };
    }
  });
}

let client: TestClient;
let lookupOff: ReturnType<typeof fakeOff>;
let deps: LookupDeps;
beforeAll(async () => {
  await clearFirestoreEmulator();
});

beforeEach(async () => {
  client = await createSignedInClient();
  lookupOff = fakeOff();
  // The app reads the cache itself; on a miss it calls the function, here
  // run in-process with the Admin SDK (the callable itself is covered by
  // tests/functions/lookupProduct.int.test.ts).
  const admin = getAdminDb();
  deps = {
    getCached: (b) => getProduct(client.db, b),
    lookupRemote: (b) =>
      lookupOnServer(b, {
        getCached: (code) => getCachedProduct(admin, code),
        saveOff: (p) => saveOffCopy(admin, p),
        fetchOff: lookupOff,
        saveMiss: (code) => saveOffMiss(admin, code),
        markChecked: (code) => markUserProductChecked(admin, code),
      }),
  };
});

afterEach(async () => {
  await client.cleanup();
});

describe('scan flow: shared cache → function (Open Food Facts) → not found', () => {
  it('fetches from OFF the first time, caches it, then serves it from the cache', async () => {
    const first = await lookupProduct('3017620422003', deps);
    expect(first?.source).toBe('off');
    expect(lookupOff).toHaveBeenCalledTimes(1);

    // The app can read the copy the server wrote (and validates it).
    expect(await getProduct(client.db, '3017620422003')).toMatchObject({
      name: 'Nutella',
      source: 'off',
    });

    const second = await lookupProduct('3017620422003', deps);
    expect(second?.source).toBe('cache');
    expect(lookupOff).toHaveBeenCalledTimes(1);
  });

  it('returns null for unknown and empty products and caches nothing', async () => {
    expect(await lookupProduct('8419999999998', deps)).toBeNull();
    expect(await lookupProduct('5999999999992', deps)).toBeNull();
    expect(await getProduct(client.db, '8419999999998')).toBeNull();
    // Noted for the registration that usually follows (D-28).
    const noted = await getOffMissDate(getAdminDb(), '8419999999998');
    expect(Math.abs(Date.now() - noted!.getTime())).toBeLessThan(60_000);
  });

  it('writes the history entry and increments it on re-scan', async () => {
    const found = await lookupProduct('90162602', deps);
    const scan = evaluateScan(found!, ['ansiedad-cronica'], SEED_RULES);
    expect(scan.evaluation.globalVerdict).toBe('PRECAUCION');

    await recordScan(client.db, client.uid, scan.history);
    await recordScan(client.db, client.uid, scan.history);
    expect(await getHistoryEntry(client.db, client.uid, '90162602')).toMatchObject({
      productName: 'Red Bull Energy Drink',
      globalVerdict: 'PRECAUCION',
      verdicts: { 'ansiedad-cronica': 'PRECAUCION', general: 'PRECAUCION' },
      count: 2,
    });
  });
});

/** Waits for a background refresh (fire-and-forget in the app) to land. */
async function eventually(check: () => Promise<boolean>): Promise<void> {
  for (let i = 0; i < 50; i += 1) {
    if (await check()) return;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error('The background refresh never finished');
}

describe('products registered by users, checked against OFF every 30 days (D-31)', () => {
  const fortyDaysAgo = () => Timestamp.fromDate(new Date(Date.now() - 40 * 86_400_000));

  async function seedUserProduct(barcode: string) {
    await getAdminDb()
      .collection('products')
      .doc(barcode)
      .set({
        ...makeProduct({ barcode, name: 'Registrado por un usuario' }),
        source: 'user',
        createdBy: 'someone',
        fetchedAt: fortyDaysAgo(),
        updatedAt: fortyDaysAgo(),
      });
  }

  it('gives way to the OFF copy once OFF knows the product', async () => {
    await seedUserProduct('3017620422003');
    // Shown at once; the function asks OFF in the background.
    expect(await lookupProduct('3017620422003', deps)).toMatchObject({
      source: 'user',
      product: { name: 'Registrado por un usuario' },
    });
    await eventually(async () => (await getProduct(client.db, '3017620422003'))?.source === 'off');

    const stored = await getProduct(client.db, '3017620422003');
    expect(stored).toMatchObject({ name: 'Nutella', source: 'off' });
    expect(stored).not.toHaveProperty('createdBy');
    expect(await lookupProduct('3017620422003', deps)).toMatchObject({
      source: 'cache',
      product: { name: 'Nutella' },
    });
  });

  it('stays, and is not asked again for 30 days, while OFF does not know it', async () => {
    await seedUserProduct('8419999999998');
    await lookupProduct('8419999999998', deps);
    await eventually(async () => {
      const stored = await getProduct(client.db, '8419999999998');
      return stored !== null && Date.now() - stored.fetchedAt.getTime() < 60_000;
    });
    expect(await getProduct(client.db, '8419999999998')).toMatchObject({
      name: 'Registrado por un usuario',
      source: 'user',
      createdBy: 'someone',
    });
    expect(lookupOff).toHaveBeenCalledTimes(1);

    // Checked just now: the next scan does not ask again.
    await lookupProduct('8419999999998', deps);
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(lookupOff).toHaveBeenCalledTimes(1);
  });
});
