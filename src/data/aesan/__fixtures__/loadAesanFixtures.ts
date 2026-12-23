import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { buildAlert } from '@/domain/alerts/sync';
import type { FoodAlertWrite } from '@/types';

import { parseAlertList, parseAlertPage } from '../parseAesan';

/** Real AESAN pages, captured by scripts/capture-aesan-fixtures.ts (D-33). */
export const CAPTURED_ALERTS = [
  '2026_89',
  '2026_84',
  '2026_83',
  '2026_87_ampliacion',
  '2026_81',
  '2026_78',
] as const;

export function loadAesanFixture(name: string): string {
  return readFileSync(join(__dirname, `${name}.html`), 'utf8');
}

/** The captured alerts as the syncFoodAlerts function stores them. */
export function fixtureAlerts(): FoodAlertWrite[] {
  return parseAlertList(loadAesanFixture('list'))
    .filter((listed) => (CAPTURED_ALERTS as readonly string[]).includes(listed.id))
    .map((listed) => buildAlert(listed, parseAlertPage(loadAesanFixture(listed.id))));
}
