import { listOffFixtureBarcodes, loadOffFixture } from '../product/__fixtures__/loadOffFixture';

import {
  computeNutriScore,
  findMissingNutrients,
  gradeFromScore,
  type NutriScoreInput,
} from './computeNutriScore';
import { pointsFor, THRESHOLDS } from './tables';

type OffComponent = { id: string; value: number; points: number };

/**
 * Builds our input from the values Open Food Facts used for its own 2023
 * computation (product.nutriscore["2023"].data), so the test checks the
 * algorithm (tables, protein rule, grades) independently of the normalizer.
 */
function inputFromOffData(barcode: string) {
  const product = loadOffFixture(barcode).body.product!;
  const ns = product.nutriscore['2023'];
  const data = ns.data;
  const components: OffComponent[] = [
    ...(data.components?.negative ?? []),
    ...(data.components?.positive ?? []),
  ];
  const value = (id: string) => components.find((c) => c.id === id)?.value;
  const n = product.nutriments ?? {};
  const category: NutriScoreInput['category'] = data.is_beverage
    ? 'beverage'
    : data.is_cheese
      ? 'cheese'
      : data.is_fat_oil_nuts_seeds
        ? 'fat'
        : 'general';
  const input: NutriScoreInput = {
    category,
    isWater: Boolean(data.is_water),
    isRedMeat: Boolean(data.is_red_meat_product),
    energyKj: value('energy') ?? n['energy-kj_100g'] ?? n.energy_100g,
    sugars: value('sugars'),
    saturatedFat: value('saturated_fat') ?? n['saturated-fat_100g'],
    fat: n.fat_100g,
    salt: value('salt'),
    proteins: value('proteins') ?? n.proteins_100g,
    fiber: value('fiber'),
    fruitsVegLegumesPct: value('fruits_vegetables_legumes'),
    nonNutritiveSweeteners: (value('non_nutritive_sweeteners') ?? 0) > 0,
  };
  return { input, expected: ns, components, name: product.product_name as string };
}

const referenceBarcodes = listOffFixtureBarcodes().filter((barcode) => {
  const ns = loadOffFixture(barcode).body.product?.nutriscore?.['2023'];
  return ns?.nutriscore_computed === 1 && typeof ns.grade === 'string' && ns.grade.length === 1;
});

describe('computeNutriScore · reference products from Open Food Facts (2023 algorithm)', () => {
  it('has at least 10 reference products covering every category', () => {
    expect(referenceBarcodes.length).toBeGreaterThanOrEqual(10);
    const categories = new Set(
      referenceBarcodes.map((b) => {
        const { input } = inputFromOffData(b);
        return input.isWater ? 'water' : input.category;
      }),
    );
    expect([...categories].sort()).toEqual(['beverage', 'cheese', 'fat', 'general', 'water']);
  });

  it.each(referenceBarcodes)('%s matches the official score, grade and points', (barcode) => {
    const { input, expected, components } = inputFromOffData(barcode);
    const result = computeNutriScore(input);

    expect(result.computable).toBe(true);
    if (!result.computable) return;
    expect(result.grade).toBe(expected.grade);
    expect(result.score).toBe(expected.score);
    if (input.isWater) return;
    for (const ours of [...result.negative, ...result.positive]) {
      const theirs = components.find((c) => c.id === ours.id);
      if (theirs)
        expect({ id: ours.id, points: ours.points }).toEqual({
          id: theirs.id,
          points: theirs.points,
        });
    }
    expect(result.proteinsCounted).toBe(expected.data.count_proteins === 1);
  });
});

