import type { RuleExpression } from '@/types';

import { evaluateExpression, getField } from './expression';

const facts = {
  nutriments: { sugars100g: 10, salt100g: 0 },
  nutriScore: { grade: 'd' },
  allergens: ['en:milk', 'en:nuts'],
  labels: [],
  containsCaffeine: false,
  nullable: null,
};

const evalValue = (e: RuleExpression) => evaluateExpression(e, facts).value;

describe('getField', () => {
  it('reads nested dot paths', () => {
    expect(getField(facts, 'nutriments.sugars100g')).toBe(10);
    expect(getField(facts, 'nutriScore.grade')).toBe('d');
  });

  it('returns undefined for unknown or non-object paths', () => {
    expect(getField(facts, 'nutriments.fat100g')).toBeUndefined();
    expect(getField(facts, 'nutriments.sugars100g.x')).toBeUndefined();
    expect(getField(null, 'a')).toBeUndefined();
  });
});

describe('evaluateExpression · comparisons', () => {
  it.each([
    ['>', 9, true],
    ['>', 10, false],
    ['>=', 10, true],
    ['>=', 11, false],
    ['<', 11, true],
    ['<', 10, false],
    ['<=', 10, true],
    ['<=', 9, false],
  ] as const)('sugars %s %d → %s', (op, value, expected) => {
    expect(evalValue({ field: 'nutriments.sugars100g', op, value })).toBe(expected);
  });

  it('treats 0 as a known value (not missing)', () => {
    expect(evalValue({ field: 'nutriments.salt100g', op: '>', value: 0.3 })).toBe(false);
  });

  it('is missing when a numeric field is unknown, and reports the field', () => {
    expect(evaluateExpression({ field: 'nutriments.fat100g', op: '>', value: 1 }, facts)).toEqual({
      value: 'missing',
      missing: ['nutriments.fat100g'],
    });
  });

  it('is false (not missing) when the rule value is not a number', () => {
    expect(evalValue({ field: 'nutriments.sugars100g', op: '>', value: 'x' })).toBe(false);
  });

  it('supports == on strings and booleans, missing when absent', () => {
    expect(evalValue({ field: 'nutriScore.grade', op: '==', value: 'd' })).toBe(true);
    expect(evalValue({ field: 'containsCaffeine', op: '==', value: true })).toBe(false);
    expect(evalValue({ field: 'containsAlcohol', op: '==', value: true })).toBe('missing');
    expect(evalValue({ field: 'nullable', op: '==', value: 1 })).toBe('missing');
  });

  it('supports in', () => {
    expect(evalValue({ field: 'nutriScore.grade', op: 'in', value: ['d', 'e'] })).toBe(true);
    expect(evalValue({ field: 'nutriScore.grade', op: 'in', value: ['a'] })).toBe(false);
    expect(evalValue({ field: 'nutriScore.grade', op: 'in', value: 'd' })).toBe(true);
    expect(evalValue({ field: 'novaGroup', op: 'in', value: [4] })).toBe('missing');
  });

  it('supports includesAny / notIncludesAny on tag arrays', () => {
    expect(
      evalValue({ field: 'allergens', op: 'includesAny', value: ['en:eggs', 'en:milk'] }),
    ).toBe(true);
    expect(evalValue({ field: 'allergens', op: 'includesAny', value: ['en:eggs'] })).toBe(false);
    expect(evalValue({ field: 'allergens', op: 'notIncludesAny', value: ['en:eggs'] })).toBe(true);
    expect(evalValue({ field: 'allergens', op: 'notIncludesAny', value: 'en:milk' })).toBe(false);
    expect(evalValue({ field: 'labels', op: 'includesAny', value: ['en:no-gluten'] })).toBe(false);
  });

  it('treats an unknown tag list as missing (never "does not contain")', () => {
    expect(evalValue({ field: 'traces', op: 'includesAny', value: ['en:milk'] })).toBe('missing');
    expect(evalValue({ field: 'traces', op: 'notIncludesAny', value: ['en:milk'] })).toBe(
      'missing',
    );
    expect(evalValue({ field: 'nutriScore.grade', op: 'includesAny', value: ['d'] })).toBe(
      'missing',
    );
  });

  it('supports exists / notExists, which are never missing', () => {
    expect(evalValue({ field: 'nutriScore.grade', op: 'exists' })).toBe(true);
    expect(evalValue({ field: 'novaGroup', op: 'exists' })).toBe(false);
    expect(evalValue({ field: 'novaGroup', op: 'notExists' })).toBe(true);
    expect(evalValue({ field: 'nullable', op: 'notExists' })).toBe(true);
    expect(evalValue({ field: 'allergens', op: 'notExists' })).toBe(false);
  });
});

describe('evaluateExpression · combinators', () => {
  const yes: RuleExpression = { field: 'nutriments.sugars100g', op: '>', value: 1 };
  const no: RuleExpression = { field: 'nutriments.sugars100g', op: '>', value: 100 };
  const unknown: RuleExpression = { field: 'nutriments.fat100g', op: '>', value: 1 };

  it('all: false wins over missing, missing over true', () => {
    expect(evalValue({ all: [yes, yes] })).toBe(true);
    expect(evalValue({ all: [yes, no, unknown] })).toBe(false);
    expect(evaluateExpression({ all: [yes, unknown] }, facts)).toEqual({
      value: 'missing',
      missing: ['nutriments.fat100g'],
    });
  });

  it('any: true wins over missing, missing over false', () => {
    expect(evalValue({ any: [no, yes, unknown] })).toBe(true);
    expect(evalValue({ any: [no, no] })).toBe(false);
    expect(evalValue({ any: [no, unknown] })).toBe('missing');
  });

  it('supports nesting and de-duplicates missing fields', () => {
    const nested: RuleExpression = { all: [yes, { any: [unknown, no] }, { any: [unknown] }] };
    expect(evaluateExpression(nested, facts)).toEqual({
      value: 'missing',
      missing: ['nutriments.fat100g'],
    });
  });
});

describe('evaluateExpression · unknown amounts with an upper bound', () => {
  const facts = { nutriments: {}, upperBounds: { 'nutriments.sugars100g': 3 } };
  const sugars = (op: '>' | '>=' | '<' | '<=', value: number) =>
    evaluateExpression({ field: 'nutriments.sugars100g', op, value }, facts);

  it('decides when the whole range is on one side of the threshold', () => {
    expect(sugars('>', 5)).toEqual({
      value: false,
      missing: [],
      bounded: ['nutriments.sugars100g'],
    });
    expect(sugars('>', 3).value).toBe(false);
    expect(sugars('>=', 4).value).toBe(false);
    expect(sugars('<', 4).value).toBe(true);
    expect(sugars('<=', 3).value).toBe(true);
  });

  it('stays unknown when the threshold falls inside the range', () => {
    expect(sugars('>', 1)).toEqual({ value: 'missing', missing: ['nutriments.sugars100g'] });
    expect(sugars('>=', 3).value).toBe('missing');
    expect(sugars('<', 3).value).toBe('missing');
    expect(sugars('<=', 2).value).toBe('missing');
  });

  it('reports bounded fields through all/any', () => {
    expect(
      evaluateExpression(
        {
          any: [
            { field: 'nutriments.sugars100g', op: '>', value: 22.5 },
            { field: 'nutriments.salt100g', op: '>', value: 1 },
          ],
        },
        { ...facts, nutriments: { salt100g: 0.2 } },
      ),
    ).toEqual({ value: false, missing: [], bounded: ['nutriments.sugars100g'] });
  });
});
