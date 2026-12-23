import { contrastRatio, hexToRgb, relativeLuminance } from './contrast';

describe('contrast', () => {
  it('parses 6 and 3 digit hex colours', () => {
    expect(hexToRgb('#1E5BD8')).toEqual([30, 91, 216]);
    expect(hexToRgb('fff')).toEqual([255, 255, 255]);
  });

  it('rejects invalid colours', () => {
    expect(() => hexToRgb('#12')).toThrow('Invalid hex colour');
    expect(() => hexToRgb('#GGGGGG')).toThrow('Invalid hex colour');
  });

  it('computes relative luminance of black and white', () => {
    expect(relativeLuminance('#000000')).toBe(0);
    expect(relativeLuminance('#FFFFFF')).toBeCloseTo(1, 5);
  });

  it('computes the maximum contrast (21:1) symmetrically', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#FFFFFF', '#000000')).toBeCloseTo(21, 5);
  });

  it('matches a known WCAG value', () => {
    // #767676 on white is the classic 4.54:1 reference.
    expect(contrastRatio('#767676', '#FFFFFF')).toBeCloseTo(4.54, 2);
  });
});
