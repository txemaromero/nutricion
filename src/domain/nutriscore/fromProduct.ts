import type { Product, ProductNutriScore } from '@/types';

import {
  computeNutriScore,
  type NutriScoreInput,
  type NutriScoreResult,
} from './computeNutriScore';

export function nutriScoreInputFromProduct(
  product: Pick<
    Product,
    'category' | 'isWater' | 'isRedMeat' | 'nutriments' | 'nonNutritiveSweeteners'
  >,
): NutriScoreInput {
  const n = product.nutriments;
  return {
    category: product.category,
    isWater: product.isWater,
    isRedMeat: product.isRedMeat,
    energyKj: n.energyKj100g,
    energyKcal: n.energyKcal100g,
    sugars: n.sugars100g,
    saturatedFat: n.saturatedFat100g,
    fat: n.fat100g,
    salt: n.salt100g,
    proteins: n.proteins100g,
    fiber: n.fiber100g,
    fruitsVegLegumesPct: n.fruitsVegLegumesPct,
    nonNutritiveSweeteners:
      product.nonNutritiveSweeteners === undefined ? undefined : product.nonNutritiveSweeteners > 0,
  };
}

/** Computes the app's own Nutri-Score for a product (source "calculated"). */
export function calculateProductNutriScore(
  product: Parameters<typeof nutriScoreInputFromProduct>[0],
): { nutriScore: ProductNutriScore; result: NutriScoreResult } {
  const result = computeNutriScore(nutriScoreInputFromProduct(product));
  const nutriScore: ProductNutriScore = result.computable
    ? { grade: result.grade, score: result.score, source: 'calculated' }
    : { source: 'calculated' };
  return { nutriScore, result };
}
