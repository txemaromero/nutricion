import { makeProduct } from '../__testUtils__/makeProduct';
import type { StoredProduct } from '@/types';

import { isRecentOffMiss, OFF_MISS_TRUST_HOURS } from './cachePolicy';
import {
  registerOnServer,
  RegistrationConflictError,
  type ServerRegisterDeps,
} from './serverRegistration';
import type { UserProductInput } from './userProduct';

const NOW = new Date('2026-12-16T10:00:00Z');
const hoursAgo = (hours: number) => new Date(NOW.getTime() - hours * 3_600_000);

const input: UserProductInput = {
  barcode: '8419999999998',
  name: '  Galletas caseras ',
  brand: '',
  allergens: ['en:gluten'],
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
};

const stored = (over: Partial<StoredProduct> = {}): StoredProduct => ({
  ...makeProduct({ barcode: '8419999999998', name: 'Ya estaba' }),
  source: 'off',
  fetchedAt: hoursAgo(1),
  updatedAt: hoursAgo(1),
  ...over,
});
const offProduct = makeProduct({ barcode: '8419999999998', name: 'De Open Food Facts' });

function deps(over: Partial<ServerRegisterDeps> = {}) {
  return {
    getCached: jest.fn().mockResolvedValue(null),
    getMissDate: jest.fn().mockResolvedValue(null),
    fetchOff: jest.fn().mockResolvedValue({ status: 'not_found' }),
    saveOff: jest.fn().mockResolvedValue(undefined),
    createUserProduct: jest.fn().mockResolvedValue(true),
    now: () => NOW,
    ...over,
  };
}

describe('isRecentOffMiss', () => {
  it(`trusts a "not found" for ${OFF_MISS_TRUST_HOURS} hours`, () => {
    expect(isRecentOffMiss(null, NOW)).toBe(false);
    expect(isRecentOffMiss(hoursAgo(1), NOW)).toBe(true);
    expect(isRecentOffMiss(hoursAgo(OFF_MISS_TRUST_HOURS), NOW)).toBe(true);
    expect(isRecentOffMiss(hoursAgo(OFF_MISS_TRUST_HOURS + 1), NOW)).toBe(false);
    // A date in the future is not trusted (clock skew or a forged note).
    expect(isRecentOffMiss(hoursAgo(-1), NOW)).toBe(false);
  });
});

describe('registerOnServer', () => {
  it('asks Open Food Facts and registers the product it does not know', async () => {
    const d = deps();
    const result = await registerOnServer(input, d);
    expect(d.fetchOff).toHaveBeenCalledWith('8419999999998');
    expect(result.status).toBe('created');
    // Built on the server: trimmed name, empty brand dropped, kJ and Nutri-Score computed.
    expect(result.product).toMatchObject({
      name: 'Galletas caseras',
      source: 'user',
      nutriments: { energyKj100g: 2008 },
      nutriScore: { grade: 'e', score: 22, source: 'calculated' },
    });
    expect(result.product).not.toHaveProperty('brand');
    expect(d.createUserProduct).toHaveBeenCalledWith(result.product);
    expect(d.saveOff).not.toHaveBeenCalled();
  });

  it('does not ask Open Food Facts again right after a scan that found nothing', async () => {
    const d = deps({ getMissDate: jest.fn().mockResolvedValue(hoursAgo(2)) });
    await expect(registerOnServer(input, d)).resolves.toMatchObject({ status: 'created' });
    expect(d.fetchOff).not.toHaveBeenCalled();
  });

  it('asks again when the "not found" note is old', async () => {
    const d = deps({ getMissDate: jest.fn().mockResolvedValue(hoursAgo(48)) });
    await registerOnServer(input, d);
    expect(d.fetchOff).toHaveBeenCalledTimes(1);
  });

  it('never replaces a product in the cache, whatever its age or source', async () => {
    for (const [cached, source] of [
      [stored(), 'cache'],
      [stored({ fetchedAt: hoursAgo(24 * 400) }), 'cache'],
      [stored({ source: 'user', createdBy: 'uid-1' }), 'user'],
    ] as const) {
      const d = deps({ getCached: jest.fn().mockResolvedValue(cached) });
      const result = await registerOnServer(input, d);
      expect(result).toMatchObject({ status: 'exists', source, product: { name: 'Ya estaba' } });
      expect(result.product).not.toHaveProperty('createdBy');
      expect(result.product).not.toHaveProperty('fetchedAt');
      expect(d.fetchOff).not.toHaveBeenCalled();
      expect(d.createUserProduct).not.toHaveBeenCalled();
    }
  });

  it('caches and returns the Open Food Facts product when it knows the barcode', async () => {
    const d = deps({
      fetchOff: jest.fn().mockResolvedValue({ status: 'found', product: offProduct }),
    });
    await expect(registerOnServer(input, d)).resolves.toEqual({
      status: 'exists',
      source: 'off',
      product: offProduct,
    });
    expect(d.saveOff).toHaveBeenCalledWith(offProduct);
    expect(d.createUserProduct).not.toHaveBeenCalled();
  });

  it('registers nothing when Open Food Facts cannot answer', async () => {
    const d = deps({ fetchOff: jest.fn().mockRejectedValue(new Error('rate limited')) });
    await expect(registerOnServer(input, d)).rejects.toThrow('rate limited');
    expect(d.createUserProduct).not.toHaveBeenCalled();
  });

  it('returns the product registered meanwhile by someone else', async () => {
    const theirs = stored({ source: 'user', createdBy: 'uid-2', name: 'Suyo' });
    const d = deps({
      getCached: jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(theirs),
      createUserProduct: jest.fn().mockResolvedValue(false),
    });
    await expect(registerOnServer(input, d)).resolves.toMatchObject({
      status: 'exists',
      source: 'user',
      product: { name: 'Suyo' },
    });
  });

  it('fails if the barcode is taken but its product cannot be read', async () => {
    const d = deps({ createUserProduct: jest.fn().mockResolvedValue(false) });
    await expect(registerOnServer(input, d)).rejects.toBeInstanceOf(RegistrationConflictError);
  });
});
