import { expandUpcE, hasValidCheckDigit, normalizeBarcode } from './barcode';

describe('barcode', () => {
  it.each([
    ['3017620422003', true], // Nutella EAN-13
    ['3017620422004', false],
    ['90162602', true], // Red Bull EAN-8
    ['049000006346', true], // UPC-A
    ['0049000006346', true],
    ['12345', false],
  ])('check digit of %s → %s', (code, valid) => {
    expect(hasValidCheckDigit(code)).toBe(valid);
  });

  it.each([
    ['04252614', '042100005264'], // d6 = 1
    ['01234505', '012000003455'], // d6 = 5
    ['01234531', '012300000451'], // d6 = 3
    ['01234542', '012340000052'], // d6 = 4
  ])('expands UPC-E %s to UPC-A %s', (upce, upca) => {
    expect(expandUpcE(upce)).toBe(upca);
  });

  it('rejects invalid UPC-E codes', () => {
    expect(expandUpcE('21234505')).toBeNull();
    expect(expandUpcE('123')).toBeNull();
  });

  it('normalises codes to the Open Food Facts key', () => {
    expect(normalizeBarcode(' 3017620422003 ')).toEqual({ ok: true, code: '3017620422003' });
    expect(normalizeBarcode('3017-6204-22003')).toEqual({ ok: true, code: '3017620422003' });
    expect(normalizeBarcode('049000006346', 'upc_a')).toEqual({ ok: true, code: '0049000006346' });
    expect(normalizeBarcode('049000006346')).toEqual({ ok: true, code: '0049000006346' });
    expect(normalizeBarcode('04252614', 'upc_e')).toEqual({ ok: true, code: '0042100005264' });
    expect(normalizeBarcode('90162602', 'ean8')).toEqual({ ok: true, code: '90162602' });
  });

  it('explains why a code is rejected', () => {
    expect(normalizeBarcode('abc')).toEqual({ ok: false, reason: 'format' });
    expect(normalizeBarcode('12345')).toEqual({ ok: false, reason: 'format' });
    expect(normalizeBarcode('99999999999', undefined)).toEqual({ ok: false, reason: 'format' });
    expect(normalizeBarcode('3017620422004')).toEqual({ ok: false, reason: 'checksum' });
    expect(normalizeBarcode('29999999', 'upc_e')).toEqual({ ok: false, reason: 'format' });
  });
});
