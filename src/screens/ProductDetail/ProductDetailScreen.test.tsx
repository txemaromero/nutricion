import { screen } from '@testing-library/react-native';

import {
  makeProfile,
  makeSession,
  renderScreen,
  testQueryClient,
} from '@/__testUtils__/renderWithProviders';
import { queryKeys } from '@/app/queryClient';
import { makeProduct } from '@/domain/__testUtils__/makeProduct';
import { normalizeOffProduct } from '@/domain/product';
import { loadOffFixture } from '@/domain/product/__fixtures__/loadOffFixture';
import type { LookupResult } from '@/services/scanService';
import type { Product } from '@/types';

import { ProductDetailScreen } from './ProductDetailScreen';

jest.mock('@/data/firebase/catalogRepo', () => ({
  fetchCatalog: jest.fn().mockRejectedValue(new Error('offline')),
}));
jest.mock('@/data/firebase/productsRepo');

function fixtureProduct(barcode: string): Product {
  const result = normalizeOffProduct(barcode, loadOffFixture(barcode).body);
  if (!result.found) throw new Error('fixture');
  return result.product;
}

async function renderDetail(lookup: LookupResult, conditionIds: string[] = [], barcode?: string) {
  const queryClient = testQueryClient();
  const code = barcode ?? lookup?.product.barcode ?? '8419999999998';
  queryClient.setQueryData(queryKeys.product(code), lookup);
  await renderScreen('ProductDetail', ProductDetailScreen, {
    session: makeSession({ profile: makeProfile({ conditionIds }) }),
    queryClient,
    params: { barcode: code },
  });
}

describe('ProductDetailScreen', () => {
  it('explains the verdict per condition with reasons and advice', async () => {
    await renderDetail({ product: fixtureProduct('3017620422003'), source: 'off' }, [
      'diabetes',
      'alergia-leche',
    ]);
    expect(screen.getByTestId('detail-verdict')).toHaveAccessibleName(
      'No recomendado para tu perfil',
    );
    expect(screen.getByText('Diabetes')).toBeOnTheScreen();
    expect(
      screen.getByText('• Alto contenido en azúcares (más de 22,5 g por 100 g)'),
    ).toBeOnTheScreen();
    expect(screen.getByTestId('advice-diabetes-limitar-azucares')).toBeOnTheScreen();
    expect(screen.getByText('Alergia a la leche')).toBeOnTheScreen();
    expect(screen.getByText('• Contiene leche')).toBeOnTheScreen();
  });

  it('shows nutrition with traffic-light words, allergens in Spanish, NOVA and source', async () => {
    await renderDetail({ product: fixtureProduct('3017620422003'), source: 'cache' });
    expect(screen.getByTestId('nutrient-sugars')).toHaveAccessibleName('Azúcares, 56,3 g, Alto');
    expect(screen.getByTestId('nutrient-salt')).toHaveAccessibleName('Sal, 0,1 g, Bajo');
    // Grouping of 4-digit numbers differs between Intl engines (CLDR: no grouping in Spanish).
    expect(screen.getByTestId('nutrient-energy')).toHaveAccessibleName(
      /^Energía, 539 kcal \/ 2\.?252 kJ$/,
    );
    expect(screen.getByText('Leche, Frutos de cáscara, Soja')).toBeOnTheScreen();
    expect(screen.getByText('No declara trazas.')).toBeOnTheScreen();
    expect(screen.getByText('Grupo 4: productos ultraprocesados')).toBeOnTheScreen();
    expect(screen.getByTestId('detail-source')).toHaveTextContent(/copia de Open Food Facts/);
    expect(screen.getByTestId('medical-disclaimer')).toBeOnTheScreen();
  });

  it('uses per 100 ml and drink thresholds for beverages', async () => {
    await renderDetail({ product: fixtureProduct('90162602'), source: 'off' });
    expect(screen.getByText('por 100 ml')).toBeOnTheScreen();
    expect(screen.getByTestId('nutrient-sugars')).toHaveAccessibleName('Azúcares, 11 g, Medio');
  });

  it('says which data is missing and when allergens are unknown', async () => {
    await renderDetail({ product: fixtureProduct('03465653'), source: 'off' }, ['gluten']);
    expect(screen.getByText('Faltan datos de: alérgenos, trazas')).toBeOnTheScreen();
    expect(screen.getAllByText('Sin información de alérgenos.')).toHaveLength(2);
    expect(screen.getByText('Nutri-Score no aplicable a este tipo de producto')).toBeOnTheScreen();
    expect(screen.getAllByText('Sin datos').length).toBeGreaterThan(0);
  });

  it('explains the data it deduced: plain water has no sugars', async () => {
    await renderDetail({ product: fixtureProduct('5449000120731'), source: 'cache' }, ['diabetes']);
    expect(screen.getByTestId('deduced-data')).toHaveTextContent(
      /Es agua: no tiene azúcares, grasas ni alcohol\./,
    );
    expect(screen.queryByText(/Faltan datos de/)).toBeNull();
  });

  it('marks app-calculated Nutri-Scores and user products', async () => {
    await renderDetail({
      product: makeProduct({
        source: 'user',
        nutriScore: { grade: 'b', score: 1, source: 'calculated' },
      }),
      source: 'user',
    });
    expect(screen.getByText('Calculado por la app')).toBeOnTheScreen();
    expect(screen.getByTestId('detail-source')).toHaveTextContent(
      'Registrado por un usuario de la app',
    );
    expect(screen.getByText(/No has indicado patologías/)).toBeOnTheScreen();
  });

  it('shows a message when the product does not exist', async () => {
    await renderDetail(null);
    expect(screen.getByText('No se ha encontrado la información del producto.')).toBeOnTheScreen();
  });
});
