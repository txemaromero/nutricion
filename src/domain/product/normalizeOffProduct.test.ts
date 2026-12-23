import { productSchema, type Product } from '@/types';

import { SEED_RULES } from '../suitability/seed';
import { evaluateSuitability } from '../suitability/evaluate';

import { listOffFixtureBarcodes, loadOffFixture } from './__fixtures__/loadOffFixture';
import { normalizeOffProduct } from './normalizeOffProduct';

function normalizeFixture(barcode: string): Product {
  const result = normalizeOffProduct(barcode, loadOffFixture(barcode).body);
  if (!result.found) throw new Error(`${barcode} not found`);
  return result.product;
}

describe('normalizeOffProduct · real OFF responses (fixtures)', () => {
  const found = listOffFixtureBarcodes().filter(
    (b) => normalizeOffProduct(b, loadOffFixture(b).body).found,
  );

  it('normalizes every found fixture into a valid Product', () => {
    expect(found.length).toBeGreaterThanOrEqual(12);
    for (const barcode of found) {
      expect(() => productSchema.parse(normalizeFixture(barcode))).not.toThrow();
    }
  });

  it('maps Nutella fields to the internal model', () => {
    const p = normalizeFixture('3017620422003');
    expect(p).toMatchObject({
      barcode: '3017620422003',
      name: 'Nutella',
      brand: 'Ferrero',
      quantity: '400 g e',
      category: 'general',
      novaGroup: 4,
      allergens: ['en:milk', 'en:nuts', 'en:soybeans'],
      traces: [],
      nutriScore: { grade: 'e', score: 31, source: 'off' },
      source: 'off',
    });
    expect(p.nutriments).toEqual({
      energyKcal100g: 539,
      energyKj100g: 2252,
      fat100g: 30.9,
      saturatedFat100g: 10.6,
      carbohydrates100g: 57.5,
      sugars100g: 56.3,
      salt100g: 0.107,
      fiber100g: 0,
      proteins100g: 6.3,
      fruitsVegLegumesPct: 0,
    });
    expect(p.imageUrl).toMatch(/^https:\/\//);
    expect(p.ingredientsText).toMatch(/^AZÚCAR/);
  });

  it('prefers the Spanish name and ingredients', () => {
    const p = normalizeFixture('8008698005576');
    expect(p.name).toBe('Pan de Molde Clásico');
  });

  it('detects the Nutri-Score categories', () => {
    expect(normalizeFixture('7501669803245').category).toBe('cheese');
    expect(normalizeFixture('8410270263944').category).toBe('fat');
    expect(normalizeFixture('8410297115448').category).toBe('beverage'); // milk is a beverage (2023)
    expect(normalizeFixture('90162602').category).toBe('beverage');
    const water = normalizeFixture('5449000120731');
    expect([water.category, water.isWater]).toEqual(['beverage', true]);
  });

  it('keeps sweeteners for beverages', () => {
    expect(normalizeFixture('8480000290342').nonNutritiveSweeteners).toBe(3);
  });

  it('marks unknown allergens when OFF has no ingredient data (beer)', () => {
    const beer = normalizeFixture('03465653');
    expect(beer.allergens).toBeUndefined();
    expect(beer.traces).toBeUndefined();
    expect(beer.additives).toBeUndefined();
    expect(beer.nutriScore).toEqual({ source: 'off', notApplicable: true });
  });

  it('treats empty stub products as not found', () => {
    expect(normalizeOffProduct('5999999999992', loadOffFixture('5999999999992').body)).toEqual({
      found: false,
      reason: 'empty',
    });
  });

  it('treats a 404 response as not found', () => {
    const fixture = loadOffFixture('8419999999998');
    expect(fixture.httpStatus).toBe(404);
    expect(normalizeOffProduct('8419999999998', fixture.body)).toEqual({
      found: false,
      reason: 'not_found',
    });
  });
});

describe('normalizeOffProduct · end to end with the seed rules', () => {
  const verdictFor = (barcode: string, conditionId: string) =>
    evaluateSuitability(normalizeFixture(barcode), [conditionId], SEED_RULES).results[0]!.verdict;

  it.each([
    ['3017620422003', 'diabetes', 'NO_RECOMENDADO'], // Nutella: 56 g sugars
    ['3017620422003', 'alergia-leche', 'NO_RECOMENDADO'],
    ['3017620422003', 'gluten', 'APTO'], // labelled gluten-free
    ['4003586000316', 'gluten', 'APTO'], // contains gluten but labelled no-gluten
    ['4003586000316', 'hipertension', 'NO_RECOMENDADO'], // 1.6 g salt
    ['8410297115448', 'lactosa', 'APTO'], // lactose-free milk
    ['8410297115448', 'alergia-leche', 'NO_RECOMENDADO'],
    ['7501669803245', 'alergia-huevo', 'PRECAUCION'], // traces of eggs
    ['8480000290342', 'cefalea', 'PRECAUCION'], // aspartame + caffeine flavour
    ['90162602', 'ansiedad-cronica', 'PRECAUCION'], // caffeine
    ['03465653', 'cefalea', 'NO_RECOMENDADO'], // beer: alcoholic beverage
    ['03465653', 'gluten', 'SIN_DATOS'], // beer without ingredient data
    ['8410320127912', 'colesterol', 'NO_RECOMENDADO'], // chorizo: 15 g saturated fat
    ['5449000120731', 'hipertension', 'APTO'], // water
  ] as const)('%s for %s → %s', (barcode, condition, verdict) => {
    expect(verdictFor(barcode, condition)).toBe(verdict);
  });
});

describe('normalizeOffProduct · robustness with unusual data', () => {
  const body = (product: Record<string, unknown>) => ({
    status: 'success',
    result: { id: 'product_found' },
    product,
  });

  it('returns not found for failed or malformed responses', () => {
    expect(normalizeOffProduct('1', null).found).toBe(false);
    expect(
      normalizeOffProduct('1', { status: 'failure', result: { id: 'product_not_found' } }).found,
    ).toBe(false);
    expect(normalizeOffProduct('1', { status: 'success', product: [] }).found).toBe(false);
    // The API v2 envelope is no longer accepted.
    expect(normalizeOffProduct('1', { status: 1, product: { product_name: 'X' } }).found).toBe(
      false,
    );
  });

  it('accepts a product returned with warnings', () => {
    const result = normalizeOffProduct('12345678', {
      ...body({ product_name: 'X' }),
      status: 'success_with_warnings',
      warnings: [{ message: { id: 'some_warning' } }],
    });
    expect(result.found).toBe(true);
  });

  it('accepts numeric strings and ignores negative or invalid numbers', () => {
    const result = normalizeOffProduct(
      '12345678',
      body({
        product_name: 'X',
        nutriments: {
          sugars_100g: '12,5',
          salt_100g: -1,
          fat_100g: 'abc',
          proteins_100g: Infinity,
        },
        nova_group: '4',
      }),
    );
    expect(result.found && result.product.nutriments).toEqual({ sugars100g: 12.5 });
    expect(result.found && result.product.novaGroup).toBe(4);
  });

  it('ignores invalid NOVA groups and non-http image URLs', () => {
    const result = normalizeOffProduct(
      '12345678',
      body({ product_name: 'X', nova_group: 7, image_front_url: 'javascript:alert(1)' }),
    );
    expect(result.found && result.product.novaGroup).toBeUndefined();
    expect(result.found && result.product.imageUrl).toBeUndefined();
  });

  it('derives kcal from kJ and uses the brand or barcode when the name is missing', () => {
    const result = normalizeOffProduct(
      '12345678',
      body({ brands: ' , Marca ', nutriments: { energy_100g: 418.4 } }),
    );
    expect(result.found && result.product.name).toBe('Marca');
    expect(result.found && result.product.nutriments.energyKcal100g).toBe(100);
    const noBrand = normalizeOffProduct('12345678', body({ nutriments: { salt_100g: 1 } }));
    expect(noBrand.found && noBrand.product.name).toBe('12345678');
  });

  it('caps the fruit/vegetable percentage at 100 and accepts the declared value', () => {
    const result = normalizeOffProduct(
      '12345678',
      body({ product_name: 'X', nutriments: { 'fruits-vegetables-legumes_100g': 150 } }),
    );
    expect(result.found && result.product.nutriments.fruitsVegLegumesPct).toBe(100);
  });

  it('computes the Nutri-Score when OFF has none ("unknown")', () => {
    const result = normalizeOffProduct(
      '12345678',
      body({
        product_name: 'Galletas',
        nutriscore_grade: 'unknown',
        nutriments: {
          'energy-kj_100g': 2000,
          sugars_100g: 25,
          'saturated-fat_100g': 8,
          salt_100g: 0.8,
          proteins_100g: 6,
        },
      }),
    );
    // energy 5 + sugars 7 + saturated fat 7 + salt 3 = 22 (proteins not counted: ≥ 11)
    expect(result.found && result.product.nutriScore).toEqual({
      grade: 'e',
      score: 22,
      source: 'calculated',
    });
  });

  it('marks the Nutri-Score as not computable when data is missing', () => {
    const result = normalizeOffProduct(
      '12345678',
      body({ product_name: 'X', nutriments: { sugars_100g: 3 } }),
    );
    expect(result.found && result.product.nutriScore).toEqual({ source: 'calculated' });
  });

  it('marks exempt categories as not applicable even without an OFF grade', () => {
    const result = normalizeOffProduct(
      '12345678',
      body({ product_name: 'Sal', categories_tags: ['en:salts'], nutriments: { salt_100g: 99 } }),
    );
    expect(result.found && result.product.nutriScore).toEqual({
      source: 'off',
      notApplicable: true,
    });
  });

  it('counts sweeteners from additives when OFF does not provide the count', () => {
    const result = normalizeOffProduct(
      '12345678',
      body({
        product_name: 'Refresco',
        ingredients_text: 'Agua, edulcorantes',
        additives_tags: ['en:e950', 'en:e951', 'en:e330'],
      }),
    );
    expect(result.found && result.product.nonNutritiveSweeteners).toBe(2);
  });

  it('keeps allergens declared even without ingredient text', () => {
    const result = normalizeOffProduct(
      '12345678',
      body({ product_name: 'X', allergens_tags: ['en:milk'], additives_tags: ['en:e330'] }),
    );
    expect(result.found && result.product).toMatchObject({
      allergens: ['en:milk'],
      traces: [],
      additives: ['en:e330'],
    });
  });
});
