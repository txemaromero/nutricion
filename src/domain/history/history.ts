import type { HistoryEntry, Product, Rule, Verdict } from '@/types';

import { evaluateSuitability } from '../suitability/evaluate';

/** History entry with the verdict that applies to the user's current conditions. */
export type HistoryItem = HistoryEntry & {
  effectiveVerdict: Verdict;
  /** True when the stored verdict was recalculated with the current conditions. */
  recalculated: boolean;
};

export function sameConditions(a: readonly string[], b: readonly string[]): boolean {
  const left = new Set(a);
  const right = new Set(b);
  return left.size === right.size && [...left].every((id) => right.has(id));
}

/** Entries whose stored verdict may be stale (conditions changed since the scan). */
export function needsRecalculation(entry: HistoryEntry, conditionIds: readonly string[]): boolean {
  return !sameConditions(entry.conditionIdsAtScan, conditionIds);
}

/**
 * RF-4: verdicts are recalculated on display when the user's conditions
 * changed. If the product data is not available the stored verdict is kept.
 */
export function withEffectiveVerdicts(
  entries: readonly HistoryEntry[],
  conditionIds: readonly string[],
  rules: readonly Rule[],
  products: ReadonlyMap<string, Product>,
): HistoryItem[] {
  return entries.map((entry) => {
    const product = products.get(entry.barcode);
    if (!needsRecalculation(entry, conditionIds) || !product) {
      return { ...entry, effectiveVerdict: entry.globalVerdict, recalculated: false };
    }
    const { globalVerdict } = evaluateSuitability(product, conditionIds, rules);
    return { ...entry, effectiveVerdict: globalVerdict, recalculated: true };
  });
}

export type HistoryRange = '7d' | '30d' | 'all';

export function rangeStart(range: HistoryRange, now: Date): Date | undefined {
  if (range === 'all') return undefined;
  const days = range === '7d' ? 7 : 30;
  return new Date(now.getTime() - days * 86_400_000);
}

export type VerdictCounts = Record<Verdict, number>;

/** Products consulted per verdict in a period (Home bar chart). */
export function countByVerdict(
  items: readonly HistoryItem[],
  range: HistoryRange,
  now: Date = new Date(),
): VerdictCounts {
  const since = rangeStart(range, now);
  const counts: VerdictCounts = { APTO: 0, PRECAUCION: 0, NO_RECOMENDADO: 0, SIN_DATOS: 0 };
  for (const item of items) {
    if (!since || item.scannedAt >= since) counts[item.effectiveVerdict] += 1;
  }
  return counts;
}

/** Case- and accent-insensitive text, for the history search. */
export function normalizeSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export type HistoryFilter = 'all' | 'APTO' | 'PRECAUCION' | 'NO_RECOMENDADO';

export function filterHistory(
  items: readonly HistoryItem[],
  filter: HistoryFilter,
  query: string,
): HistoryItem[] {
  const q = normalizeSearch(query);
  return items.filter(
    (item) =>
      (filter === 'all' || item.effectiveVerdict === filter) &&
      (q === '' ||
        normalizeSearch(item.productName).includes(q) ||
        normalizeSearch(item.brand ?? '').includes(q)),
  );
}
