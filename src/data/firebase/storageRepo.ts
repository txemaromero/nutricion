import {
  deleteObject,
  getDownloadURL,
  listAll,
  ref,
  uploadBytes,
  type FirebaseStorage,
} from 'firebase/storage';

/** Storage rules allow images up to 5 MB. */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export const avatarPath = (uid: string) => `avatars/${uid}/avatar.jpg`;
/** Shared with the `registerProduct` function, which checks the photo URL. */
export { productPhotoPath } from '@/domain/product/photo';

/** Uploads an image and returns its download URL. */
export async function uploadImage(
  storage: FirebaseStorage,
  path: string,
  data: Blob | Uint8Array,
  contentType = 'image/jpeg',
): Promise<string> {
  const objectRef = ref(storage, path);
  await uploadBytes(objectRef, data, { contentType });
  return getDownloadURL(objectRef);
}

/** Deletes every object under a folder (e.g. avatars/{uid}). */
export async function deleteFolder(storage: FirebaseStorage, folder: string): Promise<number> {
  const listing = await listAll(ref(storage, folder));
  await Promise.all(listing.items.map((item) => deleteObject(item)));
  const nested = await Promise.all(listing.prefixes.map((p) => deleteFolder(storage, p.fullPath)));
  return listing.items.length + nested.reduce((a, b) => a + b, 0);
}
