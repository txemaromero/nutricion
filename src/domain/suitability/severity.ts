import type { Verdict } from '@/types';

/**
 * Severity order: NO_RECOMENDADO > PRECAUCION > SIN_DATOS > APTO.
 * "No data" is worse than "suitable": the app never claims APTO without data.
 */
export const VERDICT_SEVERITY: Record<Verdict, number> = {
  APTO: 0,
  SIN_DATOS: 1,
  PRECAUCION: 2,
  NO_RECOMENDADO: 3,
};

export function compareVerdicts(a: Verdict, b: Verdict): number {
  return VERDICT_SEVERITY[a] - VERDICT_SEVERITY[b];
}

/** Worst verdict of the list; APTO for an empty list. */
export function worstVerdict(verdicts: readonly Verdict[]): Verdict {
  return verdicts.reduce<Verdict>(
    (worst, v) => (compareVerdicts(v, worst) > 0 ? v : worst),
    'APTO',
  );
}
