import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { useNetworkState } from 'expo-network';

import { makeProfile, makeSession, renderWithProviders } from '@/__testUtils__/renderWithProviders';
import { MainTabs } from '@/app/navigation/MainTabs';
import * as historyRepo from '@/data/firebase/historyRepo';
import * as lookupFunction from '@/data/firebase/lookupFunction';
import * as productsRepo from '@/data/firebase/productsRepo';
import * as offClient from '@/data/off/offClient';
import { normalizeOffProduct } from '@/domain/product';
import { loadOffFixture } from '@/domain/product/__fixtures__/loadOffFixture';
import type { Product } from '@/types';

jest.mock('@/data/firebase/productsRepo');
jest.mock('@/data/firebase/historyRepo');
jest.mock('@/data/firebase/catalogRepo', () => ({
  fetchCatalog: jest.fn().mockRejectedValue(new Error('offline')),
}));
// The Cloud Function that asks Open Food Facts (shared cache on the server).
jest.mock('@/data/firebase/lookupFunction', () => ({ callLookupProduct: jest.fn() }));

const products = jest.mocked(productsRepo);
const history = jest.mocked(historyRepo);
const remote = jest.mocked(lookupFunction);
const camera = jest.requireMock('expo-camera').__state;

function fixtureProduct(barcode: string): Product {
  const result = normalizeOffProduct(barcode, loadOffFixture(barcode).body);
  if (!result.found) throw new Error('fixture');
  return result.product;
}

async function renderScan() {
  await renderWithProviders(<MainTabs />, {
    session: makeSession({ profile: makeProfile({ conditionIds: ['diabetes'] }) }),
  });
  await fireEvent.press(screen.getByTestId('tab-scan'));
  await screen.findByTestId('screen-scan');
}

async function typeCode(code: string) {
  await fireEvent.press(screen.getByTestId('btn-manual'));
  await fireEvent.changeText(screen.getByTestId('input-barcode'), code);
  await fireEvent.press(screen.getByTestId('btn-manual-search'));
}

beforeEach(() => {
  jest.clearAllMocks();
  camera.permission = { granted: true, canAskAgain: true, status: 'granted' };
  products.getProduct.mockResolvedValue(null);
  history.recordScan.mockResolvedValue();
  history.listHistory.mockResolvedValue([]);
  jest.mocked(useNetworkState).mockReturnValue({ isConnected: true, isInternetReachable: true });
});

