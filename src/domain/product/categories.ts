import type { ProductCategory } from '@/types';

/**
 * Open Food Facts category tags used to pick the Nutri-Score category.
 * Heuristics based on lib/ProductOpener/Food.pm (2023 algorithm) and the
 * Santé publique France Q&A. Only used when OFF does not provide a grade.
 */

/** Nutri-Score does not apply to these categories (Config_off.pm). */
export const NUTRISCORE_EXEMPT_CATEGORIES = [
  'en:alcoholic-beverages',
  'en:baby-foods',
  'en:baby-milks',
  'en:chewing-gum',
  'en:food-additives',
  'en:dietary-supplements',
  'en:meal-replacements',
  'en:salts',
  'en:spices',
  'en:sugar-substitutes',
  'en:vinegars',
  'en:non-food-products',
] as const;

/** 2023: milks, dairy drinks and plant-based drinks are beverages. */
const BEVERAGE_CATEGORIES = [
  'en:beverages',
  'en:milks',
  'en:dairy-drinks',
  'en:drinkable-yogurts',
  'en:plant-based-milk-alternatives',
  'en:coffee-creamers',
];

/** Dehydrated or concentrated preparations are not scored as drinks as sold. */
const NOT_BEVERAGE_CATEGORIES = [
  'en:milk-powders',
  'en:dried-products-to-be-rehydrated',
  'en:instant-beverages',
  'en:soups',
];

const WATER_CATEGORIES = ['en:spring-waters'];
const NOT_WATER_CATEGORIES = ['en:flavored-waters', 'en:flavoured-waters'];

const CHEESE_CATEGORIES = ['en:cheeses'];
/** Excluded from the cheese category by Santé publique France. */
const NOT_CHEESE_CATEGORIES = [
  'en:quarks',
  'en:fromage-blanc',
  'en:plant-based-cheese-alternatives',
];

const FAT_CATEGORIES = ['en:fats', 'en:creams', 'en:nuts', 'en:seeds', 'en:nut-butters'];
const NOT_FAT_CATEGORIES = ['en:chestnuts'];

const RED_MEAT_CATEGORIES = ['en:beef', 'en:veal', 'en:pork', 'en:lamb-meat', 'en:horse-meat'];

function hasAny(tags: readonly string[], candidates: readonly string[]): boolean {
  return candidates.some((c) => tags.includes(c));
}

export function isNutriScoreExempt(categories: readonly string[]): boolean {
  return hasAny(categories, NUTRISCORE_EXEMPT_CATEGORIES);
}

export function isWaterProduct(categories: readonly string[]): boolean {
  return hasAny(categories, WATER_CATEGORIES) && !hasAny(categories, NOT_WATER_CATEGORIES);
}

export function isRedMeatProduct(categories: readonly string[]): boolean {
  return hasAny(categories, RED_MEAT_CATEGORIES);
}

export function detectCategory(categories: readonly string[]): ProductCategory {
  if (hasAny(categories, CHEESE_CATEGORIES) && !hasAny(categories, NOT_CHEESE_CATEGORIES)) {
    return 'cheese';
  }
  if (hasAny(categories, FAT_CATEGORIES) && !hasAny(categories, NOT_FAT_CATEGORIES)) {
    return 'fat';
  }
  if (
    (hasAny(categories, BEVERAGE_CATEGORIES) || isWaterProduct(categories)) &&
    !hasAny(categories, NOT_BEVERAGE_CATEGORIES)
  ) {
    return 'beverage';
  }
  return 'general';
}
