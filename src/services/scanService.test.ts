import { makeProduct } from '@/domain/__testUtils__/makeProduct';
import { SEED_RULES } from '@/domain/suitability/seed';
import type { StoredProduct } from '@/types';

import { evaluateScan, lookupProduct, toHistoryWrite, type LookupDeps } from './scanService';

const NOW = new Date('2026-12-15T10:00:00Z');
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000);

const stored = (overrides: Partial<StoredProduct> = {}): StoredProduct => ({
  ...makeProduct(),
  fetchedAt: daysAgo(1),
  updatedAt: daysAgo(1),
  ...overrides,
});

function deps(overrides: Partial<LookupDeps> = {}) {
  return {
    getCached: jest.fn().mockResolvedValue(null),
    lookupRemote: jest.fn().mockResolvedValue({ status: 'not_found' }),
    now: () => NOW,
    onBackgroundError: jest.fn(),
    ...overrides,
  } satisfies LookupDeps;
}

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('lookupProduct (cache → function → not found)', () => {
  it('serves a fresh cached product without calling the function', async () => {
    const d = deps({ getCached: jest.fn().mockResolvedValue(stored()) });
    const result = await lookupProduct('8410000000001', d);
    expect(result?.source).toBe('cache');
    expect(d.lookupRemote).not.toHaveBeenCalled();
  });

  it('serves a stale cached product at once and asks the function to refresh it', async () => {
    const d = deps({ getCached: jest.fn().mockResolvedValue(stored({ fetchedAt: daysAgo(31) })) });
    const result = await lookupProduct('8410000000001', d);
    expect(result?.source).toBe('cache');
    expect(result?.product.name).toBe(makeProduct().name);
    expect(d.lookupRemote).toHaveBeenCalledWith('8410000000001');
  });

  it('serves products registered by users at once, and has OFF checked every 30 days', async () => {
    const user = (days: number) =>
      deps({
        getCached: jest
          .fn()
          .mockResolvedValue(stored({ source: 'user', createdBy: 'u1', fetchedAt: daysAgo(days) })),
      });
    const recent = user(10);
    expect((await lookupProduct('8410000000001', recent))?.source).toBe('user');
    await flush();
    expect(recent.lookupRemote).not.toHaveBeenCalled();

    // D-31: the function asks OFF again in the background.
    const old = user(31);
    expect((await lookupProduct('8410000000001', old))?.source).toBe('user');
    await flush();
    expect(old.lookupRemote).toHaveBeenCalledWith('8410000000001');
  });

  it('asks the function on a cache miss and keeps its source', async () => {
    const product = makeProduct();
    const d = deps({
      lookupRemote: jest.fn().mockResolvedValue({ status: 'found', source: 'off', product }),
    });
    expect(await lookupProduct('8410000000001', d)).toEqual({ product, source: 'off' });
  });

  it('returns null when neither the cache nor OFF know the product', async () => {
    expect(await lookupProduct('8419999999998', deps())).toBeNull();
  });

  it('keeps going when the cache read fails, and reports background errors', async () => {
    const product = makeProduct();
    const d = deps({
      getCached: jest.fn().mockRejectedValue(new Error('offline')),
      lookupRemote: jest.fn().mockResolvedValue({ status: 'found', source: 'cache', product }),
    });
    expect((await lookupProduct('8410000000001', d))?.source).toBe('cache');
    expect(d.onBackgroundError).toHaveBeenCalledTimes(1);

    const refresh = deps({
      getCached: jest.fn().mockResolvedValue(stored({ fetchedAt: daysAgo(31) })),
      lookupRemote: jest.fn().mockRejectedValue(new Error('denied')),
    });
    expect((await lookupProduct('8410000000001', refresh))?.source).toBe('cache');
    await flush();
    expect(refresh.onBackgroundError).toHaveBeenCalledTimes(1);
  });

  it('propagates lookup failures (the UI explains them)', async () => {
    const d = deps({ lookupRemote: jest.fn().mockRejectedValue(new Error('network')) });
    await expect(lookupProduct('8410000000001', d)).rejects.toThrow('network');
  });
});

describe('evaluateScan / toHistoryWrite', () => {
  it('evaluates the product for the user and prepares the history copy', () => {
    const product = makeProduct({
      brand: 'Marca',
      imageUrl: 'https://example.com/i.jpg',
      nutriments: { sugars100g: 30 },
      nutriScore: { grade: 'e', score: 25, source: 'calculated' },
    });
    const scan = evaluateScan({ product, source: 'off' }, ['diabetes'], SEED_RULES);
    expect(scan.evaluation.globalVerdict).toBe('NO_RECOMENDADO');
    expect(scan.history).toEqual({
      barcode: product.barcode,
      productName: product.name,
      brand: 'Marca',
      imageUrl: 'https://example.com/i.jpg',
      nutriScoreGrade: 'e',
      nutriScoreSource: 'calculated',
      globalVerdict: 'NO_RECOMENDADO',
      verdicts: { diabetes: 'NO_RECOMENDADO', general: expect.any(String) },
      conditionIdsAtScan: ['diabetes'],
    });
  });

  it('stores null Nutri-Score fields when there is no grade', () => {
    const product = makeProduct({ nutriScore: { source: 'calculated' } });
    const evaluation = evaluateScan({ product, source: 'off' }, [], SEED_RULES).evaluation;
    expect(toHistoryWrite(product, evaluation, [])).toMatchObject({
      nutriScoreGrade: null,
      nutriScoreSource: null,
    });
  });
});