describe('ScanScreen (Captura)', () => {
  it('explains the purpose and shows camera, torch and manual entry', async () => {
    await renderScan();
    expect(screen.getByText('Captura')).toBeOnTheScreen();
    expect(screen.getByText(/para que la aplicación le indique/)).toBeOnTheScreen();
    expect(screen.getByTestId('camera')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Encender linterna' })).toBeOnTheScreen();
    expect(camera.lastProps.barcodeScannerSettings).toEqual({
      barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'],
    });
  });

  it('looks up a typed code through the function, shows the verdict and records history', async () => {
    remote.callLookupProduct.mockResolvedValue({
      status: 'found',
      source: 'off',
      product: fixtureProduct('3017620422003'),
    });
    await renderScan();
    await typeCode('3017620422003');

    expect(await screen.findByTestId('scan-result')).toBeOnTheScreen();
    expect(screen.getByText('Nutella')).toBeOnTheScreen();
    expect(screen.getByText('No recomendado para tu perfil')).toBeOnTheScreen();
    expect(screen.getByText('Calidad nutricional: Baja')).toBeOnTheScreen();
    expect(remote.callLookupProduct).toHaveBeenCalledWith(expect.anything(), '3017620422003');
    await waitFor(() =>
      expect(history.recordScan).toHaveBeenCalledWith(
        expect.anything(),
        'u1',
        expect.objectContaining({ barcode: '3017620422003', globalVerdict: 'NO_RECOMENDADO' }),
      ),
    );
  });

  it('reads the result aloud on request', async () => {
    remote.callLookupProduct.mockResolvedValue({
      status: 'found',
      source: 'off',
      product: fixtureProduct('3017620422003'),
    });
    await renderScan();
    await typeCode('3017620422003');
    await screen.findByTestId('scan-result');
    await fireEvent.press(
      screen.getByRole('button', { name: 'Escuchar el resultado en voz alta' }),
    );
    await waitFor(() => expect(jest.requireMock('expo-speech').speak).toHaveBeenCalled());
    expect(jest.requireMock('expo-speech').speak).toHaveBeenCalledWith(
      expect.stringMatching(
        /^Nutella\. No recomendado para tu perfil\. Diabetes: No recomendado\./,
      ),
      expect.anything(),
    );
  });

  it('reads barcodes from the camera with a light vibration, ignoring duplicates', async () => {
    remote.callLookupProduct.mockResolvedValue({
      status: 'found',
      source: 'off',
      product: fixtureProduct('90162602'),
    });
    await renderScan();
    await act(async () => {
      camera.lastProps.onBarcodeScanned({ data: '90162602', type: 'ean8' });
    });
    expect(await screen.findByTestId('scan-result')).toBeOnTheScreen();
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
    // While a result is shown the camera is paused and ignores new reads.
    expect(camera.lastProps.active).toBe(false);
    expect(camera.lastProps.onBarcodeScanned).toBeUndefined();

    await fireEvent.press(screen.getByTestId('btn-scan-again'));
    expect(camera.lastProps.active).toBe(true);
  });

  it('serves a product from the shared cache without calling the function', async () => {
    products.getProduct.mockResolvedValue({
      ...fixtureProduct('8410297115448'),
      fetchedAt: new Date(),
      updatedAt: new Date(),
    });
    await renderScan();
    await typeCode('8410297115448');
    expect(await screen.findByTestId('scan-result')).toBeOnTheScreen();
    expect(remote.callLookupProduct).not.toHaveBeenCalled();
  });

  it('offers to register an unknown product', async () => {
    remote.callLookupProduct.mockResolvedValue({ status: 'not_found' });
    await renderScan();
    await typeCode('8419999999998');
    expect(await screen.findByText(/No hemos encontrado este producto/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('btn-register-product'));
    expect(await screen.findByText('Código 8419999999998')).toBeOnTheScreen();
  });

  it('rejects mistyped codes before searching', async () => {
    await renderScan();
    await typeCode('3017620422004');
    expect(
      await screen.findByText('Revise el código: algún número no es correcto.'),
    ).toBeOnTheScreen();
    await typeCode('123');
    expect(await screen.findByText('El código debe tener 8, 12 o 13 números.')).toBeOnTheScreen();
    expect(remote.callLookupProduct).not.toHaveBeenCalled();
  });

  it('explains network failures', async () => {
    remote.callLookupProduct.mockRejectedValue(new offClient.OffError('network', 'down'));
    await renderScan();
    await typeCode('90162602');
    expect(await screen.findByText(/No hay conexión a internet/)).toBeOnTheScreen();
  });

  it('shows the last known data of a product when the network fails', async () => {
    remote.callLookupProduct
      .mockResolvedValueOnce({
        status: 'found',
        source: 'off',
        product: fixtureProduct('90162602'),
      })
      .mockRejectedValue(new offClient.OffError('network', 'down'));
    products.getProduct.mockRejectedValue(new Error('offline'));
    await renderScan();
    await typeCode('90162602');
    expect(await screen.findByTestId('scan-result')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('btn-scan-again'));
    // Second lookup fails (offline): the cached product is shown instead of an error.
    await typeCode('90162602');
    expect(await screen.findByTestId('scan-result')).toBeOnTheScreen();
    expect(screen.queryByTestId('scan-error')).toBeNull();
  });

  it('fails at once offline for products never consulted', async () => {
    const { onlineManager } = jest.requireActual('@tanstack/react-query');
    onlineManager.setOnline(false);
    try {
      await renderScan();
      await typeCode('90162602');
      expect(await screen.findByText(/No hay conexión a internet/)).toBeOnTheScreen();
      expect(remote.callLookupProduct).not.toHaveBeenCalled();
    } finally {
      onlineManager.setOnline(true);
    }
  });

  it('warns when the device is offline', async () => {
    jest.mocked(useNetworkState).mockReturnValue({ isConnected: false });
    await renderScan();
    expect(screen.getByTestId('banner-offline')).toBeOnTheScreen();
  });

  it('asks for camera permission and still allows manual entry', async () => {
    camera.permission = { granted: false, canAskAgain: true, status: 'undetermined' };
    await renderScan();
    expect(screen.queryByTestId('camera')).toBeNull();
    expect(screen.getByText(/necesitamos permiso para usar la cámara/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('btn-allow-camera'));
    expect(camera.request).toHaveBeenCalled();
    expect(screen.getByTestId('btn-manual')).toBeOnTheScreen();
  });

  it('turns the torch on and off', async () => {
    await renderScan();
    await fireEvent.press(screen.getByTestId('btn-torch'));
    expect(camera.lastProps.enableTorch).toBe(true);
    expect(screen.getByRole('button', { name: 'Apagar linterna' })).toBeOnTheScreen();
  });
});
