import type { Product, ProductCompletion, Rule } from '@/types';

import { evaluateSuitability } from '../suitability/evaluate';

/**
 * Data the user can copy from the packaging, by the rule field it settles
 * (D-27). NOVA and the Nutri-Score are not on every packaging, so they are
 * never asked for.
 */
export type CompletionField =
  'sugars' | 'saturatedFat' | 'salt' | 'allergens' | 'traces' | 'ingredients';

const FIELD_FOR: Record<string, CompletionField> = {
  'nutriments.sugars100g': 'sugars',
  'nutriments.saturatedFat100g': 'saturatedFat',
  'nutriments.salt100g': 'salt',
  allergens: 'allergens',
  traces: 'traces',
  // Read from the ingredient list.
  containsAlcohol: 'ingredients',
  containsCaffeine: 'ingredients',
  containsHydrogenatedFat: 'ingredients',
  additives: 'ingredients',
};

const ORDER: CompletionField[] = [
  'sugars',
  'saturatedFat',
  'salt',
  'ingredients',
  'allergens',
  'traces',
];

/** What to ask for, given the fields an evaluation was missing. */
export function completionFieldsFor(missingFields: readonly string[]): CompletionField[] {
  const wanted = new Set(missingFields.map((f) => FIELD_FOR[f]).filter((f) => f !== undefined));
  return ORDER.filter((f) => wanted.has(f));
}

/**
 * The product as the user's evaluation sees it: the user's data fills in
 * what the product lacks and never replaces what it states. `completed`
 * lists the fields filled in, so the detail can say so.
 */
export function applyCompletion(
  product: Product,
  completion: ProductCompletion | undefined,
): { product: Product; completed: CompletionField[] } {
  if (!completion) return { product, completed: [] };
  const completed: CompletionField[] = [];
  const nutriments = { ...product.nutriments };
  const fill = (key: 'sugars100g' | 'saturatedFat100g' | 'salt100g', field: CompletionField) => {
    const value = completion.nutriments[key];
    if (value !== undefined && nutriments[key] === undefined) {
      nutriments[key] = value;
      completed.push(field);
    }
  };
  fill('sugars100g', 'sugars');
  fill('saturatedFat100g', 'saturatedFat');
  fill('salt100g', 'salt');

  const result: Product = { ...product, nutriments };
  if (completion.ingredientsText !== undefined && product.ingredientsText === undefined) {
    result.ingredientsText = completion.ingredientsText;
    completed.push('ingredients');
  }
  if (completion.allergens !== undefined && product.allergens === undefined) {
    result.allergens = completion.allergens;
    completed.push('allergens');
  }
  if (completion.traces !== undefined && product.traces === undefined) {
    result.traces = completion.traces;
    completed.push('traces');
  }
  return { product: completed.length > 0 ? result : product, completed };
}

/** Fields a saved completion fills, so they can be edited later. */
function fieldsIn(completion: ProductCompletion): CompletionField[] {
  const fields: CompletionField[] = [];
  if (completion.nutriments.sugars100g !== undefined) fields.push('sugars');
  if (completion.nutriments.saturatedFat100g !== undefined) fields.push('saturatedFat');
  if (completion.nutriments.salt100g !== undefined) fields.push('salt');
  if (completion.ingredientsText !== undefined) fields.push('ingredients');
  if (completion.allergens !== undefined) fields.push('allergens');
  if (completion.traces !== undefined) fields.push('traces');
  return fields;
}

/**
 * What «Completar datos» asks for: the packaging data behind every "Sin datos"
 * of the product as it is, plus whatever the user already saved.
 */
export function fieldsToComplete(
  product: Product,
  conditionIds: readonly string[],
  rules: readonly Rule[],
  saved?: ProductCompletion,
): CompletionField[] {
  const missing = evaluateSuitability(product, conditionIds, rules)
    .results.filter((r) => r.verdict === 'SIN_DATOS')
    .flatMap((r) => r.missingFields);
  const fields = new Set([...completionFieldsFor(missing), ...(saved ? fieldsIn(saved) : [])]);
  return ORDER.filter((f) => fields.has(f));
}
