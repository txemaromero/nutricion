import {
  listOffFixtureBarcodes,
  loadOffFixture,
} from '@/domain/product/__fixtures__/loadOffFixture';

import { OFF_FIELDS } from './fields';
import { fetchOffProduct, OFF_API_VERSION, OffError, productUrl, userAgent } from './offClient';

function response(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return {
    status,
    ok: status >= 200 && status < 300,
    headers: { get: (name: string) => headers[name] ?? null },
    json: async () => {
      if (body instanceof Error) throw body;
      return body;
    },
  } as unknown as Response;
}

const fixture = (barcode: string) => {
  const f = loadOffFixture(barcode);
  return response(f.httpStatus, f.body);
};

const noSleep = jest.fn(async () => undefined);
const options = (fetchFn: jest.Mock) => ({
  fetchFn: fetchFn as unknown as typeof fetch,
  contactEmail: 'contacto@example.com',
  sleep: noSleep,
});

beforeEach(() => noSleep.mockClear());

describe('fetchOffProduct', () => {
  it('requests only the needed fields and identifies the app', async () => {
    const fetchFn = jest.fn().mockResolvedValue(fixture('3017620422003'));
    const result = await fetchOffProduct('3017620422003', options(fetchFn));
    expect(result).toMatchObject({ status: 'found', product: { name: 'Nutella', source: 'off' } });

    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe(productUrl('3017620422003'));
    // API v3.4, pinned (D-29): a new version means new fixtures.
    expect(url).toMatch(
      /^https:\/\/world\.openfoodfacts\.org\/api\/v3\.4\/product\/3017620422003\?/,
    );
    expect(url).toContain(`fields=${OFF_FIELDS.join(',')}`);
    expect(init.headers['User-Agent']).toBe('Nutricion/1.0 (contacto@example.com)');
    expect(init.headers['X-User-Agent']).toBe('Nutricion/1.0 (contacto@example.com)');
  });

  it.each(['8419999999998', '5999999999992'])('treats %s as not found', async (barcode) => {
    const fetchFn = jest.fn().mockResolvedValue(fixture(barcode));
    expect(await fetchOffProduct(barcode, options(fetchFn))).toEqual({ status: 'not_found' });
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it('retries with exponential backoff after server errors', async () => {
    const fetchFn = jest
      .fn()
      .mockResolvedValueOnce(response(503, {}))
      .mockRejectedValueOnce(new TypeError('Network request failed'))
      .mockResolvedValueOnce(fixture('90162602'));
    const result = await fetchOffProduct('90162602', options(fetchFn));
    expect(result.status).toBe('found');
    expect(fetchFn).toHaveBeenCalledTimes(3);
    expect(noSleep.mock.calls).toEqual([[500], [1000]]);
  });

  it('honours Retry-After when rate limited (capped at 10 s)', async () => {
    const fetchFn = jest
      .fn()
      .mockResolvedValueOnce(response(429, {}, { 'Retry-After': '60' }))
      .mockResolvedValueOnce(fixture('90162602'));
    await fetchOffProduct('90162602', options(fetchFn));
    expect(noSleep).toHaveBeenCalledWith(10_000);
  });

  it('gives up with a typed error', async () => {
    const network = jest.fn().mockRejectedValue(new TypeError('Network request failed'));
    await expect(fetchOffProduct('90162602', options(network))).rejects.toMatchObject({
      kind: 'network',
    });
    expect(network).toHaveBeenCalledTimes(3);

    const limited = jest.fn().mockResolvedValue(response(429, {}));
    await expect(
      fetchOffProduct('90162602', { ...options(limited), retries: 0 }),
    ).rejects.toMatchObject({ kind: 'rate_limited' });

    const badJson = jest.fn().mockResolvedValue(response(200, new SyntaxError('bad')));
    await expect(
      fetchOffProduct('90162602', { ...options(badJson), retries: 0 }),
    ).rejects.toBeInstanceOf(OffError);
  });

  it('aborts slow requests after the timeout', async () => {
    const hanging = jest.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    );
    await expect(
      fetchOffProduct('90162602', { ...options(hanging as never), timeoutMs: 10, retries: 0 }),
    ).rejects.toMatchObject({ kind: 'timeout' });
  });

  it('is tested with responses of the API version it requests', () => {
    // Changing OFF_API_VERSION needs `npx tsx scripts/capture-off-fixtures.ts`.
    for (const barcode of listOffFixtureBarcodes()) {
      expect([barcode, loadOffFixture(barcode).apiVersion]).toEqual([barcode, OFF_API_VERSION]);
    }
  });

  it('builds a user agent even without a contact email', () => {
    expect(userAgent(undefined)).toBe('Nutricion/1.0 (sin contacto)');
    expect(userAgent('  ')).toBe('Nutricion/1.0 (sin contacto)');
  });
});
