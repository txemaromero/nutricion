import type { ProductCompletion } from '@/types';

import { makeProduct } from '../__testUtils__/makeProduct';
import { evaluateSuitability } from '../suitability/evaluate';
import { SEED_RULES } from '../suitability/seed';

import { applyCompletion, completionFieldsFor, fieldsToComplete } from './completion';

const completion = (over: Partial<ProductCompletion> = {}): ProductCompletion => ({
  barcode: '8410000000009',
  nutriments: {},
  updatedAt: new Date(),
  ...over,
});

describe('completionFieldsFor', () => {
  it('asks only for what can be read on the packaging, in label order', () => {
    expect(
      completionFieldsFor([
        'traces',
        'containsHydrogenatedFat',
        'nutriments.salt100g',
        'novaGroup',
        'allergens',
        'additives',
        'nutriments.sugars100g',
      ]),
    ).toEqual(['sugars', 'salt', 'ingredients', 'allergens', 'traces']);
    expect(completionFieldsFor(['novaGroup', 'nutriScore.grade'])).toEqual([]);
  });
});

describe('applyCompletion', () => {
  it('fills in what the product lacks', () => {
    const product = makeProduct({
      nutriments: { fat100g: 0.1 },
      allergens: undefined,
      traces: undefined,
      ingredientsText: undefined,
    });
    const { product: completed, completed: fields } = applyCompletion(
      product,
      completion({
        nutriments: { sugars100g: 0.2, salt100g: 0.01 },
        allergens: ['en:gluten'],
        traces: [],
        ingredientsText: 'Agua, malta de cebada, lúpulo',
      }),
    );
    expect(completed.nutriments).toMatchObject({ fat100g: 0.1, sugars100g: 0.2, salt100g: 0.01 });
    expect(completed.allergens).toEqual(['en:gluten']);
    expect(completed.traces).toEqual([]);
    expect(completed.ingredientsText).toBe('Agua, malta de cebada, lúpulo');
    expect(fields).toEqual(['sugars', 'salt', 'ingredients', 'allergens', 'traces']);
  });

  it('never replaces what the product states', () => {
    const product = makeProduct({
      nutriments: { sugars100g: 30 },
      allergens: ['en:milk'],
      ingredientsText: 'Leche',
    });
    const result = applyCompletion(
      product,
      completion({ nutriments: { sugars100g: 1 }, allergens: [], ingredientsText: 'Otra' }),
    );
    expect(result.product).toBe(product);
    expect(result.completed).toEqual([]);
  });

  it('leaves the product as it is without a completion', () => {
    const product = makeProduct();
    expect(applyCompletion(product, undefined)).toEqual({ product, completed: [] });
  });

  it('turns "Sin datos" into a verdict', () => {
    const beer = makeProduct({
      nutriments: {},
      allergens: undefined,
      traces: undefined,
      ingredientsText: undefined,
      ingredientTags: [],
      nutriScore: { notApplicable: true, source: 'off' },
    });
    const before = evaluateSuitability(beer, ['diabetes', 'gluten'], SEED_RULES, {
      includeGeneral: false,
    });
    expect(before.results.map((r) => r.verdict)).toEqual(['SIN_DATOS', 'SIN_DATOS']);

    const { product } = applyCompletion(
      beer,
      completion({
        nutriments: { sugars100g: 0.3 },
        allergens: ['en:gluten'],
        traces: [],
        ingredientsText: 'Agua, malta de cebada, lúpulo',
      }),
    );
    const after = evaluateSuitability(product, ['diabetes', 'gluten'], SEED_RULES, {
      includeGeneral: false,
    });
    expect(after.results.map((r) => [r.conditionId, r.verdict])).toEqual([
      ['diabetes', 'APTO'],
      ['gluten', 'NO_RECOMENDADO'],
    ]);
  });
});

describe('fieldsToComplete', () => {
  const bare = makeProduct({
    nutriments: {},
    allergens: undefined,
    traces: undefined,
    ingredientsText: undefined,
    ingredientTags: [],
    nutriScore: { source: 'off' },
  });

  it('asks for the data behind each "Sin datos"', () => {
    expect(fieldsToComplete(bare, ['diabetes', 'gluten'], SEED_RULES)).toEqual([
      'sugars',
      'allergens',
      'traces',
    ]);
    // Caffeine (anxiety) is read from the ingredient list.
    expect(fieldsToComplete(bare, ['ansiedad-cronica'], SEED_RULES)).toContain('ingredients');
  });

  it('asks nothing when every condition already has a verdict', () => {
    const complete = makeProduct({
      nutriments: { sugars100g: 3 },
      nutriScore: { grade: 'a', source: 'off' },
    });
    expect(fieldsToComplete(complete, ['diabetes'], SEED_RULES)).toEqual([]);
  });

  it('keeps asking for what the user saved, so it can be edited', () => {
    const complete = makeProduct({
      nutriments: { sugars100g: 3 },
      nutriScore: { grade: 'a', source: 'off' },
    });
    expect(
      fieldsToComplete(
        complete,
        ['diabetes'],
        SEED_RULES,
        completion({
          nutriments: { sugars100g: 1, saturatedFat100g: 1, salt100g: 0.1 },
          ingredientsText: 'Agua',
          allergens: [],
          traces: [],
        }),
      ),
    ).toEqual(['sugars', 'saturatedFat', 'salt', 'ingredients', 'allergens', 'traces']);
  });
});
