import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app';
import { applyActionCode, connectAuthEmulator, getAuth, type Auth } from 'firebase/auth';
import { connectFirestoreEmulator, initializeFirestore, type Firestore } from 'firebase/firestore';

import {
  createUserProfile,
  getUserProfile,
  updateConditions,
  updatePersonalData,
} from '@/data/firebase/usersRepo';
import { authErrorMessage } from '@/services/auth/authErrors';
import {
  cancelRegistration,
  changePassword,
  hasPasswordProvider,
  refreshEmailVerified,
  registerWithEmail,
  sendPasswordReset,
  signInWithEmail,
  signOut,
} from '@/services/auth/authService';
import { signInWithEmulatedGoogle } from '@/services/auth/providers/emulatedGoogle';
import { computeStage, splitDisplayName } from '@/services/session/onboarding';
import { PRIVACY_POLICY_VERSION } from '@/types';

import {
  clearAuthEmulator,
  clearFirestoreEmulator,
  HOST,
  PORTS,
  PROJECT_ID,
} from '../helpers/emulators';

let app: FirebaseApp;
let auth: Auth;
let db: Firestore;
let n = 0;

const uniqueEmail = () => `user${Date.now()}${(n += 1)}@example.com`;

async function stageOf(uid: string) {
  return computeStage({
    authReady: true,
    signedIn: true,
    profileLoading: false,
    profile: await getUserProfile(db, uid),
  });
}

type OobCode = { email: string; requestType: string; oobCode: string };

/** E-mails captured by the Auth emulator (verification, password reset). */
async function emailsTo(email: string): Promise<OobCode[]> {
  const res = await fetch(
    `http://${HOST}:${PORTS.auth}/emulator/v1/projects/${PROJECT_ID}/oobCodes`,
  );
  const body = (await res.json()) as { oobCodes: OobCode[] };
  return body.oobCodes.filter((c) => c.email === email);
}

async function oobCodes(email: string): Promise<string[]> {
  return (await emailsTo(email)).map((c) => c.requestType);
}

/** Code of the verification link (the sign-up does not wait for the email to go out). */
async function verificationCode(email: string): Promise<string> {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const link = (await emailsTo(email)).find((c) => c.requestType === 'VERIFY_EMAIL');
    if (link) return link.oobCode;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`no verification email for ${email}`);
}

beforeAll(async () => {
  await clearAuthEmulator();
  await clearFirestoreEmulator();
});

beforeEach(() => {
  app = initializeApp({ apiKey: 'demo-api-key', projectId: PROJECT_ID }, `auth-${Date.now()}-${n}`);
  auth = getAuth(app);
  connectAuthEmulator(auth, `http://${HOST}:${PORTS.auth}`, { disableWarnings: true });
  db = initializeFirestore(app, { ignoreUndefinedProperties: true });
  connectFirestoreEmulator(db, HOST, PORTS.firestore);
});

afterEach(async () => {
  await signOut(auth).catch(() => undefined);
  await deleteApp(app);
});

describe('email sign-up: Registro → Política → Datos → Patologías → Inicio', () => {
  it('runs the whole flow and requests the verification email', async () => {
    const email = uniqueEmail();
    const user = await registerWithEmail(auth, {
      email,
      password: 'Contraseña-1',
      displayName: 'Ana García',
    });
    expect(user.displayName).toBe('Ana García');
    expect(hasPasswordProvider(user)).toBe(true);
    // Signed in but without the policy accepted: kept out of the app.
    expect(await stageOf(user.uid)).toBe('privacy');

    await createUserProfile(db, user.uid, {
      email,
      privacyVersion: PRIVACY_POLICY_VERSION,
      nombre: 'Ana',
      apellidos: 'García',
      fechaNacimiento: new Date(1955, 2, 3),
      genero: 'femenino',
    });
    // Personal data came from the registration draft: straight to Patologías.
    expect(await stageOf(user.uid)).toBe('conditions');

    await updateConditions(db, user.uid, ['diabetes'], { completeOnboarding: true });
    expect(await stageOf(user.uid)).toBe('ready');

    await new Promise((r) => setTimeout(r, 300));
    expect(await oobCodes(email)).toContain('VERIFY_EMAIL');
  });

  it('notices the verification made outside the app when the account is read again', async () => {
    const email = uniqueEmail();
    const user = await registerWithEmail(auth, {
      email,
      password: 'Contraseña-1',
      displayName: 'Eva Ruiz',
    });
    // The link is opened in the mail app: the signed-in user does not change by itself.
    await applyActionCode(auth, await verificationCode(email));
    expect(user.emailVerified).toBe(false);

    await expect(refreshEmailVerified(user)).resolves.toBe(true);
    expect(auth.currentUser?.emailVerified).toBe(true);
  });

  it('declining the policy deletes the new account', async () => {
    const email = uniqueEmail();
    await registerWithEmail(auth, { email, password: 'Contraseña-1', displayName: 'X Y' });
    expect(await cancelRegistration(auth)).toBe('deleted');
    expect(auth.currentUser).toBeNull();
    await expect(signInWithEmail(auth, email, 'Contraseña-1')).rejects.toMatchObject({
      code: 'auth/user-not-found',
    });
  });
});

describe('email login and password recovery', () => {
  it('logs in, rejects a wrong password with a Spanish message and sends the reset email', async () => {
    const email = uniqueEmail();
    await registerWithEmail(auth, { email, password: 'Contraseña-1', displayName: 'Luis' });
    await signOut(auth);

    const error = await signInWithEmail(auth, email, 'incorrecta').catch((e: unknown) => e);
    expect(authErrorMessage(error)).toBe('El email o la contraseña no son correctos.');

    const user = await signInWithEmail(auth, ` ${email} `, 'Contraseña-1');
    expect(user.email).toBe(email);

    await sendPasswordReset(auth, email);
    expect(await oobCodes(email)).toContain('PASSWORD_RESET');
  });

  it('changes the password after re-authentication', async () => {
    const email = uniqueEmail();
    const user = await registerWithEmail(auth, {
      email,
      password: 'Contraseña-1',
      displayName: 'L',
    });
    await expect(changePassword(user, 'mal', 'Nueva-clave-2')).rejects.toBeDefined();
    await changePassword(user, 'Contraseña-1', 'Nueva-clave-2');
    await signOut(auth);
    await expect(signInWithEmail(auth, email, 'Nueva-clave-2')).resolves.toBeDefined();
  });
});

describe('Google sign-in (emulated ID token)', () => {
  it('sends a first-time Google user to onboarding with the name pre-filled', async () => {
    const { user } = await signInWithEmulatedGoogle(auth);
    expect(user.providerData.map((p) => p.providerId)).toContain('google.com');
    expect(hasPasswordProvider(user)).toBe(false);

    expect(await stageOf(user.uid)).toBe('privacy');
    await createUserProfile(db, user.uid, {
      email: user.email!,
      privacyVersion: PRIVACY_POLICY_VERSION,
      ...splitDisplayName(user.displayName),
    });
    expect(await getUserProfile(db, user.uid)).toMatchObject({
      nombre: 'Usuario',
      apellidos: 'Google Prueba',
    });
    // Birth date and gender still missing: the "Datos de perfil" step.
    expect(await stageOf(user.uid)).toBe('personalData');
    await updatePersonalData(db, user.uid, {
      nombre: 'Usuario',
      apellidos: 'Google Prueba',
      fechaNacimiento: new Date(1960, 0, 1),
      genero: 'no_indica',
    });
    expect(await stageOf(user.uid)).toBe('conditions');
  });
});
