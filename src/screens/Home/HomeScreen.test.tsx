import { act, fireEvent, screen } from '@testing-library/react-native';
import { AppState } from 'react-native';

import { MainTabs } from '@/app/navigation/MainTabs';
import { makeProfile, makeSession, renderWithProviders } from '@/__testUtils__/renderWithProviders';
import * as alertsRepo from '@/data/firebase/alertsRepo';
import * as historyRepo from '@/data/firebase/historyRepo';
import * as productsRepo from '@/data/firebase/productsRepo';
import { makeProduct } from '@/domain/__testUtils__/makeProduct';
import type { HistoryEntry } from '@/types';

jest.mock('@/data/firebase/historyRepo');
jest.mock('@/data/firebase/alertsRepo');
jest.mock('@/data/firebase/productsRepo');
jest.mock('@/data/firebase/catalogRepo', () => ({
  fetchCatalog: jest.fn().mockRejectedValue(new Error('offline')),
}));

const history = jest.mocked(historyRepo);
const products = jest.mocked(productsRepo);
const now = Date.now();

const entry = (barcode: string, overrides: Partial<HistoryEntry> = {}): HistoryEntry => ({
  barcode,
  productName: `Producto ${barcode}`,
  nutriScoreGrade: null,
  nutriScoreSource: null,
  globalVerdict: 'APTO',
  verdicts: { general: 'APTO' },
  conditionIdsAtScan: ['diabetes'],
  scannedAt: new Date(now - 86_400_000),
  count: 1,
  ...overrides,
});

const listed = (id: string) => ({
  id,
  url: `https://www.aesan.gob.es/alertas/${id}`,
  title: `Alerta ${id}`,
  publishedAt: new Date(now - 86_400_000),
  category: 'general' as const,
  kind: 'alert' as const,
  allergens: [],
  summary: '',
  products: [],
  fetchedAt: new Date(now),
});

const session = (overrides = {}) =>
  makeSession({
    profile: makeProfile({ nombre: 'Ana', conditionIds: ['diabetes'], ...overrides }),
  });

beforeEach(() => {
  jest.clearAllMocks();
  products.getProduct.mockResolvedValue(null);
  jest.mocked(alertsRepo).listRecentAlerts.mockResolvedValue([]);
});

