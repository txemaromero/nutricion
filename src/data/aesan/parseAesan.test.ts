import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { buildAlert } from '@/domain/alerts/sync';
import { foodAlertSchema } from '@/types';

import { parseAesanDate, parseAlertList, parseAlertPage } from './parseAesan';

/** Real AESAN pages, captured by scripts/capture-aesan-fixtures.ts. */
const fixture = (name: string) =>
  readFileSync(join(__dirname, '__fixtures__', `${name}.html`), 'utf8');

const list = parseAlertList(fixture('list'));
const stored = (id: string) => {
  const listed = list.find((a) => a.id === id)!;
  return buildAlert(listed, parseAlertPage(fixture(id)));
};

describe('parseAesanDate', () => {
  it('reads both date formats AESAN uses', () => {
    expect(parseAesanDate('16 Diciembre 2026')).toEqual(new Date('2026-12-16T12:00:00Z'));
    expect(parseAesanDate('calendar_today 27/11/2026')).toEqual(new Date('2026-11-27T12:00:00Z'));
    expect(parseAesanDate('3 de setiembre de 2026')).toEqual(new Date('2026-09-03T12:00:00Z'));
    expect(parseAesanDate('sin fecha')).toBeNull();
    expect(parseAesanDate('12 Brumario 2026')).toBeNull();
  });
});

describe('parseAlertList (real list page)', () => {
  it('reads every alert with its section, date and link', () => {
    expect(list).toHaveLength(18);
    expect(list[0]).toEqual({
      id: '2026_90',
      url: 'https://www.aesan.gob.es/alertas/2026_90',
      title:
        'Alerta por presencia de semillas de Abrus precatorius en paté procedente de España (Ref. ES2026/747)',
      publishedAt: new Date('2026-12-16T12:00:00Z'),
      category: 'general',
    });
    const count = (category: string) => list.filter((a) => a.category === category).length;
    expect([count('general'), count('allergy'), count('supplements')]).toEqual([6, 6, 6]);
    expect(list.map((a) => a.id)).toContain('2026_87_ampliacion');
  });

  it('finds nothing in a page with another layout', () => {
    expect(parseAlertList('<html><body><p>Mantenimiento</p></body></html>')).toEqual([]);
  });
});

describe('parseAlertPage (real alert pages)', () => {
  it('reads an allergy alert with its product data', () => {
    const alert = stored('2026_89');
    expect(alert).toMatchObject({
      category: 'allergy',
      kind: 'alert',
      allergens: ['en:mustard'],
      publishedAt: new Date('2026-11-27T12:00:00Z'),
      products: [
        {
          name: 'Organic Soba Noodles',
          brand: 'Hakubaku',
          bestBefore: '01.06.2028',
          format: '270 g',
        },
      ],
    });
    expect(alert.summary).toMatch(/^La Agencia Española de Seguridad Alimentaria/);
    expect(alert.distribution).toMatch(/distribución inicial ha sido a las comunidades autónomas/);
  });

  it('reads several allergens and several products', () => {
    const alert = stored('2026_84');
    expect(alert.allergens).toEqual([
      'en:soybeans',
      'en:peanuts',
      'en:sulphur-dioxide-and-sulphites',
    ]);
    expect(alert.products).toHaveLength(6);
    expect(alert.products[0]).toMatchObject({
      name: 'Helado de chocolate',
      brand: 'La Quindianita',
    });
  });

  it('reads withdrawals, updates and supplement alerts', () => {
    expect(stored('2026_83')).toMatchObject({
      kind: 'withdrawal',
      category: 'allergy',
      allergens: ['en:sulphur-dioxide-and-sulphites'],
      products: [],
    });
    const update = stored('2026_87_ampliacion');
    expect(update).toMatchObject({ kind: 'update', category: 'general', allergens: [] });
    expect(update.products.map((p) => p.name)).toEqual([
      'Huevos frescos de gallinas en jaula',
      'Huevos frescos de gallinas sueltas en el gallinero',
    ]);
    expect(update.products[0]?.lots).toBe('0233F + DD MM (desde el 22/11 hasta el 14/12)');
    expect(stored('2026_78')).toMatchObject({ category: 'supplements', products: [] });
  });

  it('gives each product of a plain list the data the alert gives once', () => {
    const alert = stored('2026_81');
    expect(alert.products).toHaveLength(8);
    expect(alert.products[0]).toEqual({
      name: 'Leche Fresca Entera Priégola 1 Litro',
      brand: 'Priégola',
      format: 'envasado en brick de cartón',
      lots: '299, 300, 302, 303, 307, 308, 309, 310',
    });
  });

  it('builds alerts that fit the stored schema', () => {
    for (const id of [
      '2026_89',
      '2026_84',
      '2026_83',
      '2026_87_ampliacion',
      '2026_81',
      '2026_78',
    ]) {
      expect(foodAlertSchema.safeParse({ ...stored(id), fetchedAt: new Date() }).success).toBe(
        true,
      );
    }
  });

  it('copes with a page that has no details', () => {
    expect(parseAlertPage('<main><h1> Alerta </h1></main>')).toEqual({
      title: 'Alerta',
      publishedAt: null,
      category: null,
      summary: '',
      products: [],
    });
  });
});
