import type { NutriScoreGrade, Nutriments, Product } from '@/types';

import { deduceNutriments, type Deduction } from './deductions';
import {
  ADDITIVE_NAMES_ES,
  ALCOHOL_CATEGORIES,
  ALCOHOL_INGREDIENTS,
  CAFFEINE_CATEGORIES,
  CAFFEINE_INGREDIENTS,
} from './tags';

/**
 * The view of a product the suitability rules evaluate. Field paths in rules
 * (e.g. "nutriments.sugars100g", "containsCaffeine") point into this object.
 * Boolean facts are `undefined` when the product has no data to decide.
 */
export type ProductFacts = {
  nutriments: Nutriments;
  nutriScore: { grade?: NutriScoreGrade };
  novaGroup?: number;
  allergens?: string[];
  traces?: string[];
  additives?: string[];
  labels: string[];
  categories: string[];
  ingredientTags: string[];
  containsAlcohol?: boolean;
  containsCaffeine?: boolean;
  containsHydrogenatedFat?: boolean;
  /** Upper limits of unknown nutrients (see deductions.ts). */
  upperBounds: Record<string, number>;
  /** What was deduced to fill in or limit unknown values. */
  deductions: Deduction[];
};

const E_NUMBER = /\bE[\s-]?(\d{3,4})([a-z])?(?![a-z0-9])/gi;
const HYDROGENATED_TAG = /(^|[:-])(partially-|fully-)?hydrogenated(-|$)/;
const NOT_HYDROGENATED_TAG = /(non|un)-?hydrogenated/;
const HYDROGENATED_TEXT = /hidrogenad[oa]s?/i;
const NOT_HYDROGENATED_TEXT = /\bno\s+hidrogenad[oa]s?/i;
const ALCOHOL_TEXT =
  /\b(alcohol|vino|cerveza|ron|whisky|vodka|ginebra|licor|brandy|co[ñn]ac|sidra|cava|jerez)\b/i;
const ALCOHOL_FREE_TEXT = /\bsin\s+alcohol\b/i;
const CAFFEINE_TEXT = /cafe[ií]na|\bcaf[eé]\b|guaran[aá]|\bt[eé]\s+(verde|negro|rojo)\b|\bmate\b/i;

/** Extracts additive tags (en:eNNN) from free ingredient text (user products). */
export function additivesFromText(text: string | undefined): string[] {
  if (!text) return [];
  const found = new Set<string>();
  for (const match of text.matchAll(E_NUMBER)) {
    found.add(`en:e${match[1]}${(match[2] ?? '').toLowerCase()}`);
  }
  for (const [pattern, tag] of ADDITIVE_NAMES_ES) {
    if (pattern.test(text)) found.add(tag);
  }
  return [...found];
}

function hasAny(tags: readonly string[], candidates: readonly string[]): boolean {
  return candidates.some((c) => tags.includes(c));
}

/** true / false, or undefined when there is no information to decide. */
function triState(evidence: boolean, known: boolean): boolean | undefined {
  if (evidence) return true;
  return known ? false : undefined;
}

export function buildFacts(product: Product): ProductFacts {
  const text = product.ingredientsText;
  const knownIngredients = text !== undefined || product.ingredientTags.length > 0;
  const { nutriments: n, deductions, upperBounds } = deduceNutriments(product);

  const textAdditives = additivesFromText(text);
  const additives =
    product.additives !== undefined || textAdditives.length > 0 || knownIngredients
      ? [...new Set([...(product.additives ?? []), ...textAdditives])]
      : undefined;

  const alcoholByText =
    text !== undefined && ALCOHOL_TEXT.test(text) && !ALCOHOL_FREE_TEXT.test(text);
  const containsAlcohol = triState(
    (n.alcohol100g ?? 0) > 0 ||
      hasAny(product.categories, ALCOHOL_CATEGORIES) ||
      hasAny(product.ingredientTags, ALCOHOL_INGREDIENTS) ||
      alcoholByText,
    knownIngredients ||
      n.alcohol100g !== undefined ||
      product.categories.includes('en:non-alcoholic-beverages'),
  );

  const containsCaffeine = triState(
    hasAny(product.ingredientTags, CAFFEINE_INGREDIENTS) ||
      hasAny(product.categories, CAFFEINE_CATEGORIES) ||
      (text !== undefined && CAFFEINE_TEXT.test(text)),
    knownIngredients,
  );

  const hydrogenatedByTag = product.ingredientTags.some(
    (t) => HYDROGENATED_TAG.test(t) && !NOT_HYDROGENATED_TAG.test(t),
  );
  const hydrogenatedByText =
    text !== undefined &&
    HYDROGENATED_TEXT.test(text.replace(new RegExp(NOT_HYDROGENATED_TEXT, 'gi'), ''));
  const containsHydrogenatedFat = triState(
    hydrogenatedByTag || hydrogenatedByText || (n.transFat100g ?? 0) > 0,
    knownIngredients || n.transFat100g !== undefined,
  );

  return {
    nutriments: n,
    nutriScore: { grade: product.nutriScore.grade },
    ...(product.novaGroup !== undefined && { novaGroup: product.novaGroup }),
    ...(product.allergens !== undefined && { allergens: product.allergens }),
    ...(product.traces !== undefined && { traces: product.traces }),
    ...(additives !== undefined && { additives }),
    labels: product.labels,
    categories: product.categories,
    ingredientTags: product.ingredientTags,
    ...(containsAlcohol !== undefined && { containsAlcohol }),
    ...(containsCaffeine !== undefined && { containsCaffeine }),
    ...(containsHydrogenatedFat !== undefined && { containsHydrogenatedFat }),
    upperBounds,
    deductions,
  };
}
