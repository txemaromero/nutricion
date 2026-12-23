/**
 * Design tokens (Figma prototype v2). Accessibility drives the values: the
 * reference user is over 55, possibly with low vision.
 * Contrast and sizes are verified in tokens.test.ts.
 */

export const colors = {
  /** Titles: intense blue. */
  primary: '#1E5BD8',
  /** Primary buttons: steel blue with white text. */
  button: '#3A6E96',
  buttonPressed: '#2C5677',
  onButton: '#FFFFFF',
  /** Secondary (outlined) buttons. */
  buttonSecondaryBorder: '#3A6E96',
  buttonSecondaryText: '#2C5677',
  disabled: '#9AA5B1',
  onDisabled: '#1A1A1A',

  background: '#FFFFFF',
  surface: '#F4F6F9',
  text: '#1A1A1A',
  textMuted: '#4A4A4A',
  placeholder: '#6B6B6B',
  /** Input borders: light grey that still reaches 3:1 (WCAG 1.4.11). */
  border: '#8C8C8C',
  /** Decorative separators and card outlines only (never the only cue). */
  divider: '#D5DAE1',
  focus: '#1E5BD8',

  error: '#B3261E',
  errorBackground: '#FCE8E6',
  info: '#1E4E8C',
  infoBackground: '#E7F0FB',
  warning: '#7A4A00',
  warningBackground: '#FFF1D6',
  success: '#1B6E36',
  successBackground: '#E6F4EA',

  verdict: {
    APTO: { foreground: '#1B6E36', background: '#E6F4EA' },
    PRECAUCION: { foreground: '#7A4A00', background: '#FFF1D6' },
    NO_RECOMENDADO: { foreground: '#B3261E', background: '#FCE8E6' },
    SIN_DATOS: { foreground: '#4A4A4A', background: '#EEEEEE' },
  },

  /** Official Nutri-Score palette; letters are large bold text (3:1 threshold). */
  nutriScore: {
    a: { background: '#038141', foreground: '#FFFFFF' },
    b: { background: '#85BB2F', foreground: '#1A1A1A' },
    c: { background: '#FECB02', foreground: '#1A1A1A' },
    d: { background: '#EE8100', foreground: '#1A1A1A' },
    e: { background: '#E63E11', foreground: '#FFFFFF' },
  },
} as const;

/** Font sizes in dp. Body text never below 16; titles 22 or more. */
export const fontSize = {
  small: 16,
  body: 18,
  large: 20,
  subtitle: 22,
  title: 28,
  display: 34,
} as const;

export const lineHeight = (size: number): number => Math.round(size * 1.4);

export const fontWeight = {
  regular: '400',
  medium: '500',
  bold: '700',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const radius = {
  sm: 6,
  md: 10,
  lg: 16,
  pill: 999,
} as const;

/** Minimum touch target (dp). */
export const minTouchSize = 48;

export const theme = { colors, fontSize, fontWeight, spacing, radius, minTouchSize, lineHeight };
export type Theme = typeof theme;
