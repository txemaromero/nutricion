import type { Nutriments, Product } from '@/types';

/**
 * Values the evaluation can use although the product does not state them
 * (docs/DECISIONES.md D-26). Only what follows for certain from the product
 * itself, so a missing value turns into a verdict only when it is sure:
 * - plain water has no fat, carbohydrates, sugars or alcohol;
 * - no fat means no saturated or trans fat; no carbohydrates, no sugars;
 * - a part never exceeds its total: saturated and trans fat ≤ fat, sugars ≤
 *   carbohydrates. With only the total known, a rule like "sugars > 5 g" is
 *   still decided when the total is 3 g.
 */
type NutrientKey = keyof Nutriments;

export type DeductionReason =
  'water' | 'noFat' | 'noCarbohydrates' | 'fatTotal' | 'carbohydratesTotal';

export type Deduction =
  | { field: string; kind: 'value'; value: number; reason: 'water' | 'noFat' | 'noCarbohydrates' }
  | { field: string; kind: 'max'; value: number; reason: 'fatTotal' | 'carbohydratesTotal' };

export type DeducedNutriments = {
  nutriments: Nutriments;
  deductions: Deduction[];
  /** Upper limits of unknown nutrients, by rule field ("nutriments.sugars100g"). */
  upperBounds: Record<string, number>;
};

const WATER_ZEROES: readonly NutrientKey[] = [
  'fat100g',
  'saturatedFat100g',
  'transFat100g',
  'carbohydrates100g',
  'sugars100g',
  'alcohol100g',
];

export function deduceNutriments(
  product: Pick<Product, 'nutriments' | 'isWater'>,
): DeducedNutriments {
  const nutriments: Nutriments = { ...product.nutriments };
  const deductions: Deduction[] = [];
  const upperBounds: Record<string, number> = {};

  const zero = (key: NutrientKey, reason: 'water' | 'noFat' | 'noCarbohydrates') => {
    if (nutriments[key] !== undefined) return;
    nutriments[key] = 0;
    deductions.push({ field: `nutriments.${key}`, kind: 'value', value: 0, reason });
  };
  // Salt is not deduced for water: some mineral waters have a lot of sodium.
  if (product.isWater) WATER_ZEROES.forEach((key) => zero(key, 'water'));
  if (nutriments.fat100g === 0) {
    zero('saturatedFat100g', 'noFat');
    zero('transFat100g', 'noFat');
  }
  if (nutriments.carbohydrates100g === 0) zero('sugars100g', 'noCarbohydrates');

  const bound = (
    key: NutrientKey,
    total: number | undefined,
    reason: 'fatTotal' | 'carbohydratesTotal',
  ) => {
    if (nutriments[key] !== undefined || total === undefined) return;
    const field = `nutriments.${key}`;
    upperBounds[field] = total;
    deductions.push({ field, kind: 'max', value: total, reason });
  };
  bound('saturatedFat100g', nutriments.fat100g, 'fatTotal');
  bound('transFat100g', nutriments.fat100g, 'fatTotal');
  bound('sugars100g', nutriments.carbohydrates100g, 'carbohydratesTotal');

  return { nutriments, deductions, upperBounds };
}
