import { productSchema } from '@/types';

import { SEED_RULES } from '../suitability/seed';
import { evaluateSuitability } from '../suitability/evaluate';

import { buildUserProduct, completeEnergy, type UserProductInput } from './userProduct';

const base: UserProductInput = {
  barcode: '8410000000001',
  name: '  Galletas de la abuela ',
  brand: ' Horno Pepe ',
  quantity: '',
  allergens: [],
  traces: [],
  labels: [],
  category: 'general',
  nutriments: {
    energyKj100g: 2000,
    fat100g: 20,
    saturatedFat100g: 8,
    sugars100g: 25,
    salt100g: 0.8,
    proteins100g: 6,
  },
};

describe('buildUserProduct', () => {
  it('builds a valid user product with a calculated Nutri-Score', () => {
    const product = buildUserProduct(base);
    expect(() => productSchema.parse(product)).not.toThrow();
    expect(product).toMatchObject({
      name: 'Galletas de la abuela',
      brand: 'Horno Pepe',
      source: 'user',
      category: 'general',
      nutriScore: { grade: 'e', score: 22, source: 'calculated' },
    });
    expect(product.quantity).toBeUndefined();
    expect(product.nutriments.energyKcal100g).toBe(478);
  });

  it('marks the Nutri-Score as not computable when nutrients are missing', () => {
    const product = buildUserProduct({ ...base, nutriments: { sugars100g: 3 } });
    expect(product.nutriScore).toEqual({ source: 'calculated' });
  });

  it('keeps allergens unknown without ingredient information', () => {
    const product = buildUserProduct(base);
    expect(product.allergens).toBeUndefined();
    const evaluation = evaluateSuitability(product, ['alergia-leche'], SEED_RULES);
    expect(evaluation.results[0]?.verdict).toBe('SIN_DATOS');
  });

  it('uses the declared allergens, traces and labels in the evaluation', () => {
    const product = buildUserProduct({
      ...base,
      ingredientsText: 'Harina de trigo, azúcar, mantequilla',
      allergens: ['en:gluten', 'en:milk', 'en:milk'],
      traces: ['en:nuts'],
      labels: ['en:no-lactose'],
    });
    expect(product.allergens).toEqual(['en:gluten', 'en:milk']);
    const verdicts = evaluateSuitability(
      product,
      ['gluten', 'lactosa', 'alergia-frutos-secos-legumbres-cereales'],
      SEED_RULES,
    ).results.map((r) => [r.conditionId, r.verdict]);
    expect(verdicts).toEqual(
      expect.arrayContaining([
        ['gluten', 'NO_RECOMENDADO'],
        ['lactosa', 'APTO'],
        ['alergia-frutos-secos-legumbres-cereales', 'PRECAUCION'],
      ]),
    );
  });

  it('applies the beverage sweetener penalty', () => {
    const drink: UserProductInput = {
      ...base,
      category: 'beverage',
      nutriments: {
        energyKcal100g: 1,
        sugars100g: 0,
        saturatedFat100g: 0,
        salt100g: 0,
        proteins100g: 0,
      },
    };
    expect(buildUserProduct(drink).nonNutritiveSweeteners).toBe(0);
    const sweetened = buildUserProduct({ ...drink, nonNutritiveSweeteners: true });
    expect(sweetened.nonNutritiveSweeteners).toBe(1);
    expect(sweetened.nutriScore.score! - buildUserProduct(drink).nutriScore.score!).toBe(4);
  });
});

describe('completeEnergy', () => {
  it('derives the missing unit', () => {
    expect(completeEnergy({ energyKcal100g: 100 })).toEqual({
      energyKcal100g: 100,
      energyKj100g: 418,
    });
    expect(completeEnergy({ energyKj100g: 418 })).toEqual({
      energyKcal100g: 100,
      energyKj100g: 418,
    });
    expect(completeEnergy({ energyKcal100g: 1, energyKj100g: 5 })).toEqual({
      energyKcal100g: 1,
      energyKj100g: 5,
    });
  });
});
