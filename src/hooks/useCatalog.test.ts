import { catalogStaleTime, loadCatalog, SEED_CATALOG, type CatalogResult } from './useCatalog';

const remote = {
  conditions: [{ id: 'diabetes' }],
  rules: [{ id: 'r1' }],
  recommendations: [],
} as never;

describe('loadCatalog', () => {
  it('uses the Firestore catalog when it can be read', async () => {
    await expect(loadCatalog(async () => remote)).resolves.toEqual({
      ...(remote as object),
      fromSeed: false,
    });
  });

  it('falls back to the bundled seed when Firestore has no catalog', async () => {
    const empty = { conditions: [], rules: [], recommendations: [] };
    await expect(loadCatalog(async () => empty)).resolves.toBe(SEED_CATALOG);
  });

  it('uses the seed when Firestore fails and nothing better is cached', async () => {
    const fail = () => Promise.reject(new Error('offline'));
    await expect(loadCatalog(fail)).resolves.toBe(SEED_CATALOG);
    await expect(loadCatalog(fail, SEED_CATALOG)).resolves.toBe(SEED_CATALOG);
  });

  it('refreshes the seed fallback at once and a Firestore catalog daily', () => {
    expect(catalogStaleTime(SEED_CATALOG)).toBe(0);
    expect(catalogStaleTime(undefined)).toBe(0);
    const fromFirestore = { ...(remote as object), fromSeed: false } as CatalogResult;
    expect(catalogStaleTime(fromFirestore)).toBe(24 * 60 * 60 * 1000);
  });

  it('keeps a cached Firestore catalog when Firestore fails', async () => {
    const cached = { ...(remote as object), fromSeed: false } as CatalogResult;
    const fail = () => Promise.reject(new Error('offline'));
    await expect(loadCatalog(fail, cached)).rejects.toThrow('offline');
  });
});
