import { ImageManipulator } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import * as storageRepo from '@/data/firebase/storageRepo';

import {
  PhotoPermissionError,
  pickPhoto,
  prepareForUpload,
  resizeTarget,
  uploadPhoto,
} from './photoService';

jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));
jest.mock('expo-image-manipulator', () => ({
  SaveFormat: { JPEG: 'jpeg' },
  ImageManipulator: { manipulate: jest.fn() },
}));
jest.mock('@/data/firebase/storageRepo');

const picker = jest.mocked(ImagePicker);
const asset = { uri: 'file:///photo.jpg', width: 4000, height: 3000 };

describe('pickPhoto', () => {
  it('opens the gallery without asking for permissions', async () => {
    picker.launchImageLibraryAsync.mockResolvedValue({ canceled: false, assets: [asset] } as never);
    expect(await pickPhoto('library')).toEqual(asset);
    expect(picker.launchImageLibraryAsync).toHaveBeenCalledWith(
      expect.objectContaining({ mediaTypes: ['images'] }),
    );
  });

  it('asks for camera permission and returns null when cancelled', async () => {
    picker.requestCameraPermissionsAsync.mockResolvedValue({ granted: true } as never);
    picker.launchCameraAsync.mockResolvedValue({ canceled: true, assets: null } as never);
    expect(await pickPhoto('camera')).toBeNull();
  });

  it('fails clearly when the camera permission is denied', async () => {
    picker.requestCameraPermissionsAsync.mockResolvedValue({ granted: false } as never);
    await expect(pickPhoto('camera')).rejects.toBeInstanceOf(PhotoPermissionError);
  });
});

describe('resizing and upload', () => {
  it('limits the longest side to 1024 px', () => {
    expect(resizeTarget(4000, 3000)).toEqual({ width: 1024 });
    expect(resizeTarget(1000, 3000)).toEqual({ height: 1024 });
    expect(resizeTarget(800, 600)).toBeNull();
  });

  it('resizes and saves as JPEG before uploading', async () => {
    const context = {
      resize: jest.fn(),
      renderAsync: jest.fn().mockResolvedValue({
        saveAsync: jest.fn().mockResolvedValue({ uri: 'file:///small.jpg' }),
      }),
    };
    jest.mocked(ImageManipulator.manipulate).mockReturnValue(context as never);
    expect(await prepareForUpload(asset)).toBe('file:///small.jpg');
    expect(context.resize).toHaveBeenCalledWith({ width: 1024 });
  });

  it('uploads the file as a JPEG blob', async () => {
    const blob = { size: 10 };
    global.fetch = jest.fn().mockResolvedValue({ blob: async () => blob }) as never;
    jest.mocked(storageRepo.uploadImage).mockResolvedValue('https://storage/front.jpg');
    expect(await uploadPhoto({} as never, 'products/1/front.jpg', 'file:///small.jpg')).toBe(
      'https://storage/front.jpg',
    );
    expect(storageRepo.uploadImage).toHaveBeenCalledWith(
      {},
      'products/1/front.jpg',
      blob,
      'image/jpeg',
    );
  });
});
