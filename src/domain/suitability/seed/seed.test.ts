import {
  conditionSchema,
  recommendationSchema,
  ruleSchema,
  type Product,
  type RuleExpression,
} from '@/types';

import { makeProduct } from '../../__testUtils__/makeProduct';
import { buildFacts } from '../../product/facts';
import { GENERAL_CONDITION_ID, evaluateCondition } from '../evaluate';
import { VERDICT_SEVERITY } from '../severity';

import { SEED_CONDITIONS, SEED_RECOMMENDATIONS, SEED_RULES } from './index';

const base = makeProduct();
const withNutriments = (n: Partial<Product['nutriments']>): Partial<Product> => ({
  nutriments: { ...base.nutriments, ...n },
});

/** Fact paths rules may use (typos in seed data would silently give SIN_DATOS). */
const KNOWN_FIELDS = new Set([
  ...Object.keys(base.nutriments).map((k) => `nutriments.${k}`),
  'nutriments.fruitsVegLegumesPct',
  'nutriScore.grade',
  'novaGroup',
  'allergens',
  'traces',
  'additives',
  'labels',
  'categories',
  'ingredientTags',
  'containsAlcohol',
  'containsCaffeine',
  'containsHydrogenatedFat',
]);

function fieldsOf(expression: RuleExpression): string[] {
  if ('all' in expression) return expression.all.flatMap(fieldsOf);
  if ('any' in expression) return expression.any.flatMap(fieldsOf);
  return [expression.field];
}

