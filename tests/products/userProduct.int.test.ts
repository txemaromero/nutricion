import { getBytes, ref } from 'firebase/storage';

import { getProduct } from '@/data/firebase/productsRepo';
import { callRegisterProduct } from '@/data/firebase/registerFunction';
import { productPhotoPath, uploadImage } from '@/data/firebase/storageRepo';
import { normalizeOffProduct } from '@/domain/product';
import { loadOffFixture } from '@/domain/product/__fixtures__/loadOffFixture';
import { registerOnServer } from '@/domain/product/serverRegistration';
import { SEED_RULES } from '@/domain/suitability/seed';
import { evaluateScan, lookupProduct } from '@/services/scanService';

import {
  createUserProduct,
  getCachedProduct,
  getOffMissDate,
  saveOffCopy,
  saveOffMiss,
} from '../../functions/src/productsAdmin';
import {
  clearFirestoreEmulator,
  createSignedInClient,
  getAdminDb,
  type TestClient,
} from '../helpers/emulators';

let client: TestClient;

beforeAll(async () => {
  await clearFirestoreEmulator();
});

beforeEach(async () => {
  client = await createSignedInClient();
});

afterEach(async () => {
  await client.cleanup();
});

describe('register a product that Open Food Facts does not know (RF-5, D-28)', () => {
  it('uploads the photo, registers the product and serves it from the cache on re-scan', async () => {
    const barcode = '8419999999998';
    // The scan that found nothing left this note (lookupProduct).
    await saveOffMiss(getAdminDb(), barcode);
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
    const imageUrl = await uploadImage(client.storage, productPhotoPath(barcode), jpeg);

    const response = await callRegisterProduct(client.functions, {
      barcode,
      name: 'Galletas caseras',
      imageUrl,
      ingredientsText: 'Harina de trigo, azúcar, mantequilla',
      allergens: ['en:gluten', 'en:milk'],
      traces: [],
      labels: [],
      category: 'general',
      nutriments: {
        energyKcal100g: 480,
        fat100g: 20,
        saturatedFat100g: 8,
        sugars100g: 25,
        salt100g: 0.8,
        proteins100g: 6,
      },
    });
    expect(response.status).toBe('created');
    expect(response.product.nutriScore).toEqual({ grade: 'e', score: 22, source: 'calculated' });

    const lookupRemote = jest.fn();
    const found = await lookupProduct(barcode, {
      getCached: (b) => getProduct(client.db, b),
      lookupRemote,
    });
    expect(found?.source).toBe('user');
    expect(found?.product).toMatchObject({ name: 'Galletas caseras', createdBy: client.uid });
    expect(lookupRemote).not.toHaveBeenCalled();

    const scan = evaluateScan(found!, ['diabetes', 'gluten'], SEED_RULES);
    expect(scan.evaluation.results.map((r) => [r.conditionId, r.verdict])).toEqual([
      ['diabetes', 'NO_RECOMENDADO'],
      ['gluten', 'NO_RECOMENDADO'],
      ['general', 'APTO'],
    ]);

    // The photo is the product's now: nobody can replace it.
    const stored = await getBytes(ref(client.storage, productPhotoPath(barcode)));
    expect(new Uint8Array(stored)).toEqual(jpeg);
    await expect(
      uploadImage(client.storage, productPhotoPath(barcode), new Uint8Array([0xff, 0xd8, 9])),
    ).rejects.toMatchObject({ code: 'storage/unauthorized' });
  });

  it('caches and returns the Open Food Facts product instead of registering a barcode it knows', async () => {
    // registerOnServer in-process with the function's Admin helpers and
    // Open Food Facts simulated with a recorded response (no network).
    const admin = getAdminDb();
    const barcode = '3017620422003';
    const off = normalizeOffProduct(barcode, loadOffFixture(barcode).body);
    if (!off.found) throw new Error('fixture');
    const fetchOff = jest.fn().mockResolvedValue({ status: 'found', product: off.product });

    const response = await registerOnServer(
      {
        barcode,
        name: 'Crema de cacao sin azúcar',
        allergens: [],
        traces: [],
        labels: [],
        category: 'general',
        nutriments: { sugars100g: 0 },
      },
      {
        getCached: (b) => getCachedProduct(admin, b),
        getMissDate: (b) => getOffMissDate(admin, b),
        fetchOff,
        saveOff: (p) => saveOffCopy(admin, p),
        createUserProduct: (p) => createUserProduct(admin, p, client.uid),
      },
    );

    expect(fetchOff).toHaveBeenCalledWith(barcode);
    expect(response).toMatchObject({
      status: 'exists',
      source: 'off',
      product: { name: 'Nutella' },
    });
    const stored = await getProduct(client.db, barcode);
    expect(stored).toMatchObject({ name: 'Nutella', source: 'off' });
    expect(stored).not.toHaveProperty('createdBy');
  });
});
