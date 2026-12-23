import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/** Real Open Food Facts API v3 response captured by scripts/capture-off-fixtures.ts. */
export type OffFixture = {
  httpStatus: number;
  capturedAt: string;
  /** API version requested (e.g. "v3.4"). */
  apiVersion: string;
  // Raw third-party JSON: intentionally untyped.
  body: {
    code?: string;
    status?: string;
    result?: { id?: string };
    errors?: unknown[];
    warnings?: unknown[];
    product?: Record<string, any>;
  };
};

const DIR = join(__dirname, 'off');

export function loadOffFixture(barcode: string): OffFixture {
  return JSON.parse(readFileSync(join(DIR, `${barcode}.json`), 'utf8')) as OffFixture;
}

export function listOffFixtureBarcodes(): string[] {
  return readdirSync(DIR)
    .filter((f) => f.endsWith('.json'))
    .map((f) => f.replace('.json', ''));
}
