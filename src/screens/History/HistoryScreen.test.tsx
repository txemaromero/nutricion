import { fireEvent, screen } from '@testing-library/react-native';

import { makeProfile, makeSession, renderScreen } from '@/__testUtils__/renderWithProviders';
import * as historyRepo from '@/data/firebase/historyRepo';
import * as productsRepo from '@/data/firebase/productsRepo';
import type { HistoryEntry } from '@/types';

import { HISTORY_PAGE_SIZE, HistoryScreen } from './HistoryScreen';

jest.mock('@/data/firebase/historyRepo');
jest.mock('@/data/firebase/productsRepo');
jest.mock('@/data/firebase/catalogRepo', () => ({
  fetchCatalog: jest.fn().mockRejectedValue(new Error('offline')),
}));

const history = jest.mocked(historyRepo);

const entry = (i: number, overrides: Partial<HistoryEntry> = {}): HistoryEntry => ({
  barcode: String(10000000 + i),
  productName: `Producto ${i}`,
  brand: i % 2 === 0 ? 'Hacendado' : 'Pascual',
  nutriScoreGrade: null,
  nutriScoreSource: null,
  globalVerdict: (['APTO', 'PRECAUCION', 'NO_RECOMENDADO'] as const)[i % 3],
  verdicts: {},
  conditionIdsAtScan: [],
  scannedAt: new Date(2026, 11, 15 - (i % 10)),
  count: (i % 3) + 1,
  ...overrides,
});

async function renderHistory(entries: HistoryEntry[]) {
  history.listHistory.mockResolvedValue(entries);
  jest.mocked(productsRepo.getProduct).mockResolvedValue(null);
  await renderScreen('History', HistoryScreen, {
    session: makeSession({ profile: makeProfile({ conditionIds: [] }) }),
  });
  await screen.findByTestId('history-total');
}

describe('HistoryScreen', () => {
  it('pages the list and reveals more with an explicit button', async () => {
    await renderHistory(Array.from({ length: 45 }, (_, i) => entry(i)));
    expect(screen.getByText('45 productos')).toBeOnTheScreen();
    expect(screen.getAllByRole('button', { name: /^Producto \d+\./ })).toHaveLength(
      HISTORY_PAGE_SIZE,
    );
    expect(screen.getByTestId('history-showing')).toHaveTextContent('Mostrando 20 de 45');
    await fireEvent.press(screen.getByTestId('btn-load-more'));
    expect(screen.getByTestId('history-showing')).toHaveTextContent('Mostrando 40 de 45');
    await fireEvent.press(screen.getByTestId('btn-load-more'));
    expect(screen.queryByTestId('btn-load-more')).toBeNull();
    // 45 rendered rows take ~5 s on a busy machine: past Jest's default limit.
  }, 15_000);

  it('filters by verdict', async () => {
    await renderHistory(Array.from({ length: 9 }, (_, i) => entry(i)));
    await fireEvent.press(screen.getByTestId('filter-NO_RECOMENDADO'));
    expect(screen.getByText('3 productos')).toBeOnTheScreen();
    expect(screen.getByTestId('filter-NO_RECOMENDADO')).toBeChecked();
    await fireEvent.press(screen.getByTestId('filter-all'));
    expect(screen.getByText('9 productos')).toBeOnTheScreen();
  });

  it('searches by product name or brand, ignoring accents and case', async () => {
    await renderHistory([
      entry(1, { productName: 'Café molido', brand: 'Marcilla' }),
      entry(2, { productName: 'Leche entera', brand: 'Pascual' }),
    ]);
    await fireEvent.changeText(screen.getByTestId('input-history-search'), 'CAFE');
    expect(screen.getByText('1 producto')).toBeOnTheScreen();
    expect(screen.getByText('Café molido')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId('input-history-search'), 'pascual');
    expect(screen.getByText('Leche entera')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId('input-history-search'), 'nada');
    expect(screen.getByText('No hay productos que coincidan con la búsqueda.')).toBeOnTheScreen();
  });

  it('shows the last scan date and the number of times consulted', async () => {
    await renderHistory([entry(2, { count: 3, scannedAt: new Date(2026, 11, 13) })]);
    expect(
      screen.getByText(/Última consulta: 13\/12\/2026 · Consultado 3 veces/),
    ).toBeOnTheScreen();
  });
});
