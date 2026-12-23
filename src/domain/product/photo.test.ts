import { isProductPhotoUrl, productPhotoPath, STORAGE_DOWNLOAD_ORIGIN } from './photo';

const BUCKET = 'nutricion-demo.firebasestorage.app';
const barcode = '8419999999998';
const objectPath = (code: string) => encodeURIComponent(productPhotoPath(code));
const url = (origin: string, code = barcode, bucket = BUCKET) =>
  `${origin}/v0/b/${bucket}/o/${objectPath(code)}?alt=media&token=1a2b`;

describe('productPhotoPath', () => {
  it('is the front photo inside the product folder', () => {
    expect(productPhotoPath(barcode)).toBe('products/8419999999998/front.jpg');
  });
});

describe('isProductPhotoUrl', () => {
  it("accepts the download URL of the product's own photo in the project's bucket", () => {
    expect(isProductPhotoUrl(url(STORAGE_DOWNLOAD_ORIGIN), barcode, { bucket: BUCKET })).toBe(true);
  });

  it('rejects other products, buckets, files and hosts', () => {
    const options = { bucket: BUCKET };
    expect(isProductPhotoUrl(url(STORAGE_DOWNLOAD_ORIGIN, '3017620422003'), barcode, options)).toBe(
      false,
    );
    expect(
      isProductPhotoUrl(
        url(STORAGE_DOWNLOAD_ORIGIN, barcode, 'otro.appspot.com'),
        barcode,
        options,
      ),
    ).toBe(false);
    expect(
      isProductPhotoUrl(
        `${STORAGE_DOWNLOAD_ORIGIN}/v0/b/${BUCKET}/o/${encodeURIComponent(
          'avatars/uid/avatar.jpg',
        )}?alt=media`,
        barcode,
        options,
      ),
    ).toBe(false);
    expect(isProductPhotoUrl(url('https://example.com'), barcode, options)).toBe(false);
    // Without alt=media the URL returns the metadata, not the image.
    expect(
      isProductPhotoUrl(url(STORAGE_DOWNLOAD_ORIGIN).replace('alt=media&', ''), barcode, options),
    ).toBe(false);
    expect(isProductPhotoUrl('no es una URL', barcode, options)).toBe(false);
  });

  it('accepts the emulator host only when told to', () => {
    const emulator = url('http://10.0.2.2:9199', barcode, 'demo-nutricion.appspot.com');
    expect(isProductPhotoUrl(emulator, barcode, { bucket: 'demo-nutricion.appspot.com' })).toBe(
      false,
    );
    expect(
      isProductPhotoUrl(emulator, barcode, {
        bucket: 'demo-nutricion.appspot.com',
        anyOrigin: true,
      }),
    ).toBe(true);
    expect(
      isProductPhotoUrl(emulator.replace('http:', 'ftp:'), barcode, {
        bucket: 'demo-nutricion.appspot.com',
        anyOrigin: true,
      }),
    ).toBe(false);
  });
});
