import { z } from 'zod';

import { allergenTagsSchema as allergenTags, barcodeSchema } from './product';

const amount = z.number().finite().nonnegative().max(100);

/**
 * users/{uid}/completions/{barcode}: data a user copied from the packaging
 * for a product with missing data (docs/DECISIONES.md D-27). Private: it only
 * changes that user's evaluations, never the shared product cache.
 * For allergens and traces, [] means "the packaging declares none".
 */
export const productCompletionSchema = z.object({
  barcode: barcodeSchema,
  nutriments: z
    .object({
      sugars100g: amount.optional(),
      saturatedFat100g: amount.optional(),
      salt100g: amount.optional(),
    })
    .strict(),
  allergens: allergenTags.optional(),
  traces: allergenTags.optional(),
  ingredientsText: z.string().trim().min(1).max(2000).optional(),
  updatedAt: z.date(),
});
export type ProductCompletion = z.infer<typeof productCompletionSchema>;

/** What the user writes (updatedAt is set by the server). */
export type CompletionWrite = Omit<ProductCompletion, 'updatedAt'>;
