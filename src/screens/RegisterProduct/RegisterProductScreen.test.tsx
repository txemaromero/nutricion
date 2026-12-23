import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { makeProfile, makeSession, renderScreen } from '@/__testUtils__/renderWithProviders';
import * as historyRepo from '@/data/firebase/historyRepo';
import * as registerFunction from '@/data/firebase/registerFunction';
import { OffError } from '@/data/off/offClient';
import { buildUserProduct, type UserProductInput } from '@/domain/product/userProduct';
import { makeProduct } from '@/domain/__testUtils__/makeProduct';
import * as photoService from '@/services/photoService';
import {
  EMPTY_PRODUCT_FORM,
  formToNutriments,
  formToUserProduct,
  parseDecimal,
  registerProductSchema,
} from '@/utils/productForm';

import { ProductDetailScreen } from '../ProductDetail/ProductDetailScreen';

import { RegisterProductScreen } from './RegisterProductScreen';

jest.mock('@/data/firebase/registerFunction');
jest.mock('@/data/firebase/historyRepo');
jest.mock('@/data/firebase/catalogRepo', () => ({
  fetchCatalog: jest.fn().mockRejectedValue(new Error('offline')),
}));
jest.mock('@/services/photoService', () => ({
  ...jest.requireActual('@/services/photoService'),
  pickPhoto: jest.fn(),
  prepareForUpload: jest.fn(),
  uploadPhoto: jest.fn(),
}));

const register = jest.mocked(registerFunction);
const history = jest.mocked(historyRepo);
const photos = jest.mocked(photoService);

describe('product form helpers', () => {
  it('parses decimals written with a comma or a dot', () => {
    expect(parseDecimal('12,5')).toBe(12.5);
    expect(parseDecimal(' 3.2 ')).toBe(3.2);
    expect(parseDecimal('')).toBeUndefined();
    expect(parseDecimal('abc')).toBeNaN();
    expect(parseDecimal('-1')).toBeNaN();
  });

  it('validates numbers, limits and saturated ≤ total fat', () => {
    const schema = registerProductSchema();
    const result = schema.safeParse({
      ...EMPTY_PRODUCT_FORM,
      name: 'X',
      sugars: 'mucho',
      salt: '150',
      fat: '2',
      saturatedFat: '5',
    });
    expect(result.success).toBe(false);
    const messages = Object.fromEntries(
      (result.error?.issues ?? []).map((i) => [i.path.join('.'), i.message]),
    );
    expect(messages).toEqual({
      sugars: 'Escribe un número, por ejemplo 12,5',
      salt: 'No puede ser mayor que 100',
      saturatedFat: 'Las grasas saturadas no pueden superar a las grasas totales',
    });
  });

  it('checks sugars ≤ carbohydrates only with two valid numbers', () => {
    const schema = registerProductSchema();
    const base = { ...EMPTY_PRODUCT_FORM, name: 'X' };
    const issue = (values: Partial<typeof base>) =>
      schema.safeParse({ ...base, ...values }).error?.issues.map((i) => i.message);
    expect(issue({ carbohydrates: '10', sugars: '12' })).toEqual([
      'Los azúcares no pueden superar a los hidratos de carbono',
    ]);
    expect(issue({ carbohydrates: '10', sugars: '10' })).toBeUndefined();
    expect(issue({ sugars: '12' })).toBeUndefined();
  });

  it('maps the form to the product input with labels and sweeteners', () => {
    const input = formToUserProduct(
      '8410000000001',
      {
        ...EMPTY_PRODUCT_FORM,
        name: 'Zumo',
        category: 'beverage',
        sweeteners: true,
        noGluten: true,
        sugars: '4,5',
      },
      'https://img',
    );
    expect(input).toMatchObject({
      imageUrl: 'https://img',
      labels: ['en:no-gluten'],
      nonNutritiveSweeteners: true,
      nutriments: { sugars100g: 4.5 },
    });
    expect(formToNutriments({ ...EMPTY_PRODUCT_FORM, salt: 'x' }).salt100g).toBeUndefined();
  });
});

