/**
 * One-off script: downloads real AESAN food alert pages and stores their
 * <main> element as test fixtures in src/data/aesan/__fixtures__/ (D-33).
 *
 *   npx tsx scripts/capture-aesan-fixtures.ts [alert id ...]
 *
 * Tests never call AESAN; re-run this script only to refresh the fixtures.
 * AESAN allows reusing its content citing the source and the update date
 * (https://www.aesan.gob.es/aviso-legal).
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { parse } from 'node-html-parser';

import { AESAN_BASE_URL, AESAN_LIST_PATH, alertPath } from '../src/data/aesan/aesanClient';

const OUT_DIR = join(__dirname, '..', 'src', 'data', 'aesan', '__fixtures__');
const USER_AGENT = 'Nutricion/1.0 (alertas alimentarias; fixtures)';
const DELAY_MS = 2000;

const DEFAULT_ALERTS = [
  '2026_89', // allergy: mustard not declared
  '2026_84', // allergy: soy and/or peanut, sulphites
  '2026_83', // withdrawal of an allergy alert (sulphites)
  '2026_87_ampliacion', // update of a general alert (Salmonella, several products)
  '2026_81', // general: Listeria in dairy products
  '2026_78', // food supplements: sildenafil
];

async function capture(path: string, file: string): Promise<void> {
  const res = await fetch(`${AESAN_BASE_URL}${path}`, { headers: { 'User-Agent': USER_AGENT } });
  const main = parse(await res.text()).querySelector('main');
  if (!res.ok || !main)
    throw new Error(`${path}: HTTP ${res.status}, <main> ${main ? 'found' : 'missing'}`);
  await writeFile(join(OUT_DIR, file), `${main.outerHTML}\n`);
  console.log(`${path} -> ${file} (${main.outerHTML.length} characters)`);
}

async function main(): Promise<void> {
  const ids = process.argv.slice(2).length > 0 ? process.argv.slice(2) : DEFAULT_ALERTS;
  await mkdir(OUT_DIR, { recursive: true });
  await capture(AESAN_LIST_PATH, 'list.html');
  for (const id of ids) {
    await new Promise((resolve) => setTimeout(resolve, DELAY_MS));
    await capture(alertPath(id), `${id}.html`);
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
