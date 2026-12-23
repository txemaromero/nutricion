/**
 * Barcode normalisation. Open Food Facts stores 12-digit UPC-A codes as
 * 13-digit EAN codes with a leading zero, so the app does the same: the
 * cache and history key is identical whether the code was scanned as UPC-A,
 * UPC-E or typed by hand.
 */
export type BarcodeType = 'ean13' | 'ean8' | 'upc_a' | 'upc_e';

export type NormalizedBarcode =
  { ok: true; code: string } | { ok: false; reason: 'format' | 'checksum' };

/** GS1 check digit (EAN-8, UPC-A, EAN-13, GTIN-14). */
export function hasValidCheckDigit(code: string): boolean {
  if (!/^\d{8}$|^\d{12,14}$/.test(code)) return false;
  const digits = [...code].map(Number);
  const check = digits.pop()!;
  const sum = digits.reverse().reduce((acc, d, i) => acc + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}

/** Expands an 8-digit UPC-E code to its 12-digit UPC-A form. */
export function expandUpcE(upce: string): string | null {
  if (!/^[01]\d{7}$/.test(upce)) return null;
  const [n, d1, d2, d3, d4, d5, d6, c] = [...upce] as [
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
  ];
  let body: string;
  if (d6 === '0' || d6 === '1' || d6 === '2') body = `${d1}${d2}${d6}0000${d3}${d4}${d5}`;
  else if (d6 === '3') body = `${d1}${d2}${d3}00000${d4}${d5}`;
  else if (d6 === '4') body = `${d1}${d2}${d3}${d4}00000${d5}`;
  else body = `${d1}${d2}${d3}${d4}${d5}0000${d6}`;
  return `${n}${body}${c}`;
}

/**
 * Cleans and validates a scanned or typed barcode and returns the canonical
 * code used as key (8, 13 or 14 digits).
 */
export function normalizeBarcode(raw: string, type?: BarcodeType): NormalizedBarcode {
  const digits = raw.replace(/[\s-]/g, '');
  if (!/^\d+$/.test(digits)) return { ok: false, reason: 'format' };

  let code = digits;
  if (type === 'upc_e' || (type === undefined && digits.length === 6)) {
    const expanded = expandUpcE(digits.length === 8 ? digits : `0${digits}`);
    if (!expanded) return { ok: false, reason: 'format' };
    code = expanded;
  }
  if (code.length === 12) code = `0${code}`;
  if (![8, 13, 14].includes(code.length)) return { ok: false, reason: 'format' };
  if (!hasValidCheckDigit(code)) return { ok: false, reason: 'checksum' };
  return { ok: true, code };
}
