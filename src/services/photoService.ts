import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import type { FirebaseStorage } from 'firebase/storage';

import { uploadImage } from '@/data/firebase/storageRepo';

/** Photos are resized before upload (RNF: max 1024 px). */
export const MAX_PHOTO_SIZE = 1024;

export type PhotoSource = 'camera' | 'library';
export type PickedPhoto = { uri: string; width: number; height: number };

export class PhotoPermissionError extends Error {
  constructor() {
    super('Camera permission denied');
    this.name = 'PhotoPermissionError';
  }
}

/** Opens the camera or the gallery. Returns null if the user cancels. */
export async function pickPhoto(source: PhotoSource): Promise<PickedPhoto | null> {
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    quality: 1,
    allowsEditing: false,
    exif: false,
  };
  let result: ImagePicker.ImagePickerResult;
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) throw new PhotoPermissionError();
    result = await ImagePicker.launchCameraAsync(options);
  } else {
    // The system photo picker needs no storage permission.
    result = await ImagePicker.launchImageLibraryAsync(options);
  }
  const asset = result.canceled ? undefined : result.assets[0];
  return asset ? { uri: asset.uri, width: asset.width, height: asset.height } : null;
}

/** Resize that keeps the aspect ratio so the longest side is at most `max`. */
export function resizeTarget(
  width: number,
  height: number,
  max = MAX_PHOTO_SIZE,
): { width: number } | { height: number } | null {
  if (width <= max && height <= max) return null;
  return width >= height ? { width: max } : { height: max };
}

/** Resized JPEG (quality 0.8), well under the 5 MB Storage limit. */
export async function prepareForUpload(photo: PickedPhoto): Promise<string> {
  const context = ImageManipulator.manipulate(photo.uri);
  const target = resizeTarget(photo.width, photo.height);
  if (target) context.resize(target);
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
  return saved.uri;
}

/** Uploads a local image (file:, blob: or data: URI) and returns its download URL. */
export async function uploadPhoto(
  storage: FirebaseStorage,
  path: string,
  uri: string,
): Promise<string> {
  const blob = await (await fetch(uri)).blob();
  return uploadImage(storage, path, blob, 'image/jpeg');
}
