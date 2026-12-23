import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import {
  makeProfile,
  makeSession,
  makeUser,
  renderWithProviders,
} from '@/__testUtils__/renderWithProviders';
import type { SessionValue } from '@/contexts/SessionContext';

import * as usersRepo from '@/data/firebase/usersRepo';

import { RootNavigator } from './RootNavigator';

jest.mock('@/data/firebase/usersRepo');
jest.mock('@/data/firebase/catalogRepo', () => ({
  fetchCatalog: jest.fn().mockRejectedValue(new Error('offline')),
}));

const renderStage = (stage: SessionValue['stage'], overrides: Partial<SessionValue> = {}) =>
  renderWithProviders(<RootNavigator />, { session: makeSession({ stage, ...overrides }) });

describe('RootNavigator (navigation guards)', () => {
  it.each([
    ['loading', 'screen-loading'],
    ['error', 'screen-session-error'],
    ['signedOut', 'screen-welcome'],
    ['privacy', 'screen-privacy'],
    ['personalData', 'screen-personal-data'],
    ['conditions', 'screen-conditions'],
    ['ready', 'screen-home'],
  ] as const)('stage %s shows %s', async (stage, testID) => {
    await renderStage(
      stage,
      stage === 'ready' ? {} : { profile: makeProfile({ profileCompleted: false }) },
    );
    expect(await screen.findByTestId(testID)).toBeOnTheScreen();
  });

  it('a user without the policy accepted cannot reach the tabs', async () => {
    await renderStage('privacy', { profile: null });
    expect(screen.queryByTestId('tab-home')).toBeNull();
    expect(screen.queryByTestId('screen-home')).toBeNull();
  });

  it('opens the food alerts from Home (D-33)', async () => {
    await renderStage('ready');
    await fireEvent.press(await screen.findByTestId('btn-home-alerts'));
    expect(await screen.findByTestId('screen-alerts')).toBeOnTheScreen();
  });

  it('opens Cambiar email from the profile (D-30)', async () => {
    await renderStage('ready');
    await fireEvent.press(screen.getByTestId('tab-profile'));
    await fireEvent.press(await screen.findByTestId('btn-change-email'));
    expect(await screen.findByTestId('screen-change-email')).toBeOnTheScreen();
  });

  it('copies a changed account email into the profile', async () => {
    jest.mocked(usersRepo).updateProfileEmail.mockResolvedValue();
    await renderStage('ready', { user: makeUser({ email: 'ana.nueva@example.com' }) });
    await waitFor(() =>
      expect(usersRepo.updateProfileEmail).toHaveBeenCalledWith(
        expect.anything(),
        'u1',
        'ana.nueva@example.com',
      ),
    );
  });

  it('shows the three tabs when the profile is complete', async () => {
    await renderStage('ready');
    expect(screen.getByTestId('tab-home')).toBeOnTheScreen();
    expect(screen.getByTestId('tab-scan')).toBeOnTheScreen();
    expect(screen.getByTestId('tab-profile')).toBeOnTheScreen();
  });
});
