import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as BackgroundTask from 'expo-background-task';
import * as Notifications from 'expo-notifications';
import { Linking } from 'react-native';

import { makeProfile, makeSession, renderScreen } from '@/__testUtils__/renderWithProviders';
import * as alertsRepo from '@/data/firebase/alertsRepo';
import { readSeenAlerts } from '@/data/local/alertsState';
import type { FoodAlert } from '@/types';

import { AlertsScreen } from './AlertsScreen';

jest.mock('@/data/firebase/alertsRepo');
jest.mock('@/data/firebase/catalogRepo', () => ({
  fetchCatalog: jest.fn().mockRejectedValue(new Error('offline')),
}));
const repo = jest.mocked(alertsRepo);

const alert = (id: string, over: Partial<FoodAlert>): FoodAlert => ({
  id,
  url: `https://www.aesan.gob.es/alertas/${id}`,
  title: `Alerta ${id}`,
  publishedAt: new Date('2026-11-27T12:00:00Z'),
  category: 'general',
  kind: 'alert',
  allergens: [],
  summary: 'Resumen de la alerta.\nSegundo párrafo.',
  products: [],
  fetchedAt: new Date('2026-12-17T06:00:00Z'),
  ...over,
});

const ALERTS = [
  alert('2026_90', {
    title: 'Alerta por presencia de semillas de Abrus precatorius en paté',
    publishedAt: new Date('2026-12-16T12:00:00Z'),
  }),
  alert('2026_89', {
    title: 'Advertencia para personas con alergia a la mostaza: noodles',
    category: 'allergy',
    allergens: ['en:mustard'],
    products: [
      {
        name: 'Organic Soba Noodles',
        brand: 'Hakubaku',
        bestBefore: '01.06.2028',
        format: '270 g',
      },
    ],
  }),
  alert('2026_88', {
    title: 'Advertencia para personas con alergia a la leche: galletas',
    category: 'allergy',
    allergens: ['en:milk'],
  }),
  alert('2026_83', {
    title: 'Retirada de la alerta por sulfitos en gamba',
    kind: 'withdrawal',
    products: Array.from({ length: 5 }, (_, i) => ({ name: `Producto ${i + 1}` })),
  }),
];

const session = (conditionIds: string[]) => makeSession({ profile: makeProfile({ conditionIds }) });

async function renderAlerts(conditionIds = ['alergia-verduras-frutas']) {
  return renderScreen('Alerts', AlertsScreen, { session: session(conditionIds) });
}

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  repo.listRecentAlerts.mockResolvedValue(ALERTS);
});

describe('AlertsScreen (D-33)', () => {
  it("shows the general alerts and those of the user's allergies, newest first", async () => {
    await renderAlerts();
    expect(await screen.findByTestId('alert-2026_90')).toBeOnTheScreen();
    expect(screen.getByTestId('alert-2026_89')).toBeOnTheScreen();
    expect(screen.queryByTestId('alert-2026_88')).toBeNull();
    expect(screen.getAllByText('Nueva')).toHaveLength(3);
    expect(screen.getByText('Marca: Hakubaku')).toBeOnTheScreen();
    expect(screen.getByText('Consumo preferente: 01.06.2028')).toBeOnTheScreen();
    expect(screen.getByText('Publicada el 16 de diciembre de 2026')).toBeOnTheScreen();
    // Only the first paragraph of the summary.
    expect(screen.getAllByText('Resumen de la alerta.').length).toBeGreaterThan(0);
    expect(screen.queryByText('Segundo párrafo.')).toBeNull();
    // AESAN's reuse terms: the source and the date of the copy.
    expect(
      screen.getByText(
        'Fuente: Red de Alerta Alimentaria de AESAN (aesan.gob.es). Información copiada el 17 de diciembre de 2026.',
      ),
    ).toBeOnTheScreen();
  });

  it('says how many more products there are, and opens the alert on AESAN', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await renderAlerts();
    expect(await screen.findByText('Alerta retirada')).toBeOnTheScreen();
    expect(screen.getByText('Producto 3')).toBeOnTheScreen();
    expect(screen.queryByText('Producto 4')).toBeNull();
    expect(
      screen.getByText('Y 2 productos más: consúltalos en la web de AESAN.'),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('btn-alert-open-2026_89'));
    expect(open).toHaveBeenCalledWith('https://www.aesan.gob.es/alertas/2026_89');
  });

  it('shows only the general alerts to a user without allergies', async () => {
    await renderAlerts(['diabetes']);
    expect(await screen.findByTestId('alert-2026_90')).toBeOnTheScreen();
    expect(screen.queryByTestId('alert-2026_89')).toBeNull();
  });

  it('records the alerts as seen when the user leaves the screen', async () => {
    const view = await renderAlerts();
    await screen.findByTestId('alert-2026_90');
    await view.unmount();
    await waitFor(async () =>
      expect(await readSeenAlerts('u1')).toEqual(new Set(['2026_90', '2026_89', '2026_83'])),
    );
  });

  it('explains when there are no alerts, or when they cannot be loaded', async () => {
    repo.listRecentAlerts.mockResolvedValue([]);
    const first = await renderAlerts();
    expect(await screen.findByTestId('alerts-empty')).toBeOnTheScreen();
    await first.unmount();

    repo.listRecentAlerts.mockRejectedValue(new Error('offline'));
    await renderAlerts();
    expect(
      await screen.findByText(/No se han podido cargar las alertas/, {}, { timeout: 5000 }),
    ).toBeOnTheScreen();
  });

  it('turns the notifications on and off', async () => {
    jest
      .mocked(Notifications.getPermissionsAsync)
      .mockResolvedValue({ granted: true, canAskAgain: true } as never);
    await renderAlerts();
    await screen.findByTestId('alert-2026_90');
    await fireEvent.press(screen.getByTestId('check-alert-notifications'));
    await waitFor(() => expect(BackgroundTask.registerTaskAsync).toHaveBeenCalled());
    expect(screen.getByTestId('check-alert-notifications')).toBeChecked();
    await fireEvent.press(screen.getByTestId('check-alert-notifications'));
    await waitFor(() => expect(BackgroundTask.unregisterTaskAsync).toHaveBeenCalled());
  });

  it('explains how to give the permission when it is denied', async () => {
    jest
      .mocked(Notifications.getPermissionsAsync)
      .mockResolvedValue({ granted: false, canAskAgain: false } as never);
    await renderAlerts();
    await screen.findByTestId('alert-2026_90');
    await fireEvent.press(screen.getByTestId('check-alert-notifications'));
    expect(await screen.findByText(/Sin permiso para enviar notificaciones/)).toBeOnTheScreen();
    expect(BackgroundTask.registerTaskAsync).not.toHaveBeenCalled();
  });
});
