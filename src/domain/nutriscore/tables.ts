/**
 * Nutri-Score 2023 point thresholds (foods: 2022 update report; beverages:
 * 2023 update report). Values per 100 g / 100 ml.
 *
 * Sources (checked 2026-12-15):
 * - Open Food Facts, lib/ProductOpener/Nutriscore.pm (%points_thresholds_2023)
 * - Santé publique France, "Q&A updated algorithm" V11 (17-03-2025), tables 5–10
 *
 * Points = number of thresholds strictly exceeded (value > t), except the
 * saturated fat / fat ratio, which uses value >= t.
 */

export const THRESHOLDS = {
  energy: [335, 670, 1005, 1340, 1675, 2010, 2345, 2680, 3015, 3350],
  energyBeverages: [30, 90, 150, 210, 240, 270, 300, 330, 360, 390],
  /** Fats, oils, nuts and seeds: energy from saturates (kJ = saturated fat g × 37). */
  energyFromSaturatedFat: [120, 240, 360, 480, 600, 720, 840, 960, 1080, 1200],
  sugars: [3.4, 6.8, 10, 14, 17, 20, 24, 27, 31, 34, 37, 41, 44, 48, 51],
  sugarsBeverages: [0.5, 2, 3.5, 5, 6, 7, 8, 9, 10, 11],
  saturatedFat: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  /** Fats, oils, nuts and seeds: saturated fat / total fat × 100 (uses >=). */
  saturatedFatRatio: [10, 16, 22, 28, 34, 40, 46, 52, 58, 64],
  salt: [
    0.2, 0.4, 0.6, 0.8, 1, 1.2, 1.4, 1.6, 1.8, 2, 2.2, 2.4, 2.6, 2.8, 3, 3.2, 3.4, 3.6, 3.8, 4,
  ],
  proteins: [2.4, 4.8, 7.2, 9.6, 12, 14, 17],
  proteinsBeverages: [1.2, 1.5, 1.8, 2.1, 2.4, 2.7, 3.0],
  fiber: [3.0, 4.1, 5.2, 6.3, 7.4],
  /** Fruits, vegetables and legumes (%): >40 → 1, >60 → 2, >80 → 5. */
  fruitsVegLegumes: [40, 60, 80, 80, 80],
  /** Beverages: >40 → 2, >60 → 4, >80 → 6. */
  fruitsVegLegumesBeverages: [40, 40, 60, 60, 80, 80],
} as const;

/** Beverages containing non-nutritive sweeteners get a fixed penalty. */
export const NON_NUTRITIVE_SWEETENERS_POINTS = 4;

/** Protein points are capped for red meat products. */
export const RED_MEAT_MAX_PROTEIN_POINTS = 2;

/** Protein points only count when negative points are below these limits. */
export const PROTEIN_NEGATIVE_POINTS_LIMIT = {
  general: 11,
  fat: 7,
} as const;

export function pointsFor(value: number, thresholds: readonly number[], inclusive = false): number {
  let points = 0;
  for (const threshold of thresholds) {
    if (inclusive ? value >= threshold : value > threshold) points += 1;
  }
  return points;
}
