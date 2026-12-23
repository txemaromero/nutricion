import { SEED_RULES } from '../suitability/seed';
import type { FoodAlert } from '@/types';

import { alertAllergens, detectAllergens } from './allergens';
import { alertCategoryOf, alertKindOf } from './classify';
import { allergensOfConditions, alertsForProfile, unseenAlerts } from './relevance';
import { buildAlert, syncFoodAlerts, type AlertPage, type ListedAlert } from './sync';

const alert = (over: Partial<FoodAlert>): FoodAlert => ({
  id: '2026_1',
  url: 'https://www.aesan.gob.es/alertas/2026_1',
  title: 'Alerta',
  publishedAt: new Date('2026-11-20T12:00:00Z'),
  category: 'general',
  kind: 'alert',
  allergens: [],
  summary: '',
  products: [],
  fetchedAt: new Date('2026-11-21T00:00:00Z'),
  ...over,
});

describe('alertCategoryOf and alertKindOf (D-33)', () => {
  it('reads the three AESAN sections', () => {
    expect(alertCategoryOf('Alertas alimentarias de interés para toda la población')).toBe(
      'general',
    );
    expect(
      alertCategoryOf(
        'Alertas alimentarias para personas con alergias, intolerancias u otros efectos adversos a determinadas sustancias',
      ),
    ).toBe('allergy');
    expect(
      alertCategoryOf('Alertas alimentarias para personas que consumen complementos alimenticios'),
    ).toBe('supplements');
  });

  it('tells new alerts from updates and withdrawals', () => {
    expect(alertKindOf('Alerta por presencia de Listeria en jamón cocido')).toBe('alert');
    expect(alertKindOf('Ampliación de información sobre la alerta por Salmonella')).toBe('update');
    expect(alertKindOf('Retirada de la alerta por presencia de sulfitos no declarados')).toBe(
      'withdrawal',
    );
  });
});

describe('alertAllergens (D-33)', () => {
  it('reads who the warning is for', () => {
    expect(
      alertAllergens(
        'Advertencia para personas con alergia a la soja y/o el cachuete e intolerancia a los sulfitos: presencia en helados',
        '',
      ),
    ).toEqual(['en:soybeans', 'en:peanuts', 'en:sulphur-dioxide-and-sulphites']);
    expect(
      alertAllergens('Advertencia para personas con alergia a la mostaza: noodles', ''),
    ).toEqual(['en:mustard']);
  });

  it('takes what was found, not the product it was found in', () => {
    // "gamba" names the product: a shellfish allergy is not what this is about.
    expect(
      alertAllergens(
        'Retirada de la alerta por presencia de sulfitos no declarados en el etiquetado de gamba blanca',
        '',
      ),
    ).toEqual(['en:sulphur-dioxide-and-sulphites']);
    expect(alertAllergens('Alerta', 'Se ha detectado la presencia de huevo en surimi.')).toEqual([
      'en:eggs',
    ]);
  });

  it('falls back to the whole title, and finds nothing in unrelated text', () => {
    expect(alertAllergens('Leche de avena con gluten', '')).toEqual(['en:milk', 'en:gluten']);
    expect(detectAllergens('Alerta por fragmentos de vidrio en mermelada')).toEqual([]);
    // Whole words only: "manipulado" is not peanut ("maní").
    expect(detectAllergens('Producto manipulado en origen')).toEqual([]);
  });
});

describe('alertsForProfile (D-33)', () => {
  const general = alert({ id: '2026_1', category: 'general' });
  const mustard = alert({ id: '2026_2', category: 'allergy', allergens: ['en:mustard'] });
  const milk = alert({ id: '2026_3', category: 'allergy', allergens: ['en:milk'] });
  const unknown = alert({ id: '2026_4', category: 'allergy', allergens: [] });
  const supplement = alert({ id: '2026_5', category: 'supplements' });
  const all = [general, mustard, milk, unknown, supplement];

  it('reads the allergens of each condition from the rule catalog', () => {
    expect([...allergensOfConditions(['lactosa'], SEED_RULES)]).toEqual(['en:milk']);
    expect(allergensOfConditions(['diabetes'], SEED_RULES).size).toBe(0);
    expect(allergensOfConditions(['alergia-verduras-frutas'], SEED_RULES).has('en:mustard')).toBe(
      true,
    );
  });

  it('gives everyone the general alerts, and allergy alerts only to whom they concern', () => {
    const ids = (conditions: string[]) =>
      alertsForProfile(all, conditions, SEED_RULES).map((a) => a.id);
    expect(ids(['diabetes'])).toEqual(['2026_1']);
    expect(ids([])).toEqual(['2026_1']);
    expect(ids(['alergia-verduras-frutas']).sort()).toEqual(['2026_1', '2026_2', '2026_4']);
    // Lactose intolerance also wants milk alerts.
    expect(ids(['lactosa']).sort()).toEqual(['2026_1', '2026_3', '2026_4']);
  });

  it('lists the newest first and tells which are unseen', () => {
    const older = alert({ id: '2026_0', publishedAt: new Date('2026-01-01T12:00:00Z') });
    const newer = alert({ id: '2026_9', publishedAt: new Date('2026-12-01T12:00:00Z') });
    const sorted = alertsForProfile([older, newer], [], SEED_RULES);
    expect(sorted.map((a) => a.id)).toEqual(['2026_9', '2026_0']);
    expect(unseenAlerts(sorted, new Set(['2026_9'])).map((a) => a.id)).toEqual(['2026_0']);
  });
});

