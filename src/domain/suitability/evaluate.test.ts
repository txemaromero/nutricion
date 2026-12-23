import type { Rule } from '@/types';

import { makeProduct } from '../__testUtils__/makeProduct';
import { buildFacts } from '../product/facts';

import {
  GENERAL_CONDITION_ID,
  evaluateCondition,
  evaluateRule,
  evaluateSuitability,
} from './evaluate';
import { SEED_RULES } from './seed';
import { compareVerdicts, worstVerdict } from './severity';

const rule = (overrides: Partial<Rule>): Rule => ({
  id: 'r',
  conditionId: 'diabetes',
  verdict: 'PRECAUCION',
  when: { field: 'nutriments.sugars100g', op: '>', value: 5 },
  reason: 'Razón',
  active: true,
  version: 1,
  ...overrides,
});

const sugarsHigh = rule({
  id: 'sugar-high',
  verdict: 'NO_RECOMENDADO',
  when: { field: 'nutriments.sugars100g', op: '>', value: 22.5 },
  reason: 'Azúcar alto',
  recommendationId: 'rec-sugar',
});
const sugarsMedium = rule({
  id: 'sugar-medium',
  reason: 'Azúcar medio',
  recommendationId: 'rec-sugar',
});

describe('severity', () => {
  it('orders NO_RECOMENDADO > PRECAUCION > SIN_DATOS > APTO', () => {
    expect(worstVerdict(['APTO', 'SIN_DATOS'])).toBe('SIN_DATOS');
    expect(worstVerdict(['SIN_DATOS', 'PRECAUCION'])).toBe('PRECAUCION');
    expect(worstVerdict(['PRECAUCION', 'NO_RECOMENDADO', 'APTO'])).toBe('NO_RECOMENDADO');
    expect(worstVerdict([])).toBe('APTO');
    expect(compareVerdicts('APTO', 'APTO')).toBe(0);
  });
});

describe('evaluateRule', () => {
  const facts = (overrides = {}) => buildFacts(makeProduct(overrides));

  it('triggers when the condition holds', () => {
    expect(evaluateRule(sugarsMedium, facts({ nutriments: { sugars100g: 10 } }))).toMatchObject({
      status: 'triggered',
      verdict: 'PRECAUCION',
    });
  });

  it('passes when the condition does not hold', () => {
    expect(evaluateRule(sugarsMedium, facts()).status).toBe('passed');
  });

  it('is missing (SIN_DATOS), never APTO, when data is unknown', () => {
    expect(evaluateRule(sugarsMedium, facts({ nutriments: {} }))).toEqual({
      ruleId: 'sugar-medium',
      status: 'missing',
      missing: ['nutriments.sugars100g'],
      bounded: [],
    });
  });

  it('does not trigger when the "unless" exception holds', () => {
    const glutenRule = rule({
      id: 'gluten',
      verdict: 'NO_RECOMENDADO',
      when: { field: 'allergens', op: 'includesAny', value: ['en:gluten'] },
      unless: { field: 'labels', op: 'includesAny', value: ['en:no-gluten'] },
    });
    expect(
      evaluateRule(glutenRule, facts({ allergens: ['en:gluten'], labels: ['en:no-gluten'] }))
        .status,
    ).toBe('passed');
    expect(evaluateRule(glutenRule, facts({ allergens: ['en:gluten'] })).status).toBe('triggered');
  });

  it('keeps the rule when the exception cannot be checked (conservative)', () => {
    const r = rule({
      when: { field: 'nutriments.sugars100g', op: '>', value: 0 },
      unless: { field: 'novaGroup', op: '==', value: 1 },
    });
    expect(evaluateRule(r, facts({ novaGroup: undefined })).status).toBe('triggered');
  });
});

describe('evaluateCondition', () => {
  it('returns the worst triggered verdict with all reasons, most severe first', () => {
    const facts = buildFacts(makeProduct({ nutriments: { sugars100g: 30 } }));
    expect(evaluateCondition('diabetes', [sugarsMedium, sugarsHigh], facts)).toEqual({
      conditionId: 'diabetes',
      verdict: 'NO_RECOMENDADO',
      reasons: ['Azúcar alto', 'Azúcar medio'],
      ruleIds: ['sugar-high', 'sugar-medium'],
      recommendationIds: ['rec-sugar'],
      missingFields: [],
      boundedFields: [],
    });
  });

  it('is APTO when every rule passes with known data', () => {
    const facts = buildFacts(makeProduct());
    expect(evaluateCondition('diabetes', [sugarsMedium, sugarsHigh], facts).verdict).toBe('APTO');
  });

  it('is SIN_DATOS when nothing triggers but some data is missing', () => {
    const facts = buildFacts(makeProduct({ nutriments: {} }));
    const result = evaluateCondition('diabetes', [sugarsMedium, sugarsHigh], facts);
    expect(result.verdict).toBe('SIN_DATOS');
    expect(result.missingFields).toEqual(['nutriments.sugars100g']);
  });

  it('still reports a triggered verdict when other rules lack data', () => {
    const salty = rule({
      id: 'salt',
      when: { field: 'nutriments.salt100g', op: '>', value: 0.3 },
      verdict: 'PRECAUCION',
    });
    const facts = buildFacts(makeProduct({ nutriments: { salt100g: 1 } }));
    const result = evaluateCondition('diabetes', [sugarsHigh, salty], facts);
    expect(result.verdict).toBe('PRECAUCION');
    expect(result.missingFields).toEqual(['nutriments.sugars100g']);
  });

  it('is SIN_DATOS for a condition without rules', () => {
    expect(evaluateCondition('unknown', [sugarsHigh], buildFacts(makeProduct())).verdict).toBe(
      'SIN_DATOS',
    );
  });

  it('ignores inactive rules and rules of other conditions', () => {
    const facts = buildFacts(makeProduct({ nutriments: { sugars100g: 30 } }));
    const inactive = { ...sugarsHigh, active: false };
    const other = { ...sugarsHigh, conditionId: 'colesterol' };
    expect(evaluateCondition('diabetes', [inactive, other, sugarsMedium], facts).verdict).toBe(
      'PRECAUCION',
    );
  });
});

