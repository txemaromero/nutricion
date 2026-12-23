/**
 * Reads the public food alerts of AESAN, the Spanish food safety agency
 * (D-33). AESAN publishes no feed or API: the alerts are read from its web
 * pages, whose reuse it allows citing the source and the update date
 * (https://www.aesan.gob.es/aviso-legal). Used by the syncFoodAlerts
 * Cloud Function and by scripts; the app reads the copies in Firestore.
 */
export const AESAN_BASE_URL = 'https://www.aesan.gob.es';
export const AESAN_LIST_PATH = '/alertas/alertas-alimentarias';
export const alertPath = (id: string) => `/alertas/${id}`;
export const alertUrl = (id: string) => `${AESAN_BASE_URL}${alertPath(id)}`;

export class AesanError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AesanError';
  }
}

export type AesanClientOptions = {
  fetchFn?: typeof fetch;
  /** Contact for the User-Agent, like the one Open Food Facts asks for. */
  contactEmail?: string;
  timeoutMs?: number;
};

export function aesanUserAgent(contactEmail?: string): string {
  return `Nutricion/1.0 (alertas alimentarias; ${contactEmail?.trim() || 'sin contacto'})`;
}

/** Downloads one AESAN page as HTML. */
export async function fetchAesanPage(
  path: string,
  { fetchFn = fetch, contactEmail, timeoutMs = 15000 }: AesanClientOptions = {},
): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchFn(`${AESAN_BASE_URL}${path}`, {
      headers: { 'User-Agent': aesanUserAgent(contactEmail), Accept: 'text/html' },
      signal: controller.signal,
    });
    if (!response.ok) throw new AesanError(`AESAN ${path}: HTTP ${response.status}`);
    return await response.text();
  } catch (error) {
    if (error instanceof AesanError) throw error;
    throw new AesanError(
      `AESAN ${path}: ${controller.signal.aborted ? 'timeout' : 'network error'}`,
    );
  } finally {
    clearTimeout(timer);
  }
}
