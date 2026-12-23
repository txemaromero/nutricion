import { signOut } from 'firebase/auth';
import { getProduct } from '@/data/firebase/productsRepo';
import { callRegisterProduct } from '@/data/firebase/registerFunction';
import { productPhotoPath, uploadImage } from '@/data/firebase/storageRepo';
import { normalizeOffProduct } from '@/domain/product';
import { loadOffFixture } from '@/domain/product/__fixtures__/loadOffFixture';
import type { UserProductInput } from '@/domain/product/userProduct';
import { makeProduct } from '@/domain/__testUtils__/makeProduct';
import type { Product } from '@/types';

import { createUserProduct, getOffMissDate, saveOffMiss } from '../../functions/src/productsAdmin';
import {
  clearFirestoreEmulator,
  createSignedInClient,
  getAdminDb,
  seedProduct,
  type TestClient,
} from '../helpers/emulators';

/**
 * The `registerProduct` callable as the app calls it, through the Functions
 * emulator (built from functions/src by `npm run test:integration`), D-28.
 * These tests never call Open Food Facts: either the barcode is in the cache
 * or its "not found" note is fresh, as right after a scan that found nothing.
 * The Open Food Facts branch is covered in tests/products/userProduct.int.test.ts.
 */
const UNKNOWN = '8419999999998';

const input = (overrides: Partial<UserProductInput> = {}): UserProductInput => ({
  barcode: UNKNOWN,
  name: 'Galletas caseras',
  brand: '',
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
  ...overrides,
});

function fixture(barcode: string): Product {
  const result = normalizeOffProduct(barcode, loadOffFixture(barcode).body);
  if (!result.found) throw new Error(`fixture ${barcode}`);
  return result.product;
}

let client: TestClient;

beforeEach(async () => {
  await clearFirestoreEmulator();
  client = await createSignedInClient();
});

afterEach(async () => {
  await client.cleanup();
});

describe('registerProduct callable (Functions emulator)', () => {
  it('registers a barcode Open Food Facts said it does not know, built on the server', async () => {
    await saveOffMiss(getAdminDb(), UNKNOWN);
    const response = await callRegisterProduct(client.functions, input());

    expect(response).toMatchObject({
      status: 'created',
      product: {
        barcode: UNKNOWN,
        name: 'Galletas caseras',
        source: 'user',
        // Computed by the function from the typed nutrients.
        nutriScore: { grade: 'e', score: 22, source: 'calculated' },
        // Energy in kJ completed from kcal; empty brand left out.
        nutriments: { energyKj100g: 2008 },
      },
    });
    expect(response.product).not.toHaveProperty('brand');
    expect(await getProduct(client.db, UNKNOWN)).toMatchObject({
      name: 'Galletas caseras',
      source: 'user',
      createdBy: client.uid,
    });
    // The note is no longer needed.
    expect(await getOffMissDate(getAdminDb(), UNKNOWN)).toBeNull();
  });

  it('accepts the photo uploaded to the product folder', async () => {
    await saveOffMiss(getAdminDb(), UNKNOWN);
    const imageUrl = await uploadImage(
      client.storage,
      productPhotoPath(UNKNOWN),
      new Uint8Array([0xff, 0xd8, 0xff, 0xe0]),
    );
    const response = await callRegisterProduct(client.functions, input({ imageUrl }));
    expect(response).toMatchObject({ status: 'created', product: { imageUrl } });
  });

  it('returns the cached Open Food Facts copy instead of replacing it', async () => {
    await seedProduct(fixture('3017620422003'), { source: 'off' });
    const response = await callRegisterProduct(
      client.functions,
      input({ barcode: '3017620422003', name: 'Crema sin azúcar' }),
    );
    expect(response).toMatchObject({
      status: 'exists',
      source: 'cache',
      product: { name: 'Nutella', source: 'off' },
    });
    const stored = await getProduct(client.db, '3017620422003');
    expect(stored).toMatchObject({ name: 'Nutella', source: 'off' });
    expect(stored).not.toHaveProperty('createdBy');
  });

  it('keeps the first registration of a barcode', async () => {
    const first: Product = {
      ...makeProduct({ barcode: UNKNOWN, name: 'Primero' }),
      source: 'user',
    };
    await seedProduct(first, { createdBy: 'someone-else' });
    const response = await callRegisterProduct(client.functions, input({ name: 'Segundo' }));
    expect(response).toMatchObject({
      status: 'exists',
      source: 'user',
      product: { name: 'Primero' },
    });
    expect(response.product).not.toHaveProperty('createdBy');
    expect(await getProduct(client.db, UNKNOWN)).toMatchObject({
      name: 'Primero',
      createdBy: 'someone-else',
    });
  });

  it.each([
    ['a wrong check digit', { barcode: '8419999999997' }],
    ['an empty name', { name: '   ' }],
    ['sugars above the carbohydrates', { nutriments: { carbohydrates100g: 5, sugars100g: 9 } }],
    ['a label the form does not offer', { labels: ['en:organic'] }],
    ['a photo from elsewhere', { imageUrl: 'https://example.com/front.jpg' }],
    [
      "another product's photo",
      {
        imageUrl: `http://127.0.0.1:9199/v0/b/demo-nutricion.appspot.com/o/${encodeURIComponent(
          productPhotoPath('3017620422003'),
        )}?alt=media`,
      },
    ],
  ] as [string, Partial<UserProductInput>][])('rejects %s', async (_, overrides) => {
    await saveOffMiss(getAdminDb(), UNKNOWN);
    await expect(
      callRegisterProduct(client.functions, input(overrides as Partial<UserProductInput>)),
    ).rejects.toMatchObject({ code: 'functions/invalid-argument' });
    expect(await getProduct(client.db, UNKNOWN)).toBeNull();
  });

  it('rejects a finished product: the Nutri-Score is always computed on the server', async () => {
    await saveOffMiss(getAdminDb(), UNKNOWN);
    const forged = { ...input(), nutriScore: { grade: 'a', score: -5, source: 'off' } };
    await expect(
      callRegisterProduct(client.functions, forged as UserProductInput),
    ).rejects.toMatchObject({ code: 'functions/invalid-argument' });
  });

  it('requires a signed-in user', async () => {
    await signOut(client.auth);
    await expect(callRegisterProduct(client.functions, input())).rejects.toMatchObject({
      code: 'functions/unauthenticated',
    });
  });
});

describe('createUserProduct (Admin SDK)', () => {
  it('creates a barcode only once, atomically', async () => {
    const product: Product = { ...makeProduct({ barcode: UNKNOWN }), source: 'user' };
    await expect(createUserProduct(getAdminDb(), product, 'uid-1')).resolves.toBe(true);
    await expect(
      createUserProduct(getAdminDb(), { ...product, name: 'Otro' }, 'uid-2'),
    ).resolves.toBe(false);
    expect(await getProduct(client.db, UNKNOWN)).toMatchObject({
      name: 'Producto de prueba',
      createdBy: 'uid-1',
    });
  });
});