const session = () => makeSession({ profile: makeProfile({ conditionIds: ['diabetes'] }) });

async function renderForm() {
  await renderScreen('RegisterProduct', RegisterProductScreen, {
    session: session(),
    params: { barcode: '8419999999998' },
    extraScreens: { ProductDetail: ProductDetailScreen },
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  // Like the function: the product is built from what the form sends.
  register.callRegisterProduct.mockImplementation(async (_, input: UserProductInput) => ({
    status: 'created',
    product: buildUserProduct(input),
  }));
  history.recordScan.mockResolvedValue();
});

describe('RegisterProductScreen', () => {
  it('shows the not-found message and the pre-filled read-only barcode', async () => {
    await renderForm();
    expect(screen.getByText(/No hemos encontrado este producto/)).toBeOnTheScreen();
    expect(screen.getByDisplayValue('8419999999998').props.editable).toBe(false);
  });

  it('requires a name', async () => {
    await renderForm();
    await fireEvent.press(screen.getByTestId('btn-save-product'));
    expect(await screen.findByText('⚠ Este campo es obligatorio')).toBeOnTheScreen();
    expect(register.callRegisterProduct).not.toHaveBeenCalled();
  });

  it('previews the Nutri-Score as nutrients are typed', async () => {
    await renderForm();
    expect(screen.getByText('Nutri-Score no calculable: faltan datos')).toBeOnTheScreen();
    for (const [field, value] of [
      ['energyKcal', '480'],
      ['sugars', '25'],
      ['saturatedFat', '8'],
      ['fat', '20'],
      ['salt', '0,8'],
      ['proteins', '6'],
    ]) {
      await fireEvent.changeText(screen.getByTestId(`input-${field}`), value);
    }
    expect(await screen.findByText('Calidad nutricional: Baja')).toBeOnTheScreen();
    expect(screen.getByText('Calculado por la app')).toBeOnTheScreen();
  });

  it('saves a user product with photo, allergens and labels, then opens its detail', async () => {
    photos.pickPhoto.mockResolvedValue({ uri: 'file:///p.jpg', width: 3000, height: 4000 });
    photos.prepareForUpload.mockResolvedValue('file:///small.jpg');
    photos.uploadPhoto.mockResolvedValue('https://storage/front.jpg');
    await renderForm();

    await fireEvent.changeText(screen.getByTestId('input-name'), 'Galletas caseras');
    await fireEvent.changeText(
      screen.getByTestId('input-ingredientsText'),
      'Harina, azúcar, leche',
    );
    await fireEvent.press(screen.getByTestId('allergen-gluten'));
    await fireEvent.press(screen.getByTestId('allergen-milk'));
    await fireEvent.press(screen.getByTestId('trace-nuts'));
    await fireEvent.press(screen.getByTestId('check-no-lactose'));
    await fireEvent.changeText(screen.getByTestId('input-sugars'), '30');
    await fireEvent.press(screen.getByTestId('btn-choose-photo'));
    await fireEvent.press(screen.getByTestId('btn-save-product'));

    await waitFor(() => expect(register.callRegisterProduct).toHaveBeenCalled());
    expect(photos.uploadPhoto).toHaveBeenCalledWith(
      expect.anything(),
      'products/8419999999998/front.jpg',
      'file:///small.jpg',
    );
    // The function receives what the user typed, never a finished product.
    const [, input] = register.callRegisterProduct.mock.calls[0]!;
    expect(input).toMatchObject({
      barcode: '8419999999998',
      name: 'Galletas caseras',
      imageUrl: 'https://storage/front.jpg',
      allergens: ['en:gluten', 'en:milk'],
      traces: ['en:nuts'],
      labels: ['en:no-lactose'],
      nutriments: { sugars100g: 30 },
    });
    expect(input).not.toHaveProperty('nutriScore');
    await waitFor(() =>
      expect(history.recordScan).toHaveBeenCalledWith(
        expect.anything(),
        'u1',
        expect.objectContaining({ globalVerdict: 'NO_RECOMENDADO' }),
      ),
    );
    expect(await screen.findByTestId('screen-product-detail')).toBeOnTheScreen();
    expect(screen.getByText('Galletas caseras')).toBeOnTheScreen();
    expect(screen.queryByTestId('already-registered')).toBeNull();
  });

  it('shows the product that already existed instead of the typed data (D-28)', async () => {
    register.callRegisterProduct.mockResolvedValueOnce({
      status: 'exists',
      source: 'off',
      product: makeProduct({ barcode: '8419999999998', name: 'Galletas de Open Food Facts' }),
    });
    await renderForm();
    await fireEvent.changeText(screen.getByTestId('input-name'), 'Galletas caseras');
    await fireEvent.press(screen.getByTestId('btn-save-product'));

    expect(await screen.findByTestId('already-registered')).toBeOnTheScreen();
    expect(screen.getByText(/Este producto ya estaba registrado/)).toBeOnTheScreen();
    expect(screen.getByText('Galletas de Open Food Facts')).toBeOnTheScreen();
    expect(screen.getByText('Open Food Facts')).toBeOnTheScreen();
    // The scan is recorded with the real product.
    await waitFor(() =>
      expect(history.recordScan).toHaveBeenCalledWith(
        expect.anything(),
        'u1',
        expect.objectContaining({ productName: 'Galletas de Open Food Facts' }),
      ),
    );
  });

  it('explains when Open Food Facts cannot confirm that the product is new', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    register.callRegisterProduct.mockRejectedValueOnce(new OffError('rate_limited', 'busy'));
    await renderForm();
    await fireEvent.changeText(screen.getByTestId('input-name'), 'Pan');
    await fireEvent.press(screen.getByTestId('btn-save-product'));
    expect(
      await screen.findByText(/No se ha podido comprobar en Open Food Facts/),
    ).toBeOnTheScreen();
    expect(screen.getByTestId('input-name').props.value).toBe('Pan');
  });

  it('asks only for sweeteners when the product is a drink', async () => {
    await renderForm();
    expect(screen.queryByTestId('check-sweeteners')).toBeNull();
    await fireEvent.press(screen.getByTestId('radio-category-beverage'));
    expect(screen.getByTestId('check-sweeteners')).toBeOnTheScreen();
  });

  it('explains a denied camera and keeps the gallery option', async () => {
    photos.pickPhoto.mockRejectedValue(new photoService.PhotoPermissionError());
    await renderForm();
    await fireEvent.press(screen.getByTestId('btn-take-photo'));
    expect(await screen.findByText(/Sin permiso de cámara/)).toBeOnTheScreen();
  });

  it('reports upload and save failures without losing the form', async () => {
    photos.pickPhoto.mockResolvedValue({ uri: 'file:///p.jpg', width: 10, height: 10 });
    photos.prepareForUpload.mockResolvedValue('file:///p.jpg');
    photos.uploadPhoto.mockRejectedValueOnce(new Error('storage/unauthorized'));
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    await renderForm();
    await fireEvent.changeText(screen.getByTestId('input-name'), 'Pan');
    await fireEvent.press(screen.getByTestId('btn-choose-photo'));
    await fireEvent.press(screen.getByTestId('btn-save-product'));
    expect(await screen.findByText(/No se ha podido subir la foto/)).toBeOnTheScreen();
    expect(register.callRegisterProduct).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByTestId('btn-remove-photo'));
    register.callRegisterProduct.mockRejectedValueOnce(new OffError('network', 'offline'));
    await fireEvent.press(screen.getByTestId('btn-save-product'));
    expect(await screen.findByText(/No se ha podido guardar el producto/)).toBeOnTheScreen();
    expect(screen.getByTestId('input-name').props.value).toBe('Pan');
  });
});
