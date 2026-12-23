import { fireEvent, screen } from '@testing-library/react-native';
import type { ComponentType } from 'react';

import { collectA11yIssues, countInteractive } from '@/__testUtils__/a11yAudit';
import {
  makeProfile,
  makeSession,
  renderScreen,
  renderWithProviders,
  testQueryClient,
} from '@/__testUtils__/renderWithProviders';
import { MainTabs } from '@/app/navigation/MainTabs';
import type { RootStackParamList } from '@/app/navigation/types';
import { queryKeys } from '@/app/queryClient';
import * as historyRepo from '@/data/firebase/historyRepo';
import { normalizeOffProduct } from '@/domain/product';
import { loadOffFixture } from '@/domain/product/__fixtures__/loadOffFixture';

import { AlertsScreen } from './Alerts/AlertsScreen';
import { ChangeEmailScreen } from './ChangeEmail/ChangeEmailScreen';
import { ChangePasswordScreen } from './ChangePassword/ChangePasswordScreen';
import { ConditionsScreen } from './Conditions/ConditionsScreen';
import { HistoryScreen } from './History/HistoryScreen';
import { LoginScreen } from './Login/LoginScreen';
import { PersonalDataScreen } from './PersonalData/PersonalDataScreen';
import { PrivacyScreen } from './Privacy/PrivacyScreen';
import { CompleteProductScreen } from './CompleteProduct/CompleteProductScreen';
import { ProductDetailScreen } from './ProductDetail/ProductDetailScreen';
import { RegisterScreen } from './Register/RegisterScreen';
import { RegisterProductScreen } from './RegisterProduct/RegisterProductScreen';
import { WelcomeScreen } from './Welcome/WelcomeScreen';

jest.mock('@/data/firebase/historyRepo');
jest.mock('@/data/firebase/productsRepo');
jest.mock('@/data/firebase/catalogRepo', () => ({
  fetchCatalog: jest.fn().mockRejectedValue(new Error('offline')),
}));

const nutella = normalizeOffProduct('3017620422003', loadOffFixture('3017620422003').body);
const product = nutella.found ? nutella.product : undefined;

beforeEach(() => {
  jest.mocked(historyRepo.listHistory).mockResolvedValue([
    {
      barcode: '3017620422003',
      productName: 'Nutella',
      nutriScoreGrade: 'e',
      nutriScoreSource: 'off',
      globalVerdict: 'NO_RECOMENDADO',
      verdicts: {},
      conditionIdsAtScan: ['diabetes'],
      scannedAt: new Date(),
      count: 2,
    },
  ]);
});

function expectAccessible(minControls: number) {
  const root = screen.root as never;
  expect(collectA11yIssues(root)).toEqual([]);
  expect(countInteractive(root)).toBeGreaterThanOrEqual(minControls);
}

const session = () => makeSession({ profile: makeProfile({ conditionIds: ['diabetes'] }) });

describe('accessibility audit: every control has a role and a name', () => {
  // Every row has 4 items: Jest would treat a missing one as the `done` callback.
  it.each<[keyof RootStackParamList, ComponentType<any>, number, object | undefined]>([
    ['Welcome', WelcomeScreen, 2, undefined],
    ['Login', LoginScreen, 4, undefined],
    ['Register', RegisterScreen, 6, undefined],
    ['Privacy', PrivacyScreen, 2, undefined],
    ['PersonalData', PersonalDataScreen, 4, undefined],
    ['Conditions', ConditionsScreen, 13, undefined],
    ['History', HistoryScreen, 5, undefined],
    ['ChangePassword', ChangePasswordScreen, 4, undefined],
    ['ChangeEmail', ChangeEmailScreen, 2, undefined],
    ['Alerts', AlertsScreen, 1, undefined],
    ['RegisterProduct', RegisterProductScreen, 20, { barcode: '8419999999998' }],
  ])('%s', async (name, component, minControls, params) => {
    await renderScreen(name, component, { session: session(), params });
    if (name === 'History') await screen.findByTestId('history-3017620422003');
    expectAccessible(minControls);
  });

  it('ProductDetail', async () => {
    const queryClient = testQueryClient();
    queryClient.setQueryData(queryKeys.product('3017620422003'), { product, source: 'off' });
    await renderScreen('ProductDetail', ProductDetailScreen, {
      session: session(),
      queryClient,
      params: { barcode: '3017620422003' },
    });
    expectAccessible(1);
  });

  it('CompleteProduct', async () => {
    // A product without sugar data, so the form asks for it.
    const bare = {
      ...product!,
      nutriments: {},
      nutriScore: { source: 'off' as const },
      allergens: undefined,
      traces: undefined,
    };
    const queryClient = testQueryClient();
    queryClient.setQueryData(queryKeys.product(bare.barcode), { product: bare, source: 'off' });
    queryClient.setQueryData(queryKeys.completions('u1'), []);
    await renderScreen('CompleteProduct', CompleteProductScreen, {
      session: session(),
      queryClient,
      params: { barcode: bare.barcode },
    });
    // The sugars field (audited as a text field) and the save button.
    expect(screen.getByTestId('input-complete-sugars')).toBeOnTheScreen();
    expectAccessible(1);
  });

  it.each(['tab-home', 'tab-scan', 'tab-profile'])('main tab %s', async (tab) => {
    await renderWithProviders(<MainTabs />, { session: session() });
    await fireEvent.press(screen.getByTestId(tab));
    if (tab === 'tab-home') await screen.findByTestId('history-3017620422003');
    expectAccessible(3);
  });
});
