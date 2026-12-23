import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { signInWithCredential } from 'firebase/auth';

jest.mock('firebase/auth', () => ({
  GoogleAuthProvider: { credential: (token: string) => ({ token }) },
  signInWithCredential: jest.fn().mockResolvedValue({ user: { uid: 'g1' } }),
}));

const signIn = jest.mocked(GoogleSignin.signIn);
const auth = {} as never;

function loadProvider(env: Record<string, string>) {
  jest.resetModules();
  Object.assign(process.env, env);
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('./google.native')
    .googleProvider as typeof import('./google.native').googleProvider;
}

afterEach(() => {
  delete process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
  delete process.env.EXPO_PUBLIC_USE_EMULATORS;
  jest.clearAllMocks();
});

describe('googleProvider (native)', () => {
  it('exchanges the Google idToken for a Firebase credential', async () => {
    const provider = loadProvider({ EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: 'web-client' });
    const { GoogleSignin: G } = jest.requireMock('@react-native-google-signin/google-signin');
    G.signIn.mockResolvedValueOnce({ type: 'success', data: { idToken: 'id-token' } });
    const fb = jest.requireMock('firebase/auth');
    await provider.signIn(auth);
    expect(G.configure).toHaveBeenCalledWith({ webClientId: 'web-client' });
    expect(fb.signInWithCredential).toHaveBeenCalledWith(auth, { token: 'id-token' });
    await provider.signOut();
    expect(G.signOut).toHaveBeenCalled();
  });

  it('reports cancellation and missing Play Services with app error codes', async () => {
    const provider = loadProvider({ EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: 'web-client' });
    const { GoogleSignin: G } = jest.requireMock('@react-native-google-signin/google-signin');
    G.signIn.mockResolvedValueOnce({ type: 'cancelled', data: null });
    await expect(provider.signIn(auth)).rejects.toMatchObject({ code: 'google/cancelled' });
    G.signIn.mockRejectedValueOnce({ code: 'PLAY_SERVICES_NOT_AVAILABLE' });
    await expect(provider.signIn(auth)).rejects.toMatchObject({
      code: 'google/play-services-unavailable',
    });
    G.signIn.mockResolvedValueOnce({ type: 'success', data: { idToken: null } });
    await expect(provider.signIn(auth)).rejects.toMatchObject({ code: 'google/not-configured' });
  });

  it('is unavailable without a client id against a real project', async () => {
    const provider = loadProvider({
      EXPO_PUBLIC_USE_EMULATORS: 'false',
    });
    expect(provider.isAvailable()).toBe(false);
    await expect(provider.signIn(auth)).rejects.toMatchObject({ code: 'google/not-configured' });
  });

  it('uses the emulated Google account with the emulators and no client id', async () => {
    const provider = loadProvider({ EXPO_PUBLIC_USE_EMULATORS: 'true' });
    expect(provider.isAvailable()).toBe(true);
    await provider.signIn(auth);
    const fb = jest.requireMock('firebase/auth');
    expect(fb.signInWithCredential).toHaveBeenCalledWith(auth, {
      token: expect.stringContaining('usuario.google@example.com'),
    });
    expect(signIn).not.toHaveBeenCalled();
    expect(signInWithCredential).toBeDefined();
  });
});
