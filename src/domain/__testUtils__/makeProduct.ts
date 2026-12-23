import type { Product } from '@/types';

/** Builds a fully-known "clean" product (APTO for every seed rule) for tests. */
export function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    barcode: '8410000000001',
    name: 'Producto de prueba',
    nutriments: {
      energyKj100g: 400,
      energyKcal100g: 96,
      fat100g: 1,
      saturatedFat100g: 0.5,
      sugars100g: 2,
      salt100g: 0.1,
      fiber100g: 3,
      proteins100g: 4,
      transFat100g: 0,
      alcohol100g: 0,
    },
    ingredientsText: 'Agua, avena, sal',
    allergens: [],
    traces: [],
    additives: [],
    labels: [],
    ingredientTags: ['en:water', 'en:oat', 'en:salt'],
    categories: [],
    novaGroup: 1,
    category: 'general',
    nutriScore: { grade: 'a', score: -2, source: 'off' },
    source: 'off',
    ...overrides,
  };
}
