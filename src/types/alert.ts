import { z } from 'zod';

/** The three kinds of AESAN alert pages (D-33). */
export const alertCategorySchema = z.enum(['general', 'allergy', 'supplements']);
export type AlertCategory = z.infer<typeof alertCategorySchema>;

/** A new alert, more information on an earlier one, or its withdrawal. */
export const alertKindSchema = z.enum(['alert', 'update', 'withdrawal']);
export type AlertKind = z.infer<typeof alertKindSchema>;

const text = (max: number) => z.string().min(1).max(max);

/** A product named by an alert, with the data as AESAN publishes it. */
export const alertProductSchema = z.object({
  name: text(300).optional(),
  brand: text(200).optional(),
  lots: text(500).optional(),
  bestBefore: text(300).optional(),
  format: text(300).optional(),
});
export type AlertProduct = z.infer<typeof alertProductSchema>;

/**
 * foodAlerts/{id}: a public AESAN food alert, copied by the syncFoodAlerts
 * Cloud Function (D-33). Texts are kept as AESAN wrote them: its reuse terms
 * forbid distorting them and ask to cite the source and the update date.
 */
export const foodAlertSchema = z.object({
  /** AESAN's page id, e.g. "2026_89" or "2026_87_ampliacion". */
  id: z.string().regex(/^\d{4}_\d+(_[a-z0-9]+)*$/),
  url: z.string().url(),
  title: text(500),
  publishedAt: z.date(),
  category: alertCategorySchema,
  kind: alertKindSchema,
  /** Open Food Facts allergen tags an allergy alert is about ([] otherwise). */
  allergens: z.array(z.string()).max(20),
  summary: z.string().max(5000),
  products: z.array(alertProductSchema).max(50),
  distribution: z.string().max(1000).optional(),
  /** When it was copied from AESAN: the update date its reuse terms ask to show. */
  fetchedAt: z.date(),
});
export type FoodAlert = z.infer<typeof foodAlertSchema>;

/** What the function writes (fetchedAt is set by the server). */
export type FoodAlertWrite = Omit<FoodAlert, 'fetchedAt'>;
