import { z } from 'zod';

/**
 * Internal product model, independent of Open Food Facts. Extends the first
 * data model with what the rules and the Nutri-Score 2023 need
 * (ingredient tags, categories, alcohol, trans fat, sweeteners, water/red-meat
 * flags). See docs/DECISIONES.md.
 */

export const BARCODE_REGEX = /^\d{8,14}$/;
export const barcodeSchema = z.string().regex(BARCODE_REGEX);

export const productCategorySchema = z.enum(['general', 'beverage', 'cheese', 'fat']);
export type ProductCategory = z.infer<typeof productCategorySchema>;

export const nutriScoreGradeSchema = z.enum(['a', 'b', 'c', 'd', 'e']);
export type NutriScoreGrade = z.infer<typeof nutriScoreGradeSchema>;

const amount = z.number().finite().nonnegative();

/** Values per 100 g (or 100 ml). Every value is optional: missing means unknown. */
export const nutrimentsSchema = z.object({
  energyKcal100g: amount.optional(),
  energyKj100g: amount.optional(),
  fat100g: amount.optional(),
  saturatedFat100g: amount.optional(),
  /** Total carbohydrates: an upper bound for sugars when these are unknown. */
  carbohydrates100g: amount.optional(),
  sugars100g: amount.optional(),
  salt100g: amount.optional(),
  fiber100g: amount.optional(),
  proteins100g: amount.optional(),
  fruitsVegLegumesPct: z.number().finite().min(0).max(100).optional(),
  /** % vol, as reported by Open Food Facts. */
  alcohol100g: amount.optional(),
  transFat100g: amount.optional(),
});
export type Nutriments = z.infer<typeof nutrimentsSchema>;

export const nutriScoreSourceSchema = z.enum(['off', 'calculated']);
export type NutriScoreSource = z.infer<typeof nutriScoreSourceSchema>;

export const productNutriScoreSchema = z.object({
  grade: nutriScoreGradeSchema.optional(),
  score: z.number().finite().optional(),
  source: nutriScoreSourceSchema,
  /** Category exempt from Nutri-Score (alcoholic drinks, spices…). */
  notApplicable: z.boolean().optional(),
});
export type ProductNutriScore = z.infer<typeof productNutriScoreSchema>;

export const productSourceSchema = z.enum(['off', 'user']);
export type ProductSource = z.infer<typeof productSourceSchema>;

const tags = z.array(z.string());

export const productSchema = z.object({
  barcode: barcodeSchema,
  name: z.string().min(1),
  brand: z.string().optional(),
  quantity: z.string().optional(),
  imageUrl: z.string().url().optional(),
  ingredientsText: z.string().optional(),
  nutriments: nutrimentsSchema,
  /** `undefined` = unknown (no ingredient data); `[]` = known to contain none. */
  allergens: tags.optional(),
  traces: tags.optional(),
  additives: tags.optional(),
  labels: tags,
  ingredientTags: tags,
  categories: tags,
  novaGroup: z.number().int().min(1).max(4).optional(),
  category: productCategorySchema,
  isWater: z.boolean().optional(),
  isRedMeat: z.boolean().optional(),
  /** Number of non-nutritive sweeteners (Nutri-Score 2023, beverages). */
  nonNutritiveSweeteners: z.number().int().nonnegative().optional(),
  nutriScore: productNutriScoreSchema,
  source: productSourceSchema,
  createdBy: z.string().optional(),
});
export type Product = z.infer<typeof productSchema>;

/** products/{barcode}: cached or user-registered product with metadata. */
export const storedProductSchema = productSchema.extend({
  fetchedAt: z.date(),
  updatedAt: z.date(),
});
export type StoredProduct = z.infer<typeof storedProductSchema>;

/** Open Food Facts products in the cache are refreshed after 30 days. */
export const PRODUCT_CACHE_TTL_DAYS = 30;

/**
 * Answer of the `lookupProduct` Cloud Function, validated by the app before
 * use (same contract as LookupResponse in src/domain/product/serverLookup.ts).
 */
export const lookupResponseSchema = z.discriminatedUnion('status', [
  z.object({
    status: z.literal('found'),
    source: z.enum(['off', 'cache', 'user']),
    product: productSchema,
  }),
  z.object({ status: z.literal('not_found') }),
]);

/** Allergen or trace tags as Open Food Facts writes them ("en:gluten"). */
export const allergenTagsSchema = z.array(z.string().regex(/^en:[a-z0-9-]+$/)).max(20);

/** Labels the registration form can tick (exceptions of the gluten/lactose rules). */
export const USER_PRODUCT_LABELS = ['en:no-gluten', 'en:no-lactose'] as const;

const typed = (max: number) => z.number().finite().nonnegative().max(max).optional();

const partWithinTotal = (part: number | undefined, total: number | undefined) =>
  part === undefined || total === undefined || part <= total;

/**
 * What the registration form sends to the `registerProduct` Cloud Function
 * (docs/DECISIONES.md D-28): the data typed by the user, never a finished
 * product. The server builds the product and its Nutri-Score itself, with the
 * same limits as the form (src/utils/productForm.ts).
 */
export const userProductInputSchema = z
  .object({
    barcode: barcodeSchema,
    name: z
      .string()
      .max(200)
      .refine((name) => name.trim().length > 0),
    brand: z.string().max(200).optional(),
    quantity: z.string().max(100).optional(),
    imageUrl: z.string().url().max(2048).optional(),
    ingredientsText: z.string().max(5000).optional(),
    allergens: allergenTagsSchema,
    traces: allergenTagsSchema,
    labels: z.array(z.enum(USER_PRODUCT_LABELS)).max(USER_PRODUCT_LABELS.length),
    category: productCategorySchema,
    nonNutritiveSweeteners: z.boolean().optional(),
    nutriments: z
      .object({
        energyKcal100g: typed(900),
        energyKj100g: typed(3800),
        fat100g: typed(100),
        saturatedFat100g: typed(100),
        carbohydrates100g: typed(100),
        sugars100g: typed(100),
        salt100g: typed(100),
        fiber100g: typed(100),
        proteins100g: typed(100),
        fruitsVegLegumesPct: typed(100),
      })
      .strict()
      .refine((n) => partWithinTotal(n.saturatedFat100g, n.fat100g))
      .refine((n) => partWithinTotal(n.sugars100g, n.carbohydrates100g)),
  })
  .strict();

/**
 * Answer of the `registerProduct` Cloud Function: the product was created, or
 * the barcode already had one (in the cache or in Open Food Facts), which is
 * returned instead of the user's data.
 */
export const registerResponseSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('created'), product: productSchema }),
  z.object({
    status: z.literal('exists'),
    source: z.enum(['off', 'cache', 'user']),
    product: productSchema,
  }),
]);
