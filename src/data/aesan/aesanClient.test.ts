import { aesanUserAgent, AesanError, alertUrl, fetchAesanPage } from './aesanClient';

const response = (status: number, body = '<html></html>') =>
  ({ ok: status >= 200 && status < 300, status, text: async () => body }) as unknown as Response;

describe('fetchAesanPage (D-33)', () => {
  it('asks for the page with a User-Agent that names the app', async () => {
    const fetchFn = jest.fn().mockResolvedValue(response(200, '<main>ok</main>'));
    await expect(
      fetchAesanPage('/alertas/2026_89', { fetchFn, contactEmail: 'contacto@example.com' }),
    ).resolves.toBe('<main>ok</main>');
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe('https://www.aesan.gob.es/alertas/2026_89');
    expect(init.headers['User-Agent']).toBe(
      'Nutricion/1.0 (alertas alimentarias; contacto@example.com)',
    );
    expect(aesanUserAgent()).toBe('Nutricion/1.0 (alertas alimentarias; sin contacto)');
    expect(alertUrl('2026_89')).toBe('https://www.aesan.gob.es/alertas/2026_89');
  });

  it('reports HTTP errors, network errors and timeouts as AesanError', async () => {
    await expect(
      fetchAesanPage('/x', { fetchFn: jest.fn().mockResolvedValue(response(503)) }),
    ).rejects.toThrow(new AesanError('AESAN /x: HTTP 503'));
    await expect(
      fetchAesanPage('/x', { fetchFn: jest.fn().mockRejectedValue(new TypeError('offline')) }),
    ).rejects.toThrow('AESAN /x: network error');
    const hanging = jest.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    );
    await expect(
      fetchAesanPage('/x', { fetchFn: hanging as never, timeoutMs: 10 }),
    ).rejects.toThrow('AESAN /x: timeout');
  });
});
