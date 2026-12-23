import { signOut } from 'firebase/auth';

import { callLookupProduct } from '@/data/firebase/lookupFunction';
import { normalizeOffProduct } from '@/domain/product';
import { loadOffFixture } from '@/domain/product/__fixtures__/loadOffFixture';
import type { Product } from '@/types';

import {
  clearFirestoreEmulator,
  createSignedInClient,
  seedProduct,
  type TestClient,
} from '../helpers/emulators';

/**
 * The `lookupProduct` callable as the app calls it, through the Functions
 * emulator (built from functions/src by `npm run test:integration`). Every
 * case is answered from the cache: these tests never call Open Food Facts.
 */
function fixture(barcode: string): Product {
  const result = normalizeOffProduct(barcode, loadOffFixture(barcode).body);
  if (!result.found) throw new Error(`fixture ${barcode}`);
  return result.product;
}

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

describe('lookupProduct callable (Functions emulator)', () => {
  it('serves a fresh Open Food Facts copy from the shared cache', async () => {
    await seedProduct(fixture('3017620422003'), { source: 'off' });
    const response = await callLookupProduct(client.functions, '3017620422003');
    expect(response).toMatchObject({
      status: 'found',
      source: 'cache',
      product: { name: 'Nutella', source: 'off' },
    });
  });

  it('serves products registered by users without their creator id', async () => {
    const product: Product = { ...fixture('90162602'), barcode: '8410000000009', source: 'user' };
    await seedProduct(product, { createdBy: 'someone-else' });
    const response = await callLookupProduct(client.functions, '8410000000009');
    expect(response).toMatchObject({ status: 'found', source: 'user' });
    expect(response.status === 'found' && response.product).not.toHaveProperty('createdBy');
  });

  it('rejects invalid barcodes', async () => {
    await expect(callLookupProduct(client.functions, '3017620422004')).rejects.toMatchObject({
      code: 'functions/invalid-argument',
    });
  });

  it('requires a signed-in user', async () => {
    await signOut(client.auth);
    await expect(callLookupProduct(client.functions, '3017620422003')).rejects.toMatchObject({
      code: 'functions/unauthenticated',
    });
  });
});
