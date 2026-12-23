import { applyActionCode, signOut } from 'firebase/auth';

import { createUserProfile, getUserProfile, updateProfileEmail } from '@/data/firebase/usersRepo';
import { requestEmailChange, signInWithEmail } from '@/services/auth/authService';

import {
  createSignedInClient,
  HOST,
  PORTS,
  PROJECT_ID,
  type TestClient,
} from '../helpers/emulators';

/** Password of every account created by createSignedInClient. */
const PASSWORD = 'Contraseña-segura-1';

type OobCode = { email: string; newEmail?: string; requestType: string; oobCode: string };

/** Email-change links the Auth emulator has "sent" for an account. */
async function changeLinksFor(email: string): Promise<OobCode[]> {
  const res = await fetch(
    `http://${HOST}:${PORTS.auth}/emulator/v1/projects/${PROJECT_ID}/oobCodes`,
  );
  const { oobCodes } = (await res.json()) as { oobCodes: OobCode[] };
  return oobCodes.filter((c) => c.email === email && c.requestType === 'VERIFY_AND_CHANGE_EMAIL');
}

let client: TestClient;

beforeEach(async () => {
  client = await createSignedInClient();
});

afterEach(async () => {
  await client.cleanup();
});

describe('email change from the profile (D-30)', () => {
  it('changes the email only when the link is opened, then syncs users/{uid}', async () => {
    const { auth, db, uid, email } = client;
    await createUserProfile(db, uid, { email, privacyVersion: 'v1' });
    const newEmail = `nuevo-${email}`;

    await requestEmailChange(auth.currentUser!, PASSWORD, newEmail);
    const [link] = await changeLinksFor(email);
    expect(link?.newEmail).toBe(newEmail);

    // Until the link is opened, nothing changes: a typo never locks anyone out.
    await signOut(auth);
    await expect(signInWithEmail(auth, email, PASSWORD)).resolves.toMatchObject({ email });

    await applyActionCode(auth, link!.oobCode);
    await signOut(auth);
    await expect(signInWithEmail(auth, email, PASSWORD)).rejects.toMatchObject({
      code: 'auth/user-not-found',
    });
    const user = await signInWithEmail(auth, newEmail, PASSWORD);
    expect(user).toMatchObject({ email: newEmail, emailVerified: true });

    // The app then copies the new email into the profile (useProfileEmailSync).
    expect((await getUserProfile(db, uid))?.email).toBe(email);
    await updateProfileEmail(db, uid, newEmail);
    expect((await getUserProfile(db, uid))?.email).toBe(newEmail);
  });

  it('asks for the current password before sending anything', async () => {
    const { auth, email } = client;
    await expect(
      requestEmailChange(auth.currentUser!, 'otra-contraseña', `nuevo-${email}`),
    ).rejects.toMatchObject({ code: expect.stringMatching(/wrong-password|invalid-credential/) });
    expect(await changeLinksFor(email)).toHaveLength(0);
  });

  it('does not let one account take the email of another', async () => {
    const other = await createSignedInClient();
    try {
      const { auth, email } = client;
      const attempt = requestEmailChange(auth.currentUser!, PASSWORD, other.email);
      await expect(attempt).rejects.toMatchObject({ code: 'auth/email-already-in-use' });
      expect(await changeLinksFor(email)).toHaveLength(0);
    } finally {
      await other.cleanup();
    }
  });

  it('never lets a profile take an email that is not its account email', async () => {
    const { db, uid, email } = client;
    await createUserProfile(db, uid, { email, privacyVersion: 'v1' });
    await expect(updateProfileEmail(db, uid, 'otra@example.com')).rejects.toMatchObject({
      code: 'permission-denied',
    });
  });
});
