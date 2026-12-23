import { makeProfile } from '@/__testUtils__/renderWithProviders';

import { computeStage, splitDisplayName } from './onboarding';

const base = { authReady: true, signedIn: true, profileLoading: false };

describe('computeStage (navigation guards)', () => {
  it('waits for Firebase Auth and for the profile', () => {
    expect(computeStage({ ...base, authReady: false, profile: null })).toBe('loading');
    expect(computeStage({ ...base, profileLoading: true, profile: null })).toBe('loading');
  });

  it('sends signed-out users to the access flow', () => {
    expect(computeStage({ ...base, signedIn: false, profile: null })).toBe('signedOut');
  });

  it('never lets a user without the accepted policy into the app', () => {
    expect(computeStage({ ...base, profile: null })).toBe('privacy');
  });

  it('asks for missing personal data, then for conditions', () => {
    expect(computeStage({ ...base, profile: makeProfile({ fechaNacimiento: undefined }) })).toBe(
      'personalData',
    );
    expect(computeStage({ ...base, profile: makeProfile({ genero: undefined }) })).toBe(
      'personalData',
    );
    expect(computeStage({ ...base, profile: makeProfile({ profileCompleted: false }) })).toBe(
      'conditions',
    );
  });

  it('lets a complete profile into the app', () => {
    expect(computeStage({ ...base, profile: makeProfile() })).toBe('ready');
  });
});

describe('splitDisplayName', () => {
  it.each([
    ['Ana García López', { nombre: 'Ana', apellidos: 'García López' }],
    ['  Luis  ', { nombre: 'Luis' }],
    ['', {}],
    [null, {}],
  ])('%j → %j', (input, expected) => {
    expect(splitDisplayName(input)).toEqual(expected);
  });
});
