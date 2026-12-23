import { normalizeSearch } from '../history/history';

/**
 * Words AESAN uses for the 14 EU allergens, as Open Food Facts tags (the
 * ones the rules use). Matched on lower-case text without accents; a stem
 * also matches its plural ("sulfito" in "sulfitos").
 */
const ALLERGEN_WORDS: readonly (readonly [string, RegExp])[] = [
  ['en:milk', /\b(leche|lacteo|lactosa|caseina)/],
  ['en:eggs', /\b(huevo|ovoalbumina|albumina)/],
  ['en:gluten', /\b(gluten|trigo|cebada|centeno|espelta|kamut|avena)/],
  ['en:mustard', /\bmostaza/],
  ['en:soybeans', /\bsoja/],
  // "cachuete" is a misprint seen in a real AESAN title.
  ['en:peanuts', /\b(cacahuete|cachuete|mani(es)?\b)/],
  ['en:sulphur-dioxide-and-sulphites', /\b(sulfito|dioxido de azufre|anhidrido sulfuroso)/],
  [
    'en:nuts',
    /\b(frutos de cascara|frutos secos|almendra|avellana|nuez\b|nueces|anacardo|pistacho|macadamia|pacana)/,
  ],
  ['en:sesame-seeds', /\bsesamo/],
  ['en:fish', /\bpescado/],
  ['en:crustaceans', /\b(crustaceo|gamba|langostino|cangrejo|bogavante|cigala)/],
  ['en:molluscs', /\b(molusco|mejillon|almeja|calamar|pulpo|sepia|ostra)/],
  ['en:celery', /\bapio\b/],
  ['en:lupin', /\baltramuz/],
];

/** Allergen tags mentioned in a text. */
export function detectAllergens(text: string): string[] {
  const normalized = normalizeSearch(text);
  return ALLERGEN_WORDS.filter(([, words]) => words.test(normalized)).map(([tag]) => tag);
}

function segments(texts: readonly string[], pattern: RegExp): string {
  return texts.flatMap((text) => [...text.matchAll(pattern)].map((m) => m[1] ?? '')).join(' ');
}

/**
 * Allergens an allergy alert is about (D-33). Not every word counts: in
 * "sulfitos no declarados en el etiquetado de gamba blanca" the gamba is the
 * product, not the allergen. So the text is read in this order:
 * 1. "personas con alergia a … / intolerancia a …" (who the warning is for);
 * 2. "presencia de … no declarado / en …" (what was found);
 * 3. the whole title, as a last resort.
 */
export function alertAllergens(title: string, summary: string): string[] {
  const texts = [title, summary].map(normalizeSearch);
  const forWhom = detectAllergens(
    segments(texts, /personas con (.+?)(?::|\.| de la comercializacion|$)/g),
  );
  if (forWhom.length > 0) return forWhom;
  const found = detectAllergens(
    segments(texts, /presencia de (.+?)(?: no (?:declarad|incluid)| en |\.|$)/g),
  );
  if (found.length > 0) return found;
  return detectAllergens(texts[0] ?? '');
}
