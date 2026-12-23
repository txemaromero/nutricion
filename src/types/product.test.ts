import { EMPTY_PRODUCT_FORM, formToUserProduct } from '@/utils/productForm';

import { userProductInputSchema } from './product';

/** What the callable sends: JSON without undefined fields (registerFunction.ts). */
const wire = (data: unknown) => JSON.parse(JSON.stringify(data)) as Record<string, unknown>;

const typed = (overrides: Partial<typeof EMPTY_PRODUCT_FORM> = {}) =>
  wire(formToUserProduct('8419999999998', { ...EMPTY_PRODUCT_FORM, name: 'Pan', ...overrides }));

describe('userProductInputSchema (registerProduct, D-28)', () => {
  it('accepts whatever the registration form produces', () => {
    expect(userProductInputSchema.safeParse(typed()).success).toBe(true);
    const full = typed({
      brand: 'Marca',
      quantity: '500 g',
      ingredientsText: 'Harina, agua, sal',
      allergens: ['en:gluten'],
      traces: ['en:sesame-seeds'],
      noGluten: false,
      noLactose: true,
      category: 'beverage',
      sweeteners: true,
      energyKcal: '900',
      energyKj: '3800',
      fat: '10',
      saturatedFat: '10',
      carbohydrates: '50',
      sugars: '50,0',
      salt: '1,2',
      fiber: '3',
      proteins: '8',
      fruitsVegLegumes: '100',
    });
    expect(userProductInputSchema.safeParse(full).success).toBe(true);
  });

  it('rejects anything the form cannot produce', () => {
    const base = typed();
    const rejects = (data: Record<string, unknown>) =>
      expect(userProductInputSchema.safeParse(data).success).toBe(false);
    rejects({ ...base, name: '  ' });
    rejects({ ...base, name: 'x'.repeat(201) });
    rejects({ ...base, barcode: '84199' });
    rejects({ ...base, labels: ['en:organic'] });
    rejects({ ...base, allergens: ['gluten'] });
    rejects({ ...base, category: 'snack' });
    rejects({ ...base, imageUrl: 'no es una URL' });
    // A finished product (made-up Nutri-Score, source, creator) is not accepted.
    rejects({ ...base, nutriScore: { grade: 'a', source: 'off' } });
    rejects({ ...base, source: 'off' });
    rejects({ ...base, createdBy: 'uid' });
    rejects({ ...base, nutriments: { alcohol100g: 0 } });
    rejects({ ...base, nutriments: { salt100g: 101 } });
    rejects({ ...base, nutriments: { energyKcal100g: 901 } });
    rejects({ ...base, nutriments: { sugars100g: -1 } });
    rejects({ ...base, nutriments: { sugars100g: null } });
    rejects({ ...base, nutriments: { fat100g: 2, saturatedFat100g: 3 } });
    rejects({ ...base, nutriments: { carbohydrates100g: 2, sugars100g: 3 } });
  });
});
