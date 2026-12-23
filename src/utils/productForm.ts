import { z } from 'zod';

import type { UserProductInput } from '@/domain/product/userProduct';
import { t } from '@/i18n';
import { productCategorySchema, type Nutriments } from '@/types';

import { nameField } from './validation';

/** "12,5" or "12.5" → 12.5; "" → undefined; anything else → NaN. */
export function parseDecimal(value: string): number | undefined {
  const text = value.trim().replace(',', '.');
  if (text === '') return undefined;
  return /^\d+(\.\d+)?$/.test(text) ? Number(text) : Number.NaN;
}

/** Optional decimal field ("12,5") between 0 and `max`; empty means unknown. */
export const amount = (max: number) =>
  z
    .string()
    .refine((v) => !Number.isNaN(parseDecimal(v)), { error: t('registerProduct.invalidNumber') })
    .refine(
      (v) => {
        const n = parseDecimal(v);
        // Not-a-number is reported by the previous check only.
        return n === undefined || Number.isNaN(n) || n <= max;
      },
      { error: t('registerProduct.maxValue', { max }) },
    );

/** A part (saturated fat, sugars) cannot exceed its total; checked only with two numbers. */
function partWithinTotal(part: string, total: string): boolean {
  const p = parseDecimal(part);
  const tot = parseDecimal(total);
  if (p === undefined || tot === undefined || Number.isNaN(p) || Number.isNaN(tot)) return true;
  return p <= tot;
}

export const registerProductSchema = () =>
  z
    .object({
      name: nameField(200),
      brand: z.string().max(200),
      quantity: z.string().max(100),
      ingredientsText: z.string().max(5000),
      allergens: z.array(z.string()),
      traces: z.array(z.string()),
      noGluten: z.boolean(),
      noLactose: z.boolean(),
      category: productCategorySchema,
      sweeteners: z.boolean(),
      energyKcal: amount(900),
      energyKj: amount(3800),
      fat: amount(100),
      saturatedFat: amount(100),
      carbohydrates: amount(100),
      sugars: amount(100),
      salt: amount(100),
      fiber: amount(100),
      proteins: amount(100),
      fruitsVegLegumes: amount(100),
    })
    .refine((v) => partWithinTotal(v.saturatedFat, v.fat), {
      path: ['saturatedFat'],
      error: t('registerProduct.saturatedOverFat'),
    })
    .refine((v) => partWithinTotal(v.sugars, v.carbohydrates), {
      path: ['sugars'],
      error: t('registerProduct.sugarsOverCarbohydrates'),
    });

export type RegisterProductForm = z.infer<ReturnType<typeof registerProductSchema>>;

export const EMPTY_PRODUCT_FORM: RegisterProductForm = {
  name: '',
  brand: '',
  quantity: '',
  ingredientsText: '',
  allergens: [],
  traces: [],
  noGluten: false,
  noLactose: false,
  category: 'general',
  sweeteners: false,
  energyKcal: '',
  energyKj: '',
  fat: '',
  saturatedFat: '',
  carbohydrates: '',
  sugars: '',
  salt: '',
  fiber: '',
  proteins: '',
  fruitsVegLegumes: '',
};

/** Only valid numbers end up in the product (invalid ones are caught by the schema). */
function num(value: string): number | undefined {
  const n = parseDecimal(value);
  return n === undefined || Number.isNaN(n) ? undefined : n;
}

export function formToNutriments(v: RegisterProductForm): Nutriments {
  return {
    energyKcal100g: num(v.energyKcal),
    energyKj100g: num(v.energyKj),
    fat100g: num(v.fat),
    saturatedFat100g: num(v.saturatedFat),
    carbohydrates100g: num(v.carbohydrates),
    sugars100g: num(v.sugars),
    salt100g: num(v.salt),
    fiber100g: num(v.fiber),
    proteins100g: num(v.proteins),
    fruitsVegLegumesPct: num(v.fruitsVegLegumes),
  };
}

export function formToUserProduct(
  barcode: string,
  v: RegisterProductForm,
  imageUrl?: string,
): UserProductInput {
  return {
    barcode,
    name: v.name,
    brand: v.brand,
    quantity: v.quantity,
    ...(imageUrl !== undefined && { imageUrl }),
    ingredientsText: v.ingredientsText,
    allergens: v.allergens,
    traces: v.traces,
    labels: [...(v.noGluten ? ['en:no-gluten'] : []), ...(v.noLactose ? ['en:no-lactose'] : [])],
    category: v.category,
    nonNutritiveSweeteners: v.category === 'beverage' ? v.sweeteners : undefined,
    nutriments: formToNutriments(v),
  };
}

/** EU mandatory allergens (Regulation 1169/2011, annex II), as OFF tags. */
export const EU_ALLERGENS = [
  'en:gluten',
  'en:crustaceans',
  'en:eggs',
  'en:fish',
  'en:peanuts',
  'en:soybeans',
  'en:milk',
  'en:nuts',
  'en:celery',
  'en:mustard',
  'en:sesame-seeds',
  'en:sulphur-dioxide-and-sulphites',
  'en:lupin',
  'en:molluscs',
] as const;
