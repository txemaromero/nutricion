import { z } from 'zod';

import { barcodeSchema, nutriScoreGradeSchema, nutriScoreSourceSchema } from './product';
import { verdictSchema } from './verdict';

/** users/{uid}/history/{barcode}: minimal copy of the product and its evaluation. */
export const historyEntrySchema = z.object({
  barcode: barcodeSchema,
  productName: z.string().min(1),
  brand: z.string().optional(),
  imageUrl: z.string().url().optional(),
  nutriScoreGrade: nutriScoreGradeSchema.nullable(),
  nutriScoreSource: nutriScoreSourceSchema.nullable(),
  globalVerdict: verdictSchema,
  verdicts: z.record(z.string(), verdictSchema),
  conditionIdsAtScan: z.array(z.string()),
  scannedAt: z.date(),
  count: z.number().int().min(1),
});
export type HistoryEntry = z.infer<typeof historyEntrySchema>;

/** What a scan writes; scannedAt and count are set by the repository. */
export type HistoryWrite = Omit<HistoryEntry, 'scannedAt' | 'count'>;