describe('HomeScreen', () => {
  it('warns about new food alerts at the top, and keeps a way to them otherwise (D-33)', async () => {
    history.listHistory.mockResolvedValue([]);
    jest
      .mocked(alertsRepo)
      .listRecentAlerts.mockResolvedValue([listed('2026_1'), listed('2026_2')]);
    const view = await renderWithProviders(<MainTabs />, { session: session() });
    expect(
      await screen.findByText('Hay 2 alertas alimentarias nuevas que te afectan.'),
    ).toBeOnTheScreen();
    expect(screen.queryByTestId('card-alerts')).toBeNull();
    await view.unmount();

    jest.mocked(alertsRepo).listRecentAlerts.mockResolvedValue([]);
    await renderWithProviders(<MainTabs />, { session: session() });
    expect(
      await screen.findByText('No hay alertas alimentarias nuevas para ti.'),
    ).toBeOnTheScreen();
    expect(screen.queryByTestId('banner-alerts')).toBeNull();
  });

  it('looks for new food alerts when the app comes back to the front, if its copy is old (D-33)', async () => {
    history.listHistory.mockResolvedValue([]);
    // Already a mock in the React Native preset: only its calls are read.
    const addListener = jest.mocked(AppState.addEventListener);
    await renderWithProviders(<MainTabs />, { session: session() });
    expect(
      await screen.findByText('No hay alertas alimentarias nuevas para ti.'),
    ).toBeOnTheScreen();
    jest.mocked(alertsRepo).listRecentAlerts.mockResolvedValue([listed('2026_1')]);
    const toFront = () =>
      act(() => {
        for (const [type, handler] of addListener.mock.calls) {
          if (type === 'change') handler('active');
        }
      });

    await toFront();
    expect(alertsRepo.listRecentAlerts).toHaveBeenCalledTimes(1);

    jest.spyOn(Date, 'now').mockReturnValue(now + 31 * 60 * 1000);
    await toFront();
    expect(
      await screen.findByText('Hay 1 alerta alimentaria nueva que te afecta.'),
    ).toBeOnTheScreen();
    expect(alertsRepo.listRecentAlerts).toHaveBeenCalledTimes(2);
    jest.mocked(Date.now).mockRestore();
  });

  it('greets the user by name according to the time of day', async () => {
    history.listHistory.mockResolvedValue([]);
    await renderWithProviders(<MainTabs />, { session: session() });
    expect(screen.getByTestId('home-greeting')).toHaveTextContent(
      /^¡(Buenos días|Buenas tardes|Buenas noches), Ana!$/,
    );
  });

  it('shows a friendly empty state that leads to the scanner', async () => {
    history.listHistory.mockResolvedValue([]);
    await renderWithProviders(<MainTabs />, { session: session() });
    expect(await screen.findByText('Aún no has consultado ningún producto')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('home-empty-action'));
    expect(await screen.findByTestId('screen-scan')).toBeOnTheScreen();
    // Let the scanner finish its first render before the test environment closes.
    expect(await screen.findByTestId('btn-manual')).toBeOnTheScreen();
  });

  it('lists the last 3 products, the chart and the habits for the user conditions', async () => {
    history.listHistory.mockResolvedValue([
      entry('1', { globalVerdict: 'NO_RECOMENDADO' }),
      entry('2', { globalVerdict: 'PRECAUCION' }),
      entry('3'),
      entry('4', { scannedAt: new Date(now - 60 * 86_400_000) }),
    ]);
    await renderWithProviders(<MainTabs />, { session: session() });

    expect(await screen.findByText('Producto 1')).toBeOnTheScreen();
    expect(screen.getByText('Producto 3')).toBeOnTheScreen();
    expect(screen.queryByText('Producto 4')).toBeNull();

    // 30 days by default: 4th entry (60 days ago) is not counted.
    expect(screen.getByTestId('verdict-chart')).toHaveAccessibleName(
      /\(30 días\): 1 aptos, 1 con precaución, 1 no recomendados y 0 sin datos/,
    );
    await fireEvent.press(screen.getByTestId('range-all'));
    expect(screen.getByTestId('verdict-chart')).toHaveAccessibleName(/\(Todo\): 2 aptos/);

    expect(screen.getByTestId('habit-diabetes-limitar-azucares')).toBeOnTheScreen();
    expect(screen.getByTestId('habit-general-poco-procesados')).toBeOnTheScreen();
    expect(screen.queryByTestId('habit-gluten-sello')).toBeNull();
  });

  it('recalculates verdicts when the conditions changed since the scan', async () => {
    history.listHistory.mockResolvedValue([
      entry('8410000000001', { globalVerdict: 'APTO', conditionIdsAtScan: [] }),
    ]);
    products.getProduct.mockResolvedValue({
      ...makeProduct({ nutriments: { sugars100g: 40 } }),
      fetchedAt: new Date(),
      updatedAt: new Date(),
    });
    await renderWithProviders(<MainTabs />, { session: session() });
    expect(await screen.findByText('No recomendado')).toBeOnTheScreen();
  });

  it('keeps showing saved history when a refresh fails (offline)', async () => {
    const { testQueryClient } = jest.requireActual('@/__testUtils__/renderWithProviders');
    const queryClient = testQueryClient();
    queryClient.setQueryData(['history', 'u1'], [entry('1', { globalVerdict: 'PRECAUCION' })]);
    history.listHistory.mockRejectedValue(new Error('offline'));
    await renderWithProviders(<MainTabs />, { session: session(), queryClient });
    await queryClient.invalidateQueries({ queryKey: ['history', 'u1'] }).catch(() => undefined);
    expect(await screen.findByTestId('banner-saved-data')).toBeOnTheScreen();
    expect(screen.getByText('Producto 1')).toBeOnTheScreen();
  });

  it('offers to retry when the history cannot be loaded', async () => {
    history.listHistory.mockRejectedValue(new Error('offline'));
    await renderWithProviders(<MainTabs />, { session: session() });
    expect(await screen.findByText('No se ha podido cargar tu historial.')).toBeOnTheScreen();
  });
});
