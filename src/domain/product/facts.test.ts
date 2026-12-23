import { makeProduct } from '../__testUtils__/makeProduct';

import { additivesFromText, buildFacts } from './facts';

const unknownIngredients = {
  ingredientsText: undefined,
  ingredientTags: [],
  additives: undefined,
  nutriments: {},
};

describe('additivesFromText', () => {
  it('extracts E-numbers in their usual spellings', () => {
    expect(additivesFromText('colorante E-150d, E330 y E 621; E1105')).toEqual([
      'en:e150d',
      'en:e330',
      'en:e621',
      'en:e1105',
    ]);
  });

  it('recognises additive names written in Spanish', () => {
    expect(
      additivesFromText('Edulcorantes: aspartamo, acesulfamo K. Glutamato monosódico'),
    ).toEqual(expect.arrayContaining(['en:e951', 'en:e950', 'en:e621']));
  });

  it('returns nothing for empty text', () => {
    expect(additivesFromText(undefined)).toEqual([]);
    expect(additivesFromText('Energía 100 kcal')).toEqual([]);
  });
});

describe('buildFacts', () => {
  it('exposes the fields rules use', () => {
    const facts = buildFacts(makeProduct({ novaGroup: 4 }));
    expect(facts).toMatchObject({
      nutriScore: { grade: 'a' },
      novaGroup: 4,
      allergens: [],
      traces: [],
      additives: [],
      containsAlcohol: false,
      containsCaffeine: false,
      containsHydrogenatedFat: false,
    });
  });

  it('merges OFF additives with the ones found in the ingredient text', () => {
    const facts = buildFacts(
      makeProduct({ additives: ['en:e330'], ingredientsText: 'Agua, aspartamo' }),
    );
    expect(facts.additives).toEqual(['en:e330', 'en:e951']);
  });

  it('leaves booleans and additives unknown when there is no ingredient data', () => {
    const facts = buildFacts(makeProduct(unknownIngredients));
    expect(facts.additives).toBeUndefined();
    expect(facts.containsAlcohol).toBeUndefined();
    expect(facts.containsCaffeine).toBeUndefined();
    expect(facts.containsHydrogenatedFat).toBeUndefined();
  });

  describe('alcohol', () => {
    it.each([
      [{ nutriments: { alcohol100g: 4.5 } }, true],
      [{ categories: ['en:alcoholic-beverages'] }, true],
      [{ ingredientTags: ['en:wine'] }, true],
      [{ ingredientsText: 'Agua, malta, cerveza' }, true],
      [{ ingredientsText: 'Cerveza sin alcohol' }, false],
      [{ ...unknownIngredients, categories: ['en:non-alcoholic-beverages'] }, false],
      [{ ...unknownIngredients, nutriments: { alcohol100g: 0 } }, false],
    ])('%j → %s', (overrides, expected) => {
      expect(buildFacts(makeProduct(overrides)).containsAlcohol).toBe(expected);
    });
  });

  describe('caffeine', () => {
    it.each([
      [{ ingredientTags: ['en:caffeine-flavour'] }, true],
      [{ categories: ['en:coffees'] }, true],
      [{ ingredientsText: 'Agua, azúcar, cafeína' }, true],
      [{ ingredientsText: 'Extracto de té verde' }, true],
      [{ ingredientsText: 'Agua, azúcar' }, false],
    ])('%j → %s', (overrides, expected) => {
      expect(buildFacts(makeProduct(overrides)).containsCaffeine).toBe(expected);
    });
  });

  describe('hydrogenated fats', () => {
    it.each([
      [{ ingredientTags: ['en:partially-hydrogenated-vegetable-oil'] }, true],
      [{ ingredientTags: ['en:hydrogenated-palm-fat'] }, true],
      [{ ingredientTags: ['en:non-hydrogenated-sunflower-oil'] }, false],
      [{ ingredientTags: ['en:unhydrogenated-coconut-oil'] }, false],
      [{ ingredientsText: 'Grasa vegetal parcialmente hidrogenada' }, true],
      [{ ingredientsText: 'Aceite de girasol no hidrogenado' }, false],
      [{ ...unknownIngredients, nutriments: { transFat100g: 0.5 } }, true],
      [{ ...unknownIngredients, nutriments: { transFat100g: 0 } }, false],
    ])('%j → %s', (overrides, expected) => {
      expect(buildFacts(makeProduct(overrides)).containsHydrogenatedFat).toBe(expected);
    });
  });
});