describe('evaluateSuitability', () => {
  const general = rule({
    id: 'nova4',
    conditionId: GENERAL_CONDITION_ID,
    when: {
      all: [
        { field: 'novaGroup', op: 'exists' },
        { field: 'novaGroup', op: '==', value: 4 },
      ],
    },
  });
  const rules = [sugarsHigh, sugarsMedium, general];

  it('always adds the general condition, once, at the end', () => {
    const { results } = evaluateSuitability(
      makeProduct(),
      ['diabetes', 'general', 'diabetes'],
      rules,
    );
    expect(results.map((r) => r.conditionId)).toEqual(['diabetes', 'general']);
  });

  it('can skip the general condition', () => {
    const { results } = evaluateSuitability(makeProduct(), ['diabetes'], rules, {
      includeGeneral: false,
    });
    expect(results.map((r) => r.conditionId)).toEqual(['diabetes']);
  });

  it('computes the global verdict as the worst of all conditions', () => {
    const product = makeProduct({ novaGroup: 4, nutriments: { sugars100g: 3 } });
    const result = evaluateSuitability(product, ['diabetes'], rules);
    expect(result.results.map((r) => r.verdict)).toEqual(['APTO', 'PRECAUCION']);
    expect(result.globalVerdict).toBe('PRECAUCION');
  });

  it('is APTO for a user without conditions and a clean product', () => {
    expect(evaluateSuitability(makeProduct(), [], rules).globalVerdict).toBe('APTO');
  });

  it('does not report SIN_DATOS for the general condition when NOVA is unknown', () => {
    expect(
      evaluateSuitability(makeProduct({ novaGroup: undefined }), [], rules).globalVerdict,
    ).toBe('APTO');
  });
});

describe('evaluateSuitability · deduced data (fewer "Sin datos")', () => {
  const evaluate = (overrides: Parameters<typeof makeProduct>[0], conditions: string[]) =>
    evaluateSuitability(makeProduct(overrides), conditions, SEED_RULES, { includeGeneral: false });

  it('evaluates plain water without sugar or fat data', () => {
    const water = evaluate(
      {
        nutriments: { salt100g: 0.0004 },
        isWater: true,
        nutriScore: { grade: 'a', source: 'off' },
      },
      ['diabetes', 'colesterol', 'hipertension'],
    );
    expect(water.results.map((r) => [r.conditionId, r.verdict])).toEqual([
      ['diabetes', 'APTO'],
      ['colesterol', 'APTO'],
      ['hipertension', 'APTO'],
    ]);
    expect(water.deductions.map((d) => d.reason)).toContain('water');
  });

  it('decides with the total when the part is unknown, and explains it', () => {
    const lowFat = evaluate(
      {
        nutriments: { fat100g: 1, salt100g: 0.1 },
        ingredientsText: 'Agua, avena',
        nutriScore: { grade: 'a', source: 'off' },
      },
      ['colesterol'],
    );
    expect(lowFat.results[0]).toMatchObject({
      verdict: 'APTO',
      boundedFields: ['nutriments.saturatedFat100g'],
    });
    expect(lowFat.deductions).toEqual([
      { field: 'nutriments.saturatedFat100g', kind: 'max', value: 1, reason: 'fatTotal' },
    ]);
  });

  it('keeps "Sin datos" when the total does not settle the rule', () => {
    const result = evaluate(
      { nutriments: { carbohydrates100g: 30 }, nutriScore: { grade: 'b', source: 'off' } },
      ['diabetes'],
    );
    expect(result.results[0]?.verdict).toBe('SIN_DATOS');
    // "sugars > 22.5" could still be true with 30 g of carbohydrates.
    expect(result.results[0]?.missingFields).toContain('nutriments.sugars100g');
  });
});
