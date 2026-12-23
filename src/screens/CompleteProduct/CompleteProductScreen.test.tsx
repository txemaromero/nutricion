import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import {
  makeProfile,
  makeSession,
  renderScreen,
  testQueryClient,
} from '@/__testUtils__/renderWithProviders';
import { queryKeys } from '@/app/queryClient';
import * as completionsRepo from '@/data/firebase/completionsRepo';
import * as historyRepo from '@/data/firebase/historyRepo';
import { normalizeOffProduct } from '@/domain/product';
import { loadOffFixture } from '@/domain/product/__fixtures__/loadOffFixture';
import type { Product, ProductCompletion } from '@/types';

import { ProductDetailScreen } from '../ProductDetail/ProductDetailScreen';
import { CompleteProductScreen } from './CompleteProductScreen';

jest.mock('@/data/firebase/catalogRepo', () => ({
  fetchCatalog: jest.fn().mockRejectedValue(new Error('offline')),
}));
jest.mock('@/data/firebase/productsRepo');
jest.mock('@/data/firebase/completionsRepo');
jest.mock('@/data/firebase/historyRepo');

const completions = jest.mocked(completionsRepo);
const history = jest.mocked(historyRepo);

/** A beer from Open Food Facts with no nutrition table nor ingredients. */
const BEER = '03465653';
function beer(): Product {
  const result = normalizeOffProduct(BEER, loadOffFixture(BEER).body);
  if (!result.found) throw new Error('fixture');
  return result.product;
}

async function renderDetail(saved: ProductCompletion[] = []) {
  const queryClient = testQueryClient();
  queryClient.setQueryData(queryKeys.product(BEER), { product: beer(), source: 'cache' });
  queryClient.setQueryData(queryKeys.completions('u1'), saved);
  await renderScreen('ProductDetail', ProductDetailScreen, {
    session: makeSession({ profile: makeProfile({ conditionIds: ['diabetes', 'gluten'] }) }),
    queryClient,
    params: { barcode: BEER },
    extraScreens: { CompleteProduct: CompleteProductScreen },
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  completions.listCompletions.mockResolvedValue([]);
  completions.saveCompletion.mockResolvedValue();
  completions.deleteCompletion.mockResolvedValue();
  history.reevaluateHistoryEntry.mockResolvedValue(true);
});

describe('Completar datos (D-27)', () => {
  it('offers to copy the missing data and turns "Sin datos" into a verdict', async () => {
    await renderDetail();
    expect(screen.getByTestId('detail-verdict')).toHaveTextContent(/Faltan datos para evaluarlo/);
    await fireEvent.press(screen.getByTestId('btn-complete-data'));
    await screen.findByTestId('screen-complete-product');

    // Only what the evaluation lacks and the packaging shows.
    expect(screen.getByTestId('input-complete-sugars')).toBeOnTheScreen();
    expect(screen.queryByTestId('input-complete-saturatedFat')).toBeNull();
    expect(screen.getByTestId('radio-complete-allergens-unknown')).toBeChecked();

    await fireEvent.changeText(screen.getByTestId('input-complete-sugars'), '0,3');
    await fireEvent.press(screen.getByTestId('radio-complete-allergens-some'));
    await fireEvent.press(screen.getByTestId('complete-allergen-gluten'));
    await fireEvent.press(screen.getByTestId('radio-complete-traces-none'));
    await fireEvent.press(screen.getByTestId('btn-save-completion'));

    await waitFor(() =>
      expect(completions.saveCompletion).toHaveBeenCalledWith(expect.anything(), 'u1', {
        barcode: BEER,
        nutriments: { sugars100g: 0.3 },
        allergens: ['en:gluten'],
        traces: [],
      }),
    );
    expect(history.reevaluateHistoryEntry).toHaveBeenCalledWith(
      expect.anything(),
      'u1',
      BEER,
      expect.objectContaining({
        globalVerdict: 'NO_RECOMENDADO',
        verdicts: expect.objectContaining({ diabetes: 'APTO', gluten: 'NO_RECOMENDADO' }),
      }),
    );

    // Back in the detail, the evaluation uses the user's data and says so.
    await screen.findByTestId('screen-product-detail');
    expect(screen.getByTestId('detail-verdict')).toHaveTextContent(/No recomendado/);
    expect(screen.getByTestId('completed-data')).toHaveTextContent(/azúcares, alérgenos, trazas/);
  });

  it('never saves an empty form', async () => {
    await renderDetail();
    await fireEvent.press(screen.getByTestId('btn-complete-data'));
    await screen.findByTestId('screen-complete-product');
    await fireEvent.press(screen.getByTestId('btn-save-completion'));
    expect(await screen.findByText('Rellena al menos un dato')).toBeOnTheScreen();
    expect(completions.saveCompletion).not.toHaveBeenCalled();
  });

  it('edits and removes what the user added', async () => {
    await renderDetail([{ barcode: BEER, nutriments: { sugars100g: 0.3 }, updatedAt: new Date() }]);
    expect(screen.getByTestId('completed-data')).toHaveTextContent(/azúcares/);
    await fireEvent.press(screen.getByTestId('btn-edit-completion'));
    await screen.findByTestId('screen-complete-product');
    expect(screen.getByTestId('input-complete-sugars')).toHaveDisplayValue('0,3');

    await fireEvent.press(screen.getByTestId('btn-remove-completion'));
    await waitFor(() =>
      expect(completions.deleteCompletion).toHaveBeenCalledWith(expect.anything(), 'u1', BEER),
    );
    await screen.findByTestId('screen-product-detail');
    expect(screen.queryByTestId('completed-data')).toBeNull();
    expect(screen.getByTestId('btn-complete-data')).toBeOnTheScreen();
  });

  it('reports a failed save and keeps the form', async () => {
    completions.saveCompletion.mockRejectedValue(new Error('denied'));
    await renderDetail();
    await fireEvent.press(screen.getByTestId('btn-complete-data'));
    await screen.findByTestId('screen-complete-product');
    await fireEvent.changeText(screen.getByTestId('input-complete-sugars'), '2');
    await fireEvent.press(screen.getByTestId('btn-save-completion'));
    expect(await screen.findByTestId('complete-error')).toBeOnTheScreen();
    expect(screen.getByTestId('input-complete-sugars')).toHaveDisplayValue('2');
  });
});
