const number = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 });
const integer = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0 });

/** "56,3 g" (Spanish decimal comma). */
export function formatGrams(value: number): string {
  return `${number.format(value)} g`;
}

/** "539 kcal / 2.252 kJ" */
export function formatEnergy(kcal?: number, kj?: number): string | undefined {
  const parts = [
    kcal !== undefined ? `${integer.format(kcal)} kcal` : undefined,
    kj !== undefined ? `${integer.format(kj)} kJ` : undefined,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(' / ') : undefined;
}
