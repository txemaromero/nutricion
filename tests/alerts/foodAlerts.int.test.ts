import { doc, setDoc } from 'firebase/firestore';

import {
  CAPTURED_ALERTS,
  loadAesanFixture as page,
} from '@/data/aesan/__fixtures__/loadAesanFixtures';
import { parseAlertList, parseAlertPage } from '@/data/aesan/parseAesan';
import { listRecentAlerts } from '@/data/firebase/alertsRepo';
import { alertsForProfile } from '@/domain/alerts/relevance';
import { syncFoodAlerts } from '@/domain/alerts/sync';
import { SEED_RULES } from '@/domain/suitability/seed';

import { knownAlertIds, saveAlert } from '../../functions/src/alertsAdmin';
import {
  clearFirestoreEmulator,
  createSignedInClient,
  getAdminDb,
  type TestClient,
} from '../helpers/emulators';

/**
 * The syncFoodAlerts function's work on the emulator (D-33): AESAN's real
 * pages, saved as fixtures (no network), copied with the Admin SDK as the
 * function does, then read by the app with a signed-in client.
 */
const CAPTURED: readonly string[] = CAPTURED_ALERTS;

function deps() {
  const admin = getAdminDb();
  return {
    // Only the alerts whose pages were captured.
    fetchList: async () => parseAlertList(page('list')).filter((a) => CAPTURED.includes(a.id)),
    fetchAlert: jest.fn(async (listed: { id: string }) => parseAlertPage(page(listed.id))),
    knownIds: (ids: string[]) => knownAlertIds(admin, ids),
    save: (alert: Parameters<typeof saveAlert>[1]) => saveAlert(admin, alert),
  };
}

let client: TestClient;

beforeAll(async () => {
  await clearFirestoreEmulator();
});

beforeEach(async () => {
  client = await createSignedInClient();
});

afterEach(async () => {
  await client.cleanup();
});

describe('food alerts on Firestore (D-33)', () => {
  it('copies the new alerts once, and the app reads them back', async () => {
    const first = deps();
    await expect(syncFoodAlerts(first)).resolves.toEqual({
      listed: 6,
      added: ['2026_87_ampliacion', '2026_81', '2026_89', '2026_84', '2026_83', '2026_78'],
      failed: [],
    });

    // A second run reads no page: every alert is stored.
    const second = deps();
    await expect(syncFoodAlerts(second)).resolves.toMatchObject({ added: [] });
    expect(second.fetchAlert).not.toHaveBeenCalled();

    const alerts = await listRecentAlerts(client.db);
    // Newest first; on the same day (27/11), Firestore orders by id, also descending.
    expect(alerts.map((a) => a.id)).toEqual([
      '2026_89',
      '2026_87_ampliacion',
      '2026_84',
      '2026_83',
      '2026_81',
      '2026_78',
    ]);
    const mustard = alerts.find((a) => a.id === '2026_89')!;
    expect(mustard).toMatchObject({
      category: 'allergy',
      allergens: ['en:mustard'],
      products: [{ name: 'Organic Soba Noodles', brand: 'Hakubaku' }],
    });
    expect(Math.abs(Date.now() - mustard.fetchedAt.getTime())).toBeLessThan(60_000);

    // A user allergic to mustard gets it; a user with diabetes, only the general ones.
    const ids = (conditionIds: string[]) =>
      alertsForProfile(alerts, conditionIds, SEED_RULES).map((a) => a.id);
    expect(ids(['alergia-verduras-frutas'])).toContain('2026_89');
    expect(ids(['diabetes'])).toEqual(['2026_87_ampliacion', '2026_81']);
  });

  it('can be read by any signed-in user but written only by the server', async () => {
    await expect(
      setDoc(doc(client.db, 'foodAlerts', '2026_999'), { title: 'Alerta falsa' }),
    ).rejects.toMatchObject({ code: 'permission-denied' });
  });
});
