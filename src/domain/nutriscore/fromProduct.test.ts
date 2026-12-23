import { makeProduct } from '../__testUtils__/makeProduct';

import { calculateProductNutriScore, nutriScoreInputFromProduct } from './fromProduct';

describe('Nutri-Score from a Product', () => {
  it('maps product nutriments to the algorithm input', () => {
    const product = makeProduct({
      category: 'beverage',
      nonNutritiveSweeteners: 2,
      isWater: false,
    });
    expect(nutriScoreInputFromProduct(product)).toMatchObject({
      category: 'beverage',
      energyKj: 400,
      sugars: 2,
      saturatedFat: 0.5,
      fat: 1,
      salt: 0.1,
      proteins: 4,
      fiber: 3,
      nonNutritiveSweeteners: true,
    });
    expect(
      nutriScoreInputFromProduct(makeProduct({ nonNutritiveSweeteners: undefined }))
        .nonNutritiveSweeteners,
    ).toBeUndefined();
  });

  it('returns a "calculated" grade when the data is complete', () => {
    const { nutriScore, result } = calculateProductNutriScore(makeProduct());
    expect(result.computable).toBe(true);
    expect(nutriScore).toMatchObject({ source: 'calculated', grade: expect.any(String) });
  });

  it('returns no grade (not computable) when data is missing', () => {
    const { nutriScore, result } = calculateProductNutriScore(makeProduct({ nutriments: {} }));
    expect(nutriScore).toEqual({ source: 'calculated' });
    expect(result).toMatchObject({ computable: false });
  });
});
