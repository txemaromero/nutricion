import {
  assertFails,
  assertSucceeds,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, setDoc } from 'firebase/firestore';
import { deleteObject, getBytes, ref, uploadBytes } from 'firebase/storage';

import { createRulesEnvironment } from '../helpers/emulators';

let env: RulesTestEnvironment;

const storageOf = (uid?: string) =>
  (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()).storage();

const image = (bytes = 1024) => new Uint8Array(bytes);
const JPEG = { contentType: 'image/jpeg' };

beforeAll(async () => {
  env = await createRulesEnvironment();
});

afterEach(async () => {
  await env.clearStorage();
  await env.clearFirestore();
});

afterAll(async () => {
  await env.cleanup();
});

describe('avatars/{uid}', () => {
  it('lets the owner upload, read and delete an image', async () => {
    const avatar = ref(storageOf('alice'), 'avatars/alice/avatar.jpg');
    await assertSucceeds(uploadBytes(avatar, image(), JPEG));
    await assertSucceeds(getBytes(avatar));
    await assertSucceeds(deleteObject(avatar));
  });

  it('is private to its owner', async () => {
    await assertSucceeds(
      uploadBytes(ref(storageOf('alice'), 'avatars/alice/a.jpg'), image(), JPEG),
    );
    await assertFails(getBytes(ref(storageOf('bob'), 'avatars/alice/a.jpg')));
    await assertFails(uploadBytes(ref(storageOf('bob'), 'avatars/alice/b.jpg'), image(), JPEG));
    await assertFails(deleteObject(ref(storageOf('bob'), 'avatars/alice/a.jpg')));
  });

  it('only accepts images under 5 MB', async () => {
    await assertFails(
      uploadBytes(ref(storageOf('alice'), 'avatars/alice/a.pdf'), image(), {
        contentType: 'application/pdf',
      }),
    );
    await assertFails(
      uploadBytes(
        ref(storageOf('alice'), 'avatars/alice/big.jpg'),
        image(5 * 1024 * 1024 + 1),
        JPEG,
      ),
    );
  });
});

describe('products/{barcode}/front.jpg', () => {
  const photo = 'products/8410000000001/front.jpg';

  /** A product document, written bypassing the rules (test setup). */
  async function seedProduct(barcode: string, source: 'off' | 'user') {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), `products/${barcode}`), { barcode, name: 'x', source });
    });
  }

  it('lets signed-in users upload and replace the photo of a product not registered yet', async () => {
    await assertSucceeds(uploadBytes(ref(storageOf('bob'), photo), image(), JPEG));
    await assertSucceeds(uploadBytes(ref(storageOf('alice'), photo), image(2048), JPEG));
    await assertSucceeds(getBytes(ref(storageOf('alice'), photo)));
  });

  it('freezes the photo once the barcode has a product (D-28)', async () => {
    await assertSucceeds(uploadBytes(ref(storageOf('bob'), photo), image(), JPEG));
    await seedProduct('8410000000001', 'user');
    await assertFails(uploadBytes(ref(storageOf('bob'), photo), image(2048), JPEG));
    await assertFails(uploadBytes(ref(storageOf('alice'), photo), image(2048), JPEG));
    await assertSucceeds(getBytes(ref(storageOf('alice'), photo)));

    await seedProduct('3017620422003', 'off');
    await assertFails(
      uploadBytes(ref(storageOf('bob'), 'products/3017620422003/front.jpg'), image(), JPEG),
    );
  });

  it('rejects anonymous users, invalid barcodes, other files and deletes', async () => {
    await assertFails(uploadBytes(ref(storageOf(), photo), image(), JPEG));
    await assertFails(uploadBytes(ref(storageOf('bob'), 'products/abc/front.jpg'), image(), JPEG));
    await assertFails(
      uploadBytes(ref(storageOf('bob'), 'products/8410000000001/other.jpg'), image(), JPEG),
    );
    await assertFails(
      uploadBytes(ref(storageOf('bob'), 'products/8410000000001/a/front.jpg'), image(), JPEG),
    );
    await assertSucceeds(uploadBytes(ref(storageOf('bob'), photo), image(), JPEG));
    await assertFails(deleteObject(ref(storageOf('bob'), photo)));
  });
});