describe('syncFoodAlerts (D-33)', () => {
  const listed = (id: string, category: ListedAlert['category'] = 'general'): ListedAlert => ({
    id,
    url: `https://www.aesan.gob.es/alertas/${id}`,
    title: `Título ${id}`,
    publishedAt: new Date('2026-11-20T12:00:00Z'),
    category,
  });
  const page = (over: Partial<AlertPage> = {}): AlertPage => ({
    title: 'Advertencia para personas con alergia a la mostaza: noodles',
    publishedAt: new Date('2026-11-27T12:00:00Z'),
    category: 'allergy',
    summary: 'Resumen',
    products: [{ name: 'Organic Soba Noodles', brand: 'Hakubaku' }],
    ...over,
  });

  it('builds the stored alert from the list and the page', () => {
    expect(buildAlert(listed('2026_89'), page({ distribution: 'Cataluña' }))).toEqual({
      id: '2026_89',
      url: 'https://www.aesan.gob.es/alertas/2026_89',
      title: 'Advertencia para personas con alergia a la mostaza: noodles',
      publishedAt: new Date('2026-11-27T12:00:00Z'),
      category: 'allergy',
      kind: 'alert',
      allergens: ['en:mustard'],
      summary: 'Resumen',
      products: [{ name: 'Organic Soba Noodles', brand: 'Hakubaku' }],
      distribution: 'Cataluña',
    });
    // What the page does not say comes from the list; only allergy alerts get allergens.
    const fromList = buildAlert(
      listed('2026_81'),
      page({ title: '', publishedAt: null, category: null }),
    );
    expect(fromList).toMatchObject({
      title: 'Título 2026_81',
      category: 'general',
      allergens: [],
      publishedAt: new Date('2026-11-20T12:00:00Z'),
    });
    expect(fromList).not.toHaveProperty('distribution');
  });

  it('reads and saves only the alerts not stored yet, pausing between pages', async () => {
    const save = jest.fn().mockResolvedValue(undefined);
    const pause = jest.fn().mockResolvedValue(undefined);
    const fetchAlert = jest.fn().mockResolvedValue(page());
    const result = await syncFoodAlerts({
      fetchList: async () => [listed('2026_3'), listed('2026_2'), listed('2026_1')],
      fetchAlert,
      knownIds: async () => new Set(['2026_2']),
      save,
      pause,
    });
    expect(result).toEqual({ listed: 3, added: ['2026_3', '2026_1'], failed: [] });
    expect(fetchAlert).toHaveBeenCalledTimes(2);
    expect(pause).toHaveBeenCalledTimes(1);
    expect(save.mock.calls.map(([a]) => a.id)).toEqual(['2026_3', '2026_1']);
  });

  it('goes on after a page that fails, and reads at most maxNew pages', async () => {
    const fetchAlert = jest
      .fn()
      .mockRejectedValueOnce(new Error('HTTP 500'))
      .mockResolvedValue(page());
    const result = await syncFoodAlerts({
      fetchList: async () => ['2026_4', '2026_3', '2026_2', '2026_1'].map((id) => listed(id)),
      fetchAlert,
      knownIds: async () => new Set(),
      save: jest.fn().mockResolvedValue(undefined),
      maxNew: 3,
    });
    expect(result).toEqual({ listed: 4, added: ['2026_3', '2026_2'], failed: ['2026_4'] });
  });

  it('treats an empty list as a changed page, never as "no alerts"', async () => {
    await expect(
      syncFoodAlerts({
        fetchList: async () => [],
        fetchAlert: jest.fn(),
        knownIds: jest.fn(),
        save: jest.fn(),
      }),
    ).rejects.toThrow('the page may have changed');
  });
});
