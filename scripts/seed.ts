/**
 * Loads the catalog (conditions, rules, recommendations) into Firestore.
 *
 *   npm run seed                 -> Firestore emulator (127.0.0.1:8080), project demo-nutricion
 *   npm run seed -- --prod       -> real project: needs GOOGLE_APPLICATION_CREDENTIALS
 *                                   (service account JSON) and FIREBASE_PROJECT_ID
 *   npm run seed -- --prune      -> also deletes catalog documents that are not in the seed
 *
 * The data lives in src/domain/suitability/seed/*.json (also bundled in the
 * app as an offline fallback).
 */
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

import { seedCatalog } from './seedCatalog';

const DEMO_PROJECT_ID = 'demo-nutricion';
const args = new Set(process.argv.slice(2));
const prod = args.has('--prod');
const prune = args.has('--prune');

async function main(): Promise<void> {
  let target: string;
  if (prod) {
    const projectId = process.env.FIREBASE_PROJECT_ID ?? '';
    if (!projectId || !process.env.GOOGLE_APPLICATION_CREDENTIALS) {
      throw new Error('--prod needs FIREBASE_PROJECT_ID and GOOGLE_APPLICATION_CREDENTIALS');
    }
    if (process.env.FIRESTORE_EMULATOR_HOST) {
      throw new Error('--prod with FIRESTORE_EMULATOR_HOST set: refusing to guess the target');
    }
    initializeApp({ credential: applicationDefault(), projectId });
    target = `PROJECT ${projectId}`;
  } else {
    process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8080';
    initializeApp({ projectId: process.env.GCLOUD_PROJECT ?? DEMO_PROJECT_ID });
    target = `emulator ${process.env.FIRESTORE_EMULATOR_HOST}`;
  }

  console.log(`Seeding catalog into ${target}${prune ? ' (prune)' : ''}`);
  const report = await seedCatalog(getFirestore(), { prune });
  for (const [name, { written, pruned }] of Object.entries(report)) {
    console.log(`  ${name}: ${written} written${prune ? `, ${pruned} pruned` : ''}`);
  }
  console.log('Done.');
}

main().catch((error: unknown) => {
  console.error((error as Error).message);
  process.exit(1);
});