describe('seed catalog · data integrity', () => {
  it('validates against the zod schemas', () => {
    for (const c of SEED_CONDITIONS) expect(() => conditionSchema.parse(c)).not.toThrow();
    for (const r of SEED_RULES) expect(() => ruleSchema.parse(r)).not.toThrow();
    for (const r of SEED_RECOMMENDATIONS) expect(() => recommendationSchema.parse(r)).not.toThrow();
  });

  it('has unique ids', () => {
    for (const list of [SEED_CONDITIONS, SEED_RULES, SEED_RECOMMENDATIONS]) {
      const ids = list.map((x) => x.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it('contains the 12 selectable conditions of the prototype plus "general"', () => {
    expect(SEED_CONDITIONS.filter((c) => c.type === 'disease').map((c) => c.name)).toEqual([
      'Ansiedad crónica',
      'Cefalea',
      'Colesterol',
      'Diabetes',
      'Hipertensión',
    ]);
    expect(
      SEED_CONDITIONS.filter((c) => c.type !== 'disease' && c.type !== 'general'),
    ).toHaveLength(7);
    expect(SEED_CONDITIONS.some((c) => c.id === GENERAL_CONDITION_ID)).toBe(true);
  });

  it('links every rule to an existing condition and a recommendation of that condition', () => {
    const conditionIds = new Set(SEED_CONDITIONS.map((c) => c.id));
    for (const r of SEED_RULES) {
      expect(conditionIds.has(r.conditionId)).toBe(true);
      const recommendation = SEED_RECOMMENDATIONS.find((x) => x.id === r.recommendationId);
      expect(recommendation?.conditionId).toBe(r.conditionId);
    }
  });

  it('has 2 to 4 recommendations and at least one rule per condition', () => {
    for (const c of SEED_CONDITIONS) {
      const count = SEED_RECOMMENDATIONS.filter((r) => r.conditionId === c.id).length;
      expect([c.id, count >= 2 && count <= 4]).toEqual([c.id, true]);
      expect(SEED_RULES.some((r) => r.conditionId === c.id)).toBe(true);
    }
  });

  it('only uses known fact fields', () => {
    for (const r of SEED_RULES) {
      for (const field of [...fieldsOf(r.when), ...(r.unless ? fieldsOf(r.unless) : [])]) {
        expect([r.id, KNOWN_FIELDS.has(field)]).toEqual([r.id, true]);
      }
    }
  });
});

/** One product per seed rule that must trigger it (docs/REGLAS.md). */
const TRIGGERS: Record<string, Partial<Product>> = {
  'diabetes-azucar-alto': withNutriments({ sugars100g: 30 }),
  'diabetes-azucar-medio': withNutriments({ sugars100g: 10 }),
  'diabetes-nutriscore': { nutriScore: { grade: 'd', source: 'off' } },
  'colesterol-saturadas-alto': withNutriments({ saturatedFat100g: 6 }),
  'colesterol-grasas-trans': {
    ingredientsText: 'Harina, aceite de palma parcialmente hidrogenado',
  },
  'colesterol-saturadas-medio': withNutriments({ saturatedFat100g: 2 }),
  'colesterol-nutriscore': { nutriScore: { grade: 'e', source: 'calculated' } },
  'hipertension-sal-alta': withNutriments({ salt100g: 2 }),
  'hipertension-sal-media': withNutriments({ salt100g: 0.5 }),
  'hipertension-nutriscore': { nutriScore: { grade: 'd', source: 'off' } },
  'cefalea-alcohol': withNutriments({ alcohol100g: 5 }),
  'cefalea-glutamato': { additives: ['en:e621'] },
  'cefalea-aspartamo': { ingredientsText: 'Agua, edulcorante: aspartamo' },
  'cefalea-cafeina': { ingredientTags: ['en:water', 'en:caffeine'] },
  'ansiedad-alcohol': { categories: ['en:beverages', 'en:alcoholic-beverages'] },
  'ansiedad-cafeina': { categories: ['en:energy-drinks'] },
  'ansiedad-azucar': withNutriments({ sugars100g: 30 }),
  'alergia-leche-alergeno': { allergens: ['en:milk'] },
  'alergia-leche-trazas': { traces: ['en:milk'] },
  'alergia-huevo-alergeno': { allergens: ['en:eggs'] },
  'alergia-huevo-trazas': { traces: ['en:eggs'] },
  'alergia-marisco-pescado-alergeno': { allergens: ['en:crustaceans'] },
  'alergia-marisco-pescado-trazas': { traces: ['en:molluscs'] },
  'alergia-frutos-secos-alergeno': { allergens: ['en:sesame-seeds'] },
  'alergia-frutos-secos-trazas': { traces: ['en:peanuts'] },
  'alergia-verduras-frutas-alergeno': { allergens: ['en:celery'] },
  'alergia-verduras-frutas-trazas': { traces: ['en:mustard'] },
  'gluten-alergeno': { allergens: ['en:gluten'] },
  'gluten-trazas': { traces: ['en:gluten'] },
  'lactosa-alergeno': { allergens: ['en:milk'] },
  'lactosa-trazas': { traces: ['en:milk'] },
  'general-ultraprocesado': { novaGroup: 4 },
};

describe('seed rules · behaviour', () => {
  it('has a trigger case for every seed rule', () => {
    expect(Object.keys(TRIGGERS).sort()).toEqual(SEED_RULES.map((r) => r.id).sort());
  });

  it.each(SEED_RULES.map((r) => [r.id, r] as const))('%s triggers on its case', (_id, rule) => {
    const product = makeProduct(TRIGGERS[rule.id]);
    const result = evaluateCondition(rule.conditionId, SEED_RULES, buildFacts(product));
    expect(result.ruleIds).toContain(rule.id);
    expect(result.reasons).toContain(rule.reason);
    expect(VERDICT_SEVERITY[result.verdict]).toBeGreaterThanOrEqual(VERDICT_SEVERITY[rule.verdict]);
  });

  it.each(SEED_CONDITIONS.map((c) => c.id))('%s is APTO for a clean, fully known product', (id) => {
    expect(evaluateCondition(id, SEED_RULES, buildFacts(base)).verdict).toBe('APTO');
  });

  it('answers SIN_DATOS (never APTO) when the product has no data', () => {
    const unknown = makeProduct({
      nutriments: {},
      ingredientsText: undefined,
      ingredientTags: [],
      allergens: undefined,
      traces: undefined,
      additives: undefined,
      novaGroup: undefined,
      nutriScore: { source: 'off' },
    });
    for (const c of SEED_CONDITIONS.filter((x) => x.id !== GENERAL_CONDITION_ID)) {
      expect([c.id, evaluateCondition(c.id, SEED_RULES, buildFacts(unknown)).verdict]).toEqual([
        c.id,
        'SIN_DATOS',
      ]);
    }
  });

  it('respects the gluten-free label exception', () => {
    const product = makeProduct({ allergens: ['en:gluten'], labels: ['en:no-gluten'] });
    expect(evaluateCondition('gluten', SEED_RULES, buildFacts(product)).verdict).toBe('APTO');
  });

  it('respects the lactose-free label exception', () => {
    const product = makeProduct({ allergens: ['en:milk'], labels: ['en:no-lactose'] });
    expect(evaluateCondition('lactosa', SEED_RULES, buildFacts(product)).verdict).toBe('APTO');
    expect(evaluateCondition('alergia-leche', SEED_RULES, buildFacts(product)).verdict).toBe(
      'NO_RECOMENDADO',
    );
  });
});
