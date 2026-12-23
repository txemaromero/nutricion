/**
 * One-off script: downloads real Open Food Facts API responses (the version
 * the app uses, OFF_API_VERSION) and stores them as test fixtures in
 * src/domain/product/__fixtures__/off/.
 *
 *   npx tsx scripts/capture-off-fixtures.ts [barcode ...]
 *
 * Tests never call OFF live; re-run this script only to refresh fixtures.
 * Requests are spaced to respect the OFF limit (15 product reads/min).
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { OFF_FIELDS } from '../src/data/off/fields';
import { OFF_API_VERSION, OFF_BASE_URL } from '../src/data/off/offClient';

const OUT_DIR = join(__dirname, '..', 'src', 'domain', 'product', '__fixtures__', 'off');
const USER_AGENT = `Nutricion/1.0 (${process.env.EXPO_PUBLIC_OFF_CONTACT_EMAIL || 'development fixtures'})`;
const DELAY_MS = 4500;

const DEFAULT_BARCODES = [
  '3017620422003', // Nutella: general, E
  '8480000290342', // cola zero (Hacendado): beverage with sweeteners
  '90162602', // Red Bull: beverage with caffeine
  '7501669803245', // Manchego cheese: cheese
  '8410270263944', // extra virgin olive oil: fats
  '5449000120731', // mineral water: water
  '8410297115448', // lactose-free whole milk: beverage (milk) + no-lactose label
  '8410320127912', // Iberian chorizo: red meat product
  '03465653', // beer: Nutri-Score not applicable (alcohol)
  '8436012583019', // gluten-free sliced bread: no-gluten label
  '3560070717903', // oven fries: general
  '4003586000316', // paprika crisps: salt
  '8008698005576', // sliced white bread: general
  '5999999999992', // empty stub product
  '8419999999998', // valid EAN-13 that does not exist (404)
];

const EXTRA_FIELDS = ['code', 'nutriscore', 'nutriscore_version'];

async function capture(barcode: string): Promise<void> {
  const fields = [...OFF_FIELDS, ...EXTRA_FIELDS].join(',');
  const url = `${OFF_BASE_URL}/api/${OFF_API_VERSION}/product/${barcode}?fields=${fields}`;
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  const body = (await res.json()) as Record<string, unknown>;
  const fixture = {
    httpStatus: res.status,
    capturedAt: new Date().toISOString(),
    apiVersion: OFF_API_VERSION,
    body,
  };
  await writeFile(join(OUT_DIR, `${barcode}.json`), JSON.stringify(fixture, null, 2) + '\n');
  const product = body.product as Record<string, unknown> | undefined;
  const result = body.result as { id?: string } | undefined;
  console.log(
    `${barcode} -> HTTP ${res.status}, status=${String(body.status)}/${String(result?.id)}, ` +
      `grade=${String(product?.nutriscore_grade)}, name=${String(product?.product_name ?? '')}`,
  );
}

async function main(): Promise<void> {
  const barcodes = process.argv.slice(2).length > 0 ? process.argv.slice(2) : DEFAULT_BARCODES;
  await mkdir(OUT_DIR, { recursive: true });
  for (const [i, barcode] of barcodes.entries()) {
    if (i > 0) await new Promise((r) => setTimeout(r, DELAY_MS));
    await capture(barcode);
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
