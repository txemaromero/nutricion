import type { Nutriments, Product, ProductNutriScore } from '@/types';

import { calculateProductNutriScore } from '../nutriscore/fromProduct';

import { detectCategory, isNutriScoreExempt, isRedMeatProduct, isWaterProduct } from './categories';
import { NON_NUTRITIVE_SWEETENER_ADDITIVES } from './tags';

export type OffNormalizeResult =
  { found: true; product: Product } | { found: false; reason: 'not_found' | 'empty' };

type Raw = Record<string, unknown>;

function isRecord(value: unknown): value is Raw {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function str(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function num(value: unknown): number | undefined {
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value.replace(',', '.'));
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return undefined;
}

function nonNegative(value: unknown): number | undefined {
  const n = num(value);
  return n !== undefined && n >= 0 ? n : undefined;
}

function tagList(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value.filter((v): v is string => typeof v === 'string' && v.length > 0);
}

function percent(value: unknown): number | undefined {
  const n = nonNegative(value);
  return n === undefined ? undefined : Math.min(n, 100);
}

function round(value: number, decimals = 1): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function normalizeNutriments(raw: unknown): Nutriments {
  const n = isRecord(raw) ? raw : {};
  const energyKj = nonNegative(n['energy-kj_100g']) ?? nonNegative(n['energy_100g']);
  const energyKcal =
    nonNegative(n['energy-kcal_100g']) ??
    (energyKj !== undefined ? round(energyKj / 4.184, 0) : undefined);
  const nutriments: Nutriments = {
    energyKcal100g: energyKcal,
    energyKj100g: energyKj,
    fat100g: nonNegative(n['fat_100g']),
    saturatedFat100g: nonNegative(n['saturated-fat_100g']),
    carbohydrates100g: nonNegative(n['carbohydrates_100g']),
    sugars100g: nonNegative(n['sugars_100g']),
    salt100g: nonNegative(n['salt_100g']),
    fiber100g: nonNegative(n['fiber_100g']),
    proteins100g: nonNegative(n['proteins_100g']),
    fruitsVegLegumesPct:
      percent(n['fruits-vegetables-legumes-estimate-from-ingredients_100g']) ??
      percent(n['fruits-vegetables-legumes_100g']),
    alcohol100g: nonNegative(n['alcohol_100g']),
    transFat100g: nonNegative(n['trans-fat_100g']),
  };
  // Drop undefined keys: Firestore and equality checks stay clean.
  return Object.fromEntries(
    Object.entries(nutriments).filter(([, v]) => v !== undefined),
  ) as Nutriments;
}

/** Whether there is any nutrition-table data to evaluate the product with. */
export function hasCoreNutriments(n: Nutriments): boolean {
  return (
    n.energyKj100g !== undefined ||
    n.energyKcal100g !== undefined ||
    n.sugars100g !== undefined ||
    n.fat100g !== undefined ||
    n.salt100g !== undefined ||
    n.proteins100g !== undefined
  );
}

function firstBrand(brands: string | undefined): string | undefined {
  return brands
    ?.split(',')
    .map((b) => b.trim())
    .find((b) => b.length > 0);
}

function countSweeteners(raw: Raw, additives: string[] | undefined): number | undefined {
  const declared = num(raw['ingredients_non_nutritive_sweeteners_n']);
  if (declared !== undefined && declared >= 0) return Math.round(declared);
  if (additives === undefined) return undefined;
  return additives.filter((a) => NON_NUTRITIVE_SWEETENER_ADDITIVES.includes(a)).length;
}

/**
 * Whether an Open Food Facts API v3 response carries a product: its status is
 * "success" (possibly "success_with_warnings" or "…_errors", which still
 * return the product) and it has a `product` object. "failure" (product not
 * found, or not a food product) has no product.
 */
function productOf(body: unknown): Raw | undefined {
  if (!isRecord(body) || !isRecord(body.product)) return undefined;
  return str(body.status)?.startsWith('success') ? body.product : undefined;
}

/**
 * Normalizes an Open Food Facts API v3 product response into the internal
 * Product model. The rest of the app never sees the OFF format.
 *
 * - A failed request, or one without a product → not found.
 * - Empty stub products (no name and no nutrition data) → not found.
 * - Allergens/traces/additives are `undefined` (unknown) when OFF has no
 *   ingredient information, so the rules answer SIN_DATOS instead of APTO.
 */
export function normalizeOffProduct(barcode: string, body: unknown): OffNormalizeResult {
  const raw = productOf(body);
  if (!raw) return { found: false, reason: 'not_found' };

  const nutriments = normalizeNutriments(raw.nutriments);
  const name = str(raw.product_name_es) ?? str(raw.product_name);
  if (!name && !hasCoreNutriments(nutriments)) return { found: false, reason: 'empty' };

  const brand = firstBrand(str(raw.brands));
  const ingredientsText = str(raw.ingredients_text_es) ?? str(raw.ingredients_text);
  const ingredientTags = tagList(raw.ingredients_tags) ?? [];
  const knownIngredients = ingredientsText !== undefined || ingredientTags.length > 0;

  const rawAllergens = tagList(raw.allergens_tags);
  const rawTraces = tagList(raw.traces_tags);
  const allergensKnown = knownIngredients || (rawAllergens?.length ?? 0) > 0;
  const allergens = allergensKnown ? (rawAllergens ?? []) : undefined;
  const traces = allergensKnown || (rawTraces?.length ?? 0) > 0 ? (rawTraces ?? []) : undefined;
  const rawAdditives = tagList(raw.additives_tags);
  const additives = knownIngredients
    ? (rawAdditives ?? [])
    : rawAdditives?.length
      ? rawAdditives
      : undefined;

  const categories = tagList(raw.categories_tags) ?? [];
  const novaRaw = num(raw.nova_group);
  const novaGroup =
    novaRaw !== undefined && Number.isInteger(novaRaw) && novaRaw >= 1 && novaRaw <= 4
      ? novaRaw
      : undefined;
  const imageUrl = str(raw.image_front_url);

  const product: Product = {
    barcode,
    name: name ?? brand ?? barcode,
    ...(brand !== undefined && { brand }),
    ...(str(raw.quantity) !== undefined && { quantity: str(raw.quantity) }),
    ...(imageUrl !== undefined && /^https?:\/\//.test(imageUrl) && { imageUrl }),
    ...(ingredientsText !== undefined && { ingredientsText }),
    nutriments,
    ...(allergens !== undefined && { allergens }),
    ...(traces !== undefined && { traces }),
    ...(additives !== undefined && { additives }),
    labels: tagList(raw.labels_tags) ?? [],
    ingredientTags,
    categories,
    ...(novaGroup !== undefined && { novaGroup }),
    category: detectCategory(categories),
    ...(isWaterProduct(categories) && { isWater: true }),
    ...(isRedMeatProduct(categories) && { isRedMeat: true }),
    ...(countSweeteners(raw, additives) !== undefined && {
      nonNutritiveSweeteners: countSweeteners(raw, additives),
    }),
    nutriScore: { source: 'off' },
    source: 'off',
  };

  product.nutriScore = resolveNutriScore(raw, product);
  return { found: true, product };
}

function resolveNutriScore(raw: Raw, product: Product): ProductNutriScore {
  const grade = str(raw.nutriscore_grade)?.toLowerCase();
  if (grade === 'a' || grade === 'b' || grade === 'c' || grade === 'd' || grade === 'e') {
    const score = num(raw.nutriscore_score);
    return { grade, ...(score !== undefined && { score }), source: 'off' };
  }
  if (grade === 'not-applicable' || isNutriScoreExempt(product.categories)) {
    return { source: 'off', notApplicable: true };
  }
  // OFF has no grade ("unknown" or missing): compute it when the data allows.
  return calculateProductNutriScore(product).nutriScore;
}
