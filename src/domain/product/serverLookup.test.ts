import { makeProduct } from '../__testUtils__/makeProduct';
import type { StoredProduct } from '@/types';

import { isStaleCache } from './cachePolicy';
import { lookupOnServer, toPublicProduct, type ServerLookupDeps } from './serverLookup';

const NOW = new Date('2026-12-15T10:00:00Z');
const daysAgo = (days: number) => new Date(NOW.getTime() - days * 86_400_000);

const stored = (over: Partial<StoredProduct> = {}): StoredProduct => ({
  ...makeProduct({ barcode: '3017620422003', name: 'Copia' }),
  source: 'off',
  fetchedAt: daysAgo(1),
  updatedAt: daysAgo(1),
  ...over,
});
const fresh = makeProduct({ barcode: '3017620422003', name: 'De OFF' });

function deps(over: Partial<ServerLookupDeps> = {}) {
  return {
    getCached: jest.fn().mockResolvedValue(null),
    saveOff: jest.fn().mockResolvedValue(undefined),
    fetchOff: jest.fn().mockResolvedValue({ status: 'found', product: fresh }),
    saveMiss: jest.fn().mockResolvedValue(undefined),
    markChecked: jest.fn().mockResolvedValue(undefined),
    now: () => NOW,
    ...over,
  };
}

describe('isStaleCache', () => {
  it('refreshes OFF copies and checks user products against OFF after 30 days', () => {
    expect(isStaleCache(stored({ fetchedAt: daysAgo(29) }), NOW)).toBe(false);
    expect(isStaleCache(stored({ fetchedAt: daysAgo(31) }), NOW)).toBe(true);
    expect(isStaleCache(stored({ source: 'user', fetchedAt: daysAgo(29) }), NOW)).toBe(false);
    expect(isStaleCache(stored({ source: 'user', fetchedAt: daysAgo(31) }), NOW)).toBe(true);
  });
});

describe('toPublicProduct', () => {
  it('drops cache dates and the creator id', () => {
    const product = toPublicProduct(stored({ source: 'user', createdBy: 'uid-1' }));
    expect(product).not.toHaveProperty('fetchedAt');
    expect(product).not.toHaveProperty('updatedAt');
    expect(product).not.toHaveProperty('createdBy');
    expect(product.name).toBe('Copia');
  });
});

