/** Front photo of a product registered by a user, in Cloud Storage (storage.rules). */
export const productPhotoPath = (barcode: string) => `products/${barcode}/front.jpg`;

/** Origin of Firebase Storage download URLs in production. */
export const STORAGE_DOWNLOAD_ORIGIN = 'https://firebasestorage.googleapis.com';

export type PhotoUrlOptions = {
  /** The project's bucket (FIREBASE_CONFIG.storageBucket in the function). */
  bucket: string;
  /** The Storage emulator serves from its own host (10.0.2.2 on Android). */
  anyOrigin?: boolean;
};

/**
 * Whether `url` is the download URL of the product's own front photo in the
 * project's bucket (D-28). A registration cannot point to any other image:
 * another product's photo or anything else on the internet.
 */
export function isProductPhotoUrl(
  url: string,
  barcode: string,
  { bucket, anyOrigin = false }: PhotoUrlOptions,
): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  const originOk = anyOrigin
    ? parsed.protocol === 'http:' || parsed.protocol === 'https:'
    : parsed.origin === STORAGE_DOWNLOAD_ORIGIN;
  // The URL keeps the object path encoded ("products%2F…%2Ffront.jpg").
  const expectedPath = `/v0/b/${bucket}/o/${encodeURIComponent(productPhotoPath(barcode))}`;
  return originOk && parsed.pathname === expectedPath && parsed.searchParams.get('alt') === 'media';
}
