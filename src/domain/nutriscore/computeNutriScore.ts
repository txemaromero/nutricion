import type { NutriScoreGrade, ProductCategory } from '@/types';

import {
  NON_NUTRITIVE_SWEETENERS_POINTS,
  PROTEIN_NEGATIVE_POINTS_LIMIT,
  RED_MEAT_MAX_PROTEIN_POINTS,
  THRESHOLDS,
  pointsFor,
} from './tables';

/** Nutri-Score 2023/2024 input. Values per 100 g (foods) or 100 ml (beverages). */
export type NutriScoreInput = {
  category: ProductCategory;
  isWater?: boolean;
  isRedMeat?: boolean;
  energyKj?: number;
  /** Used only when `energyKj` is missing (1 kcal = 4.184 kJ). */
  energyKcal?: number;
  sugars?: number;
  saturatedFat?: number;
  /** Total fat: required for the fats, oils, nuts and seeds category. */
  fat?: number;
  salt?: number;
  proteins?: number;
  /** Optional: 0 when unknown (same as Open Food Facts). */
  fiber?: number;
  /** Optional: 0 when unknown. */
  fruitsVegLegumesPct?: number;
  /** Beverages only: contains non-nutritive sweeteners. */
  nonNutritiveSweeteners?: boolean;
};

export type NutriScoreComponentId =
  | 'energy'
  | 'energy_from_saturated_fat'
  | 'sugars'
  | 'saturated_fat'
  | 'saturated_fat_ratio'
  | 'salt'
  | 'non_nutritive_sweeteners'
  | 'proteins'
  | 'fiber'
  | 'fruits_vegetables_legumes';

export type NutriScoreComponent = { id: NutriScoreComponentId; value: number; points: number };

export type RequiredNutrient = 'energy' | 'sugars' | 'saturatedFat' | 'fat' | 'salt' | 'proteins';

export type NutriScoreResult =
  | {
      computable: true;
      score: number;
      grade: NutriScoreGrade;
      negativePoints: number;
      positivePoints: number;
      proteinsCounted: boolean;
      negative: NutriScoreComponent[];
      positive: NutriScoreComponent[];
    }
  | { computable: false; missing: RequiredNutrient[] };

const KCAL_TO_KJ = 4.184;
const SATURATED_FAT_KJ_PER_G = 37;

