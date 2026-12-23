import { z } from 'zod';

import { t } from '@/i18n';
import type { CompletionWrite, ProductCompletion } from '@/types';

import { amount, parseDecimal } from './productForm';

/** What the packaging says about allergens or traces. */
export type DeclaredMode = 'unknown' | 'none' | 'some';

export type CompletionForm = {
  sugars: string;
  saturatedFat: string;
  salt: string;
  ingredientsText: string;
  allergensMode: DeclaredMode;
  allergens: string[];
  tracesMode: DeclaredMode;
  traces: string[];
};

/**
 * Form of «Completar datos» (D-27). Allergens and traces need an explicit
 * answer: an unanswered question must stay unknown, never become "none"
 * (that would turn a missing datum into a false "Apto" for an allergy).
 */
export const completionFormSchema = (): z.ZodType<CompletionForm, CompletionForm> =>
  z
    .object({
      sugars: amount(100),
      saturatedFat: amount(100),
      salt: amount(100),
      ingredientsText: z.string().max(2000),
      allergensMode: z.enum(['unknown', 'none', 'some']),
      allergens: z.array(z.string()),
      tracesMode: z.enum(['unknown', 'none', 'some']),
      traces: z.array(z.string()),
    })
    .refine((v) => v.allergensMode !== 'some' || v.allergens.length > 0, {
      path: ['allergens'],
      error: t('completeData.pickOne'),
    })
    .refine((v) => v.tracesMode !== 'some' || v.traces.length > 0, {
      path: ['traces'],
      error: t('completeData.pickOne'),
    })
    .refine((v) => hasAnyData(toCompletionWrite('00000000', v)), {
      path: ['root'],
      error: t('completeData.atLeastOne'),
    });

/** Something besides the barcode and an empty nutriments object. */
function hasAnyData(write: CompletionWrite): boolean {
  return Object.keys(write.nutriments).length > 0 || Object.keys(write).length > 2;
}

const declared = (mode: DeclaredMode, tags: string[]) =>
  mode === 'none' ? [] : mode === 'some' ? [...new Set(tags)] : undefined;

/** Form → document. Only what the user filled in; the rest stays unknown. */
export function toCompletionWrite(barcode: string, v: CompletionForm): CompletionWrite {
  const number = (text: string) => {
    const n = parseDecimal(text);
    return n === undefined || Number.isNaN(n) ? undefined : n;
  };
  const nutriments: CompletionWrite['nutriments'] = {};
  const sugars = number(v.sugars);
  const saturatedFat = number(v.saturatedFat);
  const salt = number(v.salt);
  if (sugars !== undefined) nutriments.sugars100g = sugars;
  if (saturatedFat !== undefined) nutriments.saturatedFat100g = saturatedFat;
  if (salt !== undefined) nutriments.salt100g = salt;

  const allergens = declared(v.allergensMode, v.allergens);
  const traces = declared(v.tracesMode, v.traces);
  const ingredientsText = v.ingredientsText.trim();
  return {
    barcode,
    nutriments,
    ...(ingredientsText !== '' && { ingredientsText }),
    ...(allergens !== undefined && { allergens }),
    ...(traces !== undefined && { traces }),
  };
}

const modeOf = (tags: string[] | undefined): DeclaredMode =>
  tags === undefined ? 'unknown' : tags.length === 0 ? 'none' : 'some';

const text = (n: number | undefined) => (n === undefined ? '' : String(n).replace('.', ','));

/** Document → form, to edit what the user already saved. */
export function completionToForm(completion: ProductCompletion | undefined): CompletionForm {
  return {
    sugars: text(completion?.nutriments.sugars100g),
    saturatedFat: text(completion?.nutriments.saturatedFat100g),
    salt: text(completion?.nutriments.salt100g),
    ingredientsText: completion?.ingredientsText ?? '',
    allergensMode: modeOf(completion?.allergens),
    allergens: completion?.allergens ?? [],
    tracesMode: modeOf(completion?.traces),
    traces: completion?.traces ?? [],
  };
}
