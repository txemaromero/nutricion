import { detectCategory, isNutriScoreExempt, isRedMeatProduct, isWaterProduct } from './categories';

describe('Nutri-Score category detection', () => {
  it.each([
    [['en:dairies', 'en:cheeses'], 'cheese'],
    [['en:cheeses', 'en:quarks'], 'general'],
    [['en:fats', 'en:vegetable-oils', 'en:olive-oils'], 'fat'],
    [['en:nuts', 'en:chestnuts'], 'general'],
    [['en:beverages', 'en:sodas'], 'beverage'],
    [['en:dairies', 'en:milks'], 'beverage'],
    [['en:milks', 'en:milk-powders'], 'general'],
    [['en:spring-waters', 'en:mineral-waters'], 'beverage'],
    [['en:breads'], 'general'],
    [[], 'general'],
  ] as const)('%j → %s', (categories, expected) => {
    expect(detectCategory(categories)).toBe(expected);
  });

  it('detects plain water but not flavoured water', () => {
    expect(isWaterProduct(['en:spring-waters'])).toBe(true);
    expect(isWaterProduct(['en:spring-waters', 'en:flavored-waters'])).toBe(false);
  });

  it('detects exempt categories and red meat', () => {
    expect(isNutriScoreExempt(['en:beverages', 'en:alcoholic-beverages'])).toBe(true);
    expect(isNutriScoreExempt(['en:breads'])).toBe(false);
    expect(isRedMeatProduct(['en:meats', 'en:beef'])).toBe(true);
    expect(isRedMeatProduct(['en:poultry'])).toBe(false);
  });
});