function isNumber(value: number | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function findMissingNutrients(input: NutriScoreInput): RequiredNutrient[] {
  const missing: RequiredNutrient[] = [];
  if (!isNumber(input.energyKj) && !isNumber(input.energyKcal)) missing.push('energy');
  if (!isNumber(input.sugars)) missing.push('sugars');
  if (!isNumber(input.saturatedFat)) missing.push('saturatedFat');
  if (input.category === 'fat' && !isNumber(input.fat)) missing.push('fat');
  if (!isNumber(input.salt)) missing.push('salt');
  if (!isNumber(input.proteins)) missing.push('proteins');
  return missing;
}

export function gradeFromScore(score: number, category: ProductCategory): NutriScoreGrade {
  if (category === 'beverage') {
    if (score <= 2) return 'b';
    if (score <= 6) return 'c';
    if (score <= 9) return 'd';
    return 'e';
  }
  const aLimit = category === 'fat' ? -6 : 0;
  if (score <= aLimit) return 'a';
  if (score <= 2) return 'b';
  if (score <= 10) return 'c';
  if (score <= 18) return 'd';
  return 'e';
}

/**
 * Computes the Nutri-Score with the algorithm in force (2023 foods, 2023/2024
 * beverages). Never invents a grade: missing required data → not computable.
 */
export function computeNutriScore(input: NutriScoreInput): NutriScoreResult {
  if (input.isWater) {
    return {
      computable: true,
      score: 0,
      grade: 'a',
      negativePoints: 0,
      positivePoints: 0,
      proteinsCounted: false,
      negative: [],
      positive: [],
    };
  }

  const missing = findMissingNutrients(input);
  if (missing.length > 0) return { computable: false, missing };

  const isBeverage = input.category === 'beverage';
  const isFat = input.category === 'fat';
  const energyKj = isNumber(input.energyKj) ? input.energyKj : input.energyKcal! * KCAL_TO_KJ;
  const sugars = input.sugars!;
  const saturatedFat = input.saturatedFat!;
  const salt = input.salt!;
  const proteins = input.proteins!;
  const fiber = isNumber(input.fiber) ? input.fiber : 0;
  const fvl = isNumber(input.fruitsVegLegumesPct) ? input.fruitsVegLegumesPct : 0;

  const negative: NutriScoreComponent[] = [];
  if (isFat) {
    const energyFromSaturates = saturatedFat * SATURATED_FAT_KJ_PER_G;
    negative.push({
      id: 'energy_from_saturated_fat',
      value: energyFromSaturates,
      points: pointsFor(energyFromSaturates, THRESHOLDS.energyFromSaturatedFat),
    });
  } else {
    negative.push({
      id: 'energy',
      value: energyKj,
      points: pointsFor(energyKj, isBeverage ? THRESHOLDS.energyBeverages : THRESHOLDS.energy),
    });
  }
  negative.push({
    id: 'sugars',
    value: sugars,
    points: pointsFor(sugars, isBeverage ? THRESHOLDS.sugarsBeverages : THRESHOLDS.sugars),
  });
  if (isFat) {
    const fat = input.fat!;
    const ratio = fat > 0 ? (saturatedFat / fat) * 100 : 0;
    negative.push({
      id: 'saturated_fat_ratio',
      value: ratio,
      points: pointsFor(ratio, THRESHOLDS.saturatedFatRatio, true),
    });
  } else {
    negative.push({
      id: 'saturated_fat',
      value: saturatedFat,
      points: pointsFor(saturatedFat, THRESHOLDS.saturatedFat),
    });
  }
  negative.push({ id: 'salt', value: salt, points: pointsFor(salt, THRESHOLDS.salt) });
  if (isBeverage) {
    const hasSweeteners = input.nonNutritiveSweeteners === true;
    negative.push({
      id: 'non_nutritive_sweeteners',
      value: hasSweeteners ? 1 : 0,
      points: hasSweeteners ? NON_NUTRITIVE_SWEETENERS_POINTS : 0,
    });
  }

  const negativePoints = negative.reduce((sum, c) => sum + c.points, 0);

  const proteinsCounted =
    isBeverage ||
    input.category === 'cheese' ||
    (isFat
      ? negativePoints < PROTEIN_NEGATIVE_POINTS_LIMIT.fat
      : negativePoints < PROTEIN_NEGATIVE_POINTS_LIMIT.general);

  const positive: NutriScoreComponent[] = [];
  if (proteinsCounted) {
    let proteinPoints = pointsFor(
      proteins,
      isBeverage ? THRESHOLDS.proteinsBeverages : THRESHOLDS.proteins,
    );
    if (input.isRedMeat) proteinPoints = Math.min(proteinPoints, RED_MEAT_MAX_PROTEIN_POINTS);
    positive.push({ id: 'proteins', value: proteins, points: proteinPoints });
  }
  positive.push({ id: 'fiber', value: fiber, points: pointsFor(fiber, THRESHOLDS.fiber) });
  positive.push({
    id: 'fruits_vegetables_legumes',
    value: fvl,
    points: pointsFor(
      fvl,
      isBeverage ? THRESHOLDS.fruitsVegLegumesBeverages : THRESHOLDS.fruitsVegLegumes,
    ),
  });

  const positivePoints = positive.reduce((sum, c) => sum + c.points, 0);
  const score = negativePoints - positivePoints;

  return {
    computable: true,
    score,
    grade: gradeFromScore(score, input.category),
    negativePoints,
    positivePoints,
    proteinsCounted,
    negative,
    positive,
  };
}