describe('lookupOnServer', () => {
  it('serves a fresh copy without asking Open Food Facts', async () => {
    const d = deps({ getCached: jest.fn().mockResolvedValue(stored()) });
    await expect(lookupOnServer('3017620422003', d)).resolves.toMatchObject({
      status: 'found',
      source: 'cache',
      product: { name: 'Copia' },
    });
    expect(d.fetchOff).not.toHaveBeenCalled();
  });

  it('serves user products checked less than 30 days ago without asking OFF', async () => {
    const user = stored({ source: 'user', createdBy: 'uid-1', fetchedAt: daysAgo(10) });
    const d = deps({ getCached: jest.fn().mockResolvedValue(user) });
    const result = await lookupOnServer('3017620422003', d);
    expect(result).toMatchObject({ status: 'found', source: 'user' });
    expect(d.fetchOff).not.toHaveBeenCalled();
    expect(d.saveOff).not.toHaveBeenCalled();
  });

  it('asks Open Food Facts when there is no copy and caches the answer', async () => {
    const d = deps();
    await expect(lookupOnServer('3017620422003', d)).resolves.toEqual({
      status: 'found',
      source: 'off',
      product: fresh,
    });
    expect(d.saveOff).toHaveBeenCalledWith(fresh);
  });

  it('refreshes a stale copy', async () => {
    const d = deps({ getCached: jest.fn().mockResolvedValue(stored({ fetchedAt: daysAgo(40) })) });
    await expect(lookupOnServer('3017620422003', d)).resolves.toMatchObject({ source: 'off' });
    expect(d.saveOff).toHaveBeenCalledTimes(1);
  });

  it('keeps a stale copy when Open Food Facts fails or forgot the product', async () => {
    const old = stored({ fetchedAt: daysAgo(40) });
    const failing = deps({
      getCached: jest.fn().mockResolvedValue(old),
      fetchOff: jest.fn().mockRejectedValue(new Error('down')),
    });
    await expect(lookupOnServer('3017620422003', failing)).resolves.toMatchObject({
      source: 'cache',
    });
    const gone = deps({
      getCached: jest.fn().mockResolvedValue(old),
      fetchOff: jest.fn().mockResolvedValue({ status: 'not_found' }),
    });
    await expect(lookupOnServer('3017620422003', gone)).resolves.toMatchObject({
      source: 'cache',
    });
    expect(gone.saveOff).not.toHaveBeenCalled();
    expect(gone.saveMiss).not.toHaveBeenCalled();
  });

  it('reports unknown products and passes errors on when nothing is cached', async () => {
    const unknown = deps({ fetchOff: jest.fn().mockResolvedValue({ status: 'not_found' }) });
    await expect(lookupOnServer('8419999999998', unknown)).resolves.toEqual({
      status: 'not_found',
    });
    expect(unknown.saveOff).not.toHaveBeenCalled();
    const failing = deps({ fetchOff: jest.fn().mockRejectedValue(new Error('down')) });
    await expect(lookupOnServer('8419999999998', failing)).rejects.toThrow('down');
    expect(failing.saveMiss).not.toHaveBeenCalled();
  });

  describe('products registered by users, checked again after 30 days (D-31)', () => {
    const old = () => stored({ source: 'user', createdBy: 'uid-1', fetchedAt: daysAgo(31) });

    it('gives way to the OFF product once OFF knows it with nutrition data', async () => {
      const d = deps({ getCached: jest.fn().mockResolvedValue(old()) });
      await expect(lookupOnServer('3017620422003', d)).resolves.toEqual({
        status: 'found',
        source: 'off',
        product: fresh,
      });
      expect(d.saveOff).toHaveBeenCalledWith(fresh);
      expect(d.markChecked).not.toHaveBeenCalled();
    });

    it('stays when OFF still does not know it, and is not asked again for 30 days', async () => {
      const d = deps({
        getCached: jest.fn().mockResolvedValue(old()),
        fetchOff: jest.fn().mockResolvedValue({ status: 'not_found' }),
      });
      await expect(lookupOnServer('3017620422003', d)).resolves.toMatchObject({
        source: 'user',
        product: { name: 'Copia' },
      });
      expect(d.markChecked).toHaveBeenCalledWith('3017620422003');
      expect(d.saveOff).not.toHaveBeenCalled();
      expect(d.saveMiss).not.toHaveBeenCalled();
    });

    it('stays when OFF knows it without nutrition data: the user would get less', async () => {
      const nameOnly = makeProduct({
        barcode: '3017620422003',
        name: 'Solo nombre',
        nutriments: {},
      });
      const d = deps({
        getCached: jest.fn().mockResolvedValue(old()),
        fetchOff: jest.fn().mockResolvedValue({ status: 'found', product: nameOnly }),
      });
      await expect(lookupOnServer('3017620422003', d)).resolves.toMatchObject({ source: 'user' });
      expect(d.saveOff).not.toHaveBeenCalled();
      expect(d.markChecked).toHaveBeenCalledWith('3017620422003');
    });

    it('stays untouched when OFF fails, or when the check cannot be noted', async () => {
      const failing = deps({
        getCached: jest.fn().mockResolvedValue(old()),
        fetchOff: jest.fn().mockRejectedValue(new Error('down')),
      });
      await expect(lookupOnServer('3017620422003', failing)).resolves.toMatchObject({
        source: 'user',
      });
      expect(failing.markChecked).not.toHaveBeenCalled();

      const unnoted = deps({
        getCached: jest.fn().mockResolvedValue(old()),
        fetchOff: jest.fn().mockResolvedValue({ status: 'not_found' }),
        markChecked: jest.fn().mockRejectedValue(new Error('firestore down')),
      });
      await expect(lookupOnServer('3017620422003', unnoted)).resolves.toMatchObject({
        source: 'user',
      });
    });
  });

  it('notes unknown barcodes for their registration, without failing if it cannot', async () => {
    const unknown = deps({ fetchOff: jest.fn().mockResolvedValue({ status: 'not_found' }) });
    await lookupOnServer('8419999999998', unknown);
    expect(unknown.saveMiss).toHaveBeenCalledWith('8419999999998');

    const broken = deps({
      fetchOff: jest.fn().mockResolvedValue({ status: 'not_found' }),
      saveMiss: jest.fn().mockRejectedValue(new Error('firestore down')),
    });
    await expect(lookupOnServer('8419999999998', broken)).resolves.toEqual({
      status: 'not_found',
    });
  });
});
