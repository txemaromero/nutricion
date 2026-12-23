import { es } from './es';
import { i18n, t } from './index';

function leafValues(obj: object): string[] {
  return Object.values(obj).flatMap((v) => (typeof v === 'string' ? [v] : leafValues(v)));
}

describe('i18n', () => {
  it('initialises synchronously in Spanish', () => {
    expect(i18n.isInitialized).toBe(true);
    expect(i18n.language).toBe('es');
  });

  it('resolves keys from es.ts', () => {
    expect(t('tabs.scan')).toBe('Escanear');
    expect(t('scan.title')).toBe('Captura');
  });

  it('has no empty strings', () => {
    for (const value of leafValues(es)) {
      expect(value.trim().length).toBeGreaterThan(0);
    }
  });
});
