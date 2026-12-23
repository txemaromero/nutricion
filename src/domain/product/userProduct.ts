import type { Nutriments, Product, ProductCategory } from '@/types';

import { calculateProductNutriScore } from '../nutriscore/fromProduct';

/** Data typed by a user for a product Open Food Facts does not know (RF-5). */
export type UserProductInput = {
  barcode: string;
  name: string;
  brand?: string;
  quantity?: string;
  imageUrl?: string;
  ingredientsText?: string;
  allergens: string[];
  traces: string[];
  /** e.g. en:no-gluten / en:no-lactose, used by the rule exceptions. */
  labels: string[];
  category: ProductCategory;
  /** Beverages only (Nutri-Score 2023 penalty). */
  nonNutritiveSweeteners?: boolean;
  nutriments: Nutriments;
};

const KCAL_TO_KJ = 4.184;

/** Fills kcal from kJ (or the reverse) when only one was typed. */
export function completeEnergy(n: Nutriments): Nutriments {
  if (n.energyKcal100g !== undefined && n.energyKj100g === undefined) {
    return { ...n, energyKj100g: Math.round(n.energyKcal100g * KCAL_TO_KJ) };
  }
  if (n.energyKj100g !== undefined && n.energyKcal100g === undefined) {
    return { ...n, energyKcal100g: Math.round(n.energyKj100g / KCAL_TO_KJ) };
  }
  return n;
}

function clean(text: string | undefined): string | undefined {
  const trimmed = text?.trim();
  return trimmed ? trimmed : undefined;
}

/**
 * Builds the internal Product for a user registration and computes its
 * Nutri-Score (always "calculated"; "not computable" if data is missing).
 * Allergen lists count as known when the user gave ingredients or ticked any
 * allergen/trace; otherwise they stay unknown so the rules answer SIN_DATOS.
 */
export function buildUserProduct(input: UserProductInput): Product {
  const ingredientsText = clean(input.ingredientsText);
  const allergensKnown =
    ingredientsText !== undefined || input.allergens.length > 0 || input.traces.length > 0;
  const nutriments = Object.fromEntries(
    Object.entries(completeEnergy(input.nutriments)).filter(([, v]) => v !== undefined),
  ) as Nutriments;

  const product: Product = {
    barcode: input.barcode,
    name: input.name.trim(),
    ...(clean(input.brand) !== undefined && { brand: clean(input.brand) }),
    ...(clean(input.quantity) !== undefined && { quantity: clean(input.quantity) }),
    ...(input.imageUrl !== undefined && { imageUrl: input.imageUrl }),
    ...(ingredientsText !== undefined && { ingredientsText }),
    nutriments,
    ...(allergensKnown && { allergens: [...new Set(input.allergens)] }),
    ...(allergensKnown && { traces: [...new Set(input.traces)] }),
    labels: [...new Set(input.labels)],
    ingredientTags: [],
    categories: [],
    category: input.category,
    ...(input.category === 'beverage' && {
      nonNutritiveSweeteners: input.nonNutritiveSweeteners ? 1 : 0,
    }),
    nutriScore: { source: 'calculated' },
    source: 'user',
  };
  product.nutriScore = calculateProductNutriScore(product).nutriScore;
  return product;
}
