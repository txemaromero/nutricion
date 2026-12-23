/**
 * Development-only timing log (RNF performance: < 2 s from cache, < 4 s
 * from Open Food Facts). Never logs product, barcode or health data.
 */
export function logTiming(label: string, ms: number): void {
  if (typeof __DEV__ !== 'undefined' && __DEV__ && process.env.NODE_ENV !== 'test') {
    // eslint-disable-next-line no-console
    console.log(`[perf] ${label}: ${Math.round(ms)} ms`);
  }
}