describe('computeNutriScore · rules', () => {
  const base: NutriScoreInput = {
    category: 'general',
    energyKj: 1000,
    sugars: 5,
    saturatedFat: 1,
    salt: 0.5,
    proteins: 5,
    fiber: 2,
    fruitsVegLegumesPct: 10,
  };

  it('counts points only for thresholds strictly exceeded', () => {
    expect(pointsFor(335, THRESHOLDS.energy)).toBe(0);
    expect(pointsFor(335.01, THRESHOLDS.energy)).toBe(1);
    expect(pointsFor(99999, THRESHOLDS.sugars)).toBe(15);
    expect(pointsFor(4.01, THRESHOLDS.salt)).toBe(20);
  });

  it('uses >= for the saturated fat ratio', () => {
    expect(pointsFor(10, THRESHOLDS.saturatedFatRatio, true)).toBe(1);
    expect(pointsFor(9.99, THRESHOLDS.saturatedFatRatio, true)).toBe(0);
  });

  it('returns "not computable" with the missing nutrients instead of inventing a grade', () => {
    const result = computeNutriScore({ category: 'general', sugars: 3 });
    expect(result).toEqual({
      computable: false,
      missing: ['energy', 'saturatedFat', 'salt', 'proteins'],
    });
  });

  it('requires total fat only for the fats category', () => {
    expect(findMissingNutrients({ ...base, category: 'fat' })).toEqual(['fat']);
    expect(findMissingNutrients(base)).toEqual([]);
  });

  it('treats missing fiber and fruit/vegetables as 0', () => {
    const result = computeNutriScore({ ...base, fiber: undefined, fruitsVegLegumesPct: undefined });
    expect(result.computable && result.positive.find((c) => c.id === 'fiber')?.points).toBe(0);
  });

  it('converts kcal to kJ when kJ is missing', () => {
    const fromKcal = computeNutriScore({ ...base, energyKj: undefined, energyKcal: 239 });
    const fromKj = computeNutriScore({ ...base, energyKj: 1000 });
    expect(fromKcal.computable && fromKcal.score).toBe(fromKj.computable && fromKj.score);
  });

  it('ignores proteins when negative points reach 11 (general foods)', () => {
    const result = computeNutriScore({ ...base, sugars: 30, saturatedFat: 8, proteins: 20 });
    expect(result.computable && result.proteinsCounted).toBe(false);
  });

  it('always counts proteins for cheeses', () => {
    const result = computeNutriScore({ ...base, category: 'cheese', saturatedFat: 18, salt: 2 });
    expect(result.computable && result.proteinsCounted).toBe(true);
  });

  it('caps protein points at 2 for red meat', () => {
    const meat = computeNutriScore({ ...base, proteins: 25, isRedMeat: true });
    const other = computeNutriScore({ ...base, proteins: 25 });
    const points = (r: typeof meat) =>
      r.computable ? r.positive.find((c) => c.id === 'proteins')?.points : undefined;
    expect(points(meat)).toBe(2);
    expect(points(other)).toBe(7);
  });

  it('uses energy from saturates and the saturates/fat ratio for fats', () => {
    const result = computeNutriScore({
      category: 'fat',
      energyKj: 3700,
      fat: 100,
      saturatedFat: 13,
      sugars: 0,
      salt: 0,
      proteins: 0,
    });
    expect(result.computable && result.negative.map((c) => [c.id, c.points])).toEqual([
      ['energy_from_saturated_fat', 4],
      ['sugars', 0],
      ['saturated_fat_ratio', 1],
      ['salt', 0],
    ]);
  });

  it('handles fat = 0 in the fats category without dividing by zero', () => {
    const result = computeNutriScore({
      category: 'fat',
      energyKj: 2500,
      fat: 0,
      saturatedFat: 0,
      sugars: 4,
      salt: 0,
      proteins: 20,
    });
    expect(
      result.computable && result.negative.find((c) => c.id === 'saturated_fat_ratio'),
    ).toEqual({ id: 'saturated_fat_ratio', value: 0, points: 0 });
  });

  it('adds 4 points to beverages with non-nutritive sweeteners', () => {
    const drink: NutriScoreInput = {
      category: 'beverage',
      energyKj: 2,
      sugars: 0,
      saturatedFat: 0,
      salt: 0.02,
      proteins: 0,
    };
    const without = computeNutriScore(drink);
    const withSweeteners = computeNutriScore({ ...drink, nonNutritiveSweeteners: true });
    expect(withSweeteners.computable && without.computable).toBe(true);
    if (withSweeteners.computable && without.computable) {
      expect(withSweeteners.score - without.score).toBe(4);
    }
  });

  it('grades water as A', () => {
    expect(computeNutriScore({ category: 'beverage', isWater: true })).toMatchObject({
      computable: true,
      grade: 'a',
    });
  });

  it.each([
    [0, 'general', 'a'],
    [1, 'general', 'b'],
    [2, 'general', 'b'],
    [3, 'general', 'c'],
    [10, 'general', 'c'],
    [11, 'cheese', 'd'],
    [18, 'general', 'd'],
    [19, 'general', 'e'],
    [-6, 'fat', 'a'],
    [-5, 'fat', 'b'],
    [2, 'fat', 'b'],
    [3, 'fat', 'c'],
    [-3, 'beverage', 'b'],
    [2, 'beverage', 'b'],
    [3, 'beverage', 'c'],
    [6, 'beverage', 'c'],
    [7, 'beverage', 'd'],
    [9, 'beverage', 'd'],
    [10, 'beverage', 'e'],
  ] as const)('score %d in %s → %s', (score, category, grade) => {
    expect(gradeFromScore(score, category)).toBe(grade);
  });
});
