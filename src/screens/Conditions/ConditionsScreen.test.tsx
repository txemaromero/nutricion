import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { makeProfile, makeSession, renderScreen } from '@/__testUtils__/renderWithProviders';
import * as catalogRepo from '@/data/firebase/catalogRepo';
import * as usersRepo from '@/data/firebase/usersRepo';
import { SEED_CONDITIONS, SEED_RECOMMENDATIONS, SEED_RULES } from '@/domain/suitability/seed';

import { ConditionsScreen } from './ConditionsScreen';

jest.mock('@/data/firebase/usersRepo');
jest.mock('@/data/firebase/catalogRepo');
const users = jest.mocked(usersRepo);
const catalog = jest.mocked(catalogRepo);

beforeEach(() => {
  jest.clearAllMocks();
  catalog.fetchCatalog.mockResolvedValue({
    conditions: SEED_CONDITIONS,
    rules: SEED_RULES,
    recommendations: SEED_RECOMMENDATIONS,
  });
});

describe('ConditionsScreen', () => {
  it('lists diseases and allergies from the catalog (not "general")', async () => {
    await renderScreen('Conditions', ConditionsScreen, {
      session: makeSession({
        stage: 'conditions',
        profile: makeProfile({ profileCompleted: false }),
      }),
    });
    expect(screen.getByText('Enfermedades')).toBeOnTheScreen();
    expect(screen.getByText('Alergias e intolerancias')).toBeOnTheScreen();
    expect(screen.getAllByRole('checkbox')).toHaveLength(12);
    expect(screen.queryByText('Recomendaciones generales')).toBeNull();
  });

  it('marks and unmarks conditions from the whole row, then completes onboarding', async () => {
    users.updateConditions.mockResolvedValueOnce();
    await renderScreen('Conditions', ConditionsScreen, {
      session: makeSession({
        stage: 'conditions',
        profile: makeProfile({ profileCompleted: false }),
      }),
    });
    const diabetes = screen.getByRole('checkbox', { name: 'Diabetes' });
    await fireEvent.press(diabetes);
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Gluten' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Gluten' }));
    expect(screen.getByRole('checkbox', { name: 'Diabetes' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Gluten' })).not.toBeChecked();
    expect(screen.getByText('1 seleccionada')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('btn-save-conditions'));
    await waitFor(() =>
      expect(users.updateConditions).toHaveBeenCalledWith(expect.anything(), 'u1', ['diabetes'], {
        completeOnboarding: true,
      }),
    );
  });

  it('edits existing conditions from the profile without re-running onboarding', async () => {
    users.updateConditions.mockResolvedValueOnce();
    await renderScreen('EditConditions', ConditionsScreen, {
      session: makeSession({ profile: makeProfile({ conditionIds: ['lactosa'] }) }),
    });
    expect(screen.getByRole('checkbox', { name: 'Lactosa' })).toBeChecked();
    await fireEvent.press(screen.getByTestId('btn-save-conditions'));
    await waitFor(() =>
      expect(users.updateConditions).toHaveBeenCalledWith(expect.anything(), 'u1', ['lactosa'], {
        completeOnboarding: false,
      }),
    );
  });

  it('falls back to the bundled list when Firestore cannot be read', async () => {
    catalog.fetchCatalog.mockRejectedValue(new Error('offline'));
    await renderScreen('Conditions', ConditionsScreen, {
      session: makeSession({ stage: 'conditions' }),
    });
    expect(await screen.findByTestId('banner-seed-catalog')).toBeOnTheScreen();
    expect(screen.getAllByRole('checkbox')).toHaveLength(12);
  });
});
