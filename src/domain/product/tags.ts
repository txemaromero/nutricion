/**
 * Open Food Facts taxonomy tags used by the domain (verified against the OFF
 * taxonomies on 2026-12-15).
 */

/** EU-authorised non-nutritive sweeteners counted by Nutri-Score 2023 (polyols excluded). */
export const NON_NUTRITIVE_SWEETENER_ADDITIVES: readonly string[] = [
  'en:e950', // acesulfame K
  'en:e951', // aspartame
  'en:e952', // cyclamates
  'en:e954', // saccharin
  'en:e955', // sucralose
  'en:e957', // thaumatin
  'en:e959', // neohesperidin DC
  'en:e960', // steviol glycosides
  'en:e960a',
  'en:e961', // neotame
  'en:e962', // aspartame-acesulfame salt
  'en:e969', // advantame
];

/** Spanish additive names that users may type instead of the E-number. */
export const ADDITIVE_NAMES_ES: readonly [RegExp, string][] = [
  [/glutamato\s+monos[oó]dico/i, 'en:e621'],
  [/aspartamo?/i, 'en:e951'],
  [/acesulfamo?(\s*k)?/i, 'en:e950'],
  [/ciclamato/i, 'en:e952'],
  [/sacarina/i, 'en:e954'],
  [/sucralosa/i, 'en:e955'],
  [/glic[oó]sidos?\s+de\s+esteviol/i, 'en:e960'],
];

export const ALCOHOL_CATEGORIES = ['en:alcoholic-beverages'];
export const ALCOHOL_INGREDIENTS = [
  'en:alcohol',
  'en:wine',
  'en:beer',
  'en:spirit',
  'en:rum',
  'en:brandy',
  'en:whisky',
  'en:liqueur',
  'en:cider',
];

export const CAFFEINE_INGREDIENTS = [
  'en:caffeine',
  'en:natural-caffeine',
  'en:caffeine-flavour',
  'en:coffee',
  'en:guarana',
  'en:green-tea',
  'en:black-tea',
  'en:mate',
];
export const CAFFEINE_CATEGORIES = ['en:energy-drinks', 'en:coffees', 'en:caffeinated-colas'];
