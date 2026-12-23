import type { HistoryEntry } from '@/types';

import { makeProduct } from '../__testUtils__/makeProduct';
import { SEED_RULES } from '../suitability/seed';

import {
  countByVerdict,
  filterHistory,
  needsRecalculation,
  normalizeSearch,
  rangeStart,
  sameConditions,
  withEffectiveVerdicts,
  type HistoryItem,
} from './history';

const NOW = new Date('2026-12-15T12:00:00Z');
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000);

const entry = (overrides: Partial<HistoryEntry> = {}): HistoryEntry => ({
  barcode: '8410000000001',
  productName: 'Galletas',
  nutriScoreGrade: 'e',
  nutriScoreSource: 'off',
  globalVerdict: 'APTO',
  verdicts: { general: 'APTO' },
  conditionIdsAtScan: [],
  scannedAt: daysAgo(1),
  count: 1,
  ...overrides,
});

describe('history recalculation (RF-4)', () => {
  it('compares condition sets regardless of order', () => {
    expect(sameConditions(['a', 'b'], ['b', 'a'])).toBe(true);
    expect(sameConditions(['a'], ['a', 'b'])).toBe(false);
    expect(needsRecalculation(entry({ conditionIdsAtScan: ['diabetes'] }), ['diabetes'])).toBe(
      false,
    );
  });

  it('recalculates stale verdicts with the current conditions when the product is known', () => {
    const product = makeProduct({ nutriments: { sugars100g: 30 } });
    const items = withEffectiveVerdicts(
      [entry({ barcode: product.barcode })],
      ['diabetes'],
      SEED_RULES,
      new Map([[product.barcode, product]]),
    );
    expect(items[0]).toMatchObject({ effectiveVerdict: 'NO_RECOMENDADO', recalculated: true });
  });

  it('keeps the stored verdict when conditions did not change or the product is unknown', () => {
    const items = withEffectiveVerdicts(
      [entry({ globalVerdict: 'PRECAUCION' }), entry({ barcode: '1', globalVerdict: 'APTO' })],
      ['diabetes'],
      SEED_RULES,
      new Map(),
    );
    expect(items.map((i) => [i.effectiveVerdict, i.recalculated])).toEqual([
      ['PRECAUCION', false],
      ['APTO', false],
    ]);
  });
});

describe('counts, ranges and filters', () => {
  const items: HistoryItem[] = [
    { ...entry({ scannedAt: daysAgo(1) }), effectiveVerdict: 'APTO', recalculated: false },
    { ...entry({ scannedAt: daysAgo(10) }), effectiveVerdict: 'PRECAUCION', recalculated: false },
    {
      ...entry({ scannedAt: daysAgo(40), productName: 'Café molido', brand: 'Marcilla' }),
      effectiveVerdict: 'NO_RECOMENDADO',
      recalculated: false,
    },
  ];

  it('computes the start of each period', () => {
    expect(rangeStart('all', NOW)).toBeUndefined();
    expect(rangeStart('7d', NOW)).toEqual(daysAgo(7));
  });

  it('counts products per verdict in each period', () => {
    expect(countByVerdict(items, '7d', NOW)).toEqual({
      APTO: 1,
      PRECAUCION: 0,
      NO_RECOMENDADO: 0,
      SIN_DATOS: 0,
    });
    expect(countByVerdict(items, '30d', NOW).PRECAUCION).toBe(1);
    expect(countByVerdict(items, 'all', NOW).NO_RECOMENDADO).toBe(1);
  });

  it('filters by verdict and searches names and brands ignoring accents', () => {
    expect(normalizeSearch('  Café ÁRABE ')).toBe('cafe arabe');
    expect(filterHistory(items, 'NO_RECOMENDADO', '')).toHaveLength(1);
    expect(filterHistory(items, 'all', 'cafe')).toHaveLength(1);
    expect(filterHistory(items, 'all', 'marcilla')).toHaveLength(1);
    expect(filterHistory(items, 'APTO', 'cafe')).toHaveLength(0);
  });
});
