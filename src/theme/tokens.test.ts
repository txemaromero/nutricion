import { contrastRatio } from '@/utils/contrast';

import { colors, fontSize, minTouchSize } from './tokens';

const AA_TEXT = 4.5;
const AA_LARGE_TEXT_OR_UI = 3;

type Pair = [name: string, foreground: string, background: string];

describe('design tokens · accessibility', () => {
  it.each<Pair>([
    ['title on background', colors.primary, colors.background],
    ['text on background', colors.text, colors.background],
    ['muted text on background', colors.textMuted, colors.background],
    ['placeholder on background', colors.placeholder, colors.background],
    ['button label on button', colors.onButton, colors.button],
    ['button label on pressed button', colors.onButton, colors.buttonPressed],
    ['secondary button label', colors.buttonSecondaryText, colors.background],
    ['disabled button label', colors.onDisabled, colors.disabled],
    ['text on surface', colors.text, colors.surface],
    ['error text', colors.error, colors.errorBackground],
    ['info text', colors.info, colors.infoBackground],
    ['warning text', colors.warning, colors.warningBackground],
    ['success text', colors.success, colors.successBackground],
    ...Object.entries(colors.verdict).map(([verdict, c]): Pair => [
      `verdict ${verdict}`,
      c.foreground,
      c.background,
    ]),
  ])('%s reaches AA (4.5:1)', (_name, fg, bg) => {
    expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(AA_TEXT);
  });

  it.each(Object.entries(colors.nutriScore))(
    'Nutri-Score %s letter (large bold text) reaches 3:1',
    (_grade, c) => {
      expect(contrastRatio(c.foreground, c.background)).toBeGreaterThanOrEqual(AA_LARGE_TEXT_OR_UI);
    },
  );

  it('input border reaches 3:1 against the background (non-text contrast)', () => {
    expect(contrastRatio(colors.border, colors.background)).toBeGreaterThanOrEqual(
      AA_LARGE_TEXT_OR_UI,
    );
  });

  it('never uses body text below 16 and titles are 22 or more', () => {
    expect(Math.min(...Object.values(fontSize))).toBeGreaterThanOrEqual(16);
    expect(fontSize.subtitle).toBeGreaterThanOrEqual(22);
    expect(fontSize.title).toBeGreaterThanOrEqual(22);
  });

  it('touch targets are at least 48 dp', () => {
    expect(minTouchSize).toBeGreaterThanOrEqual(48);
  });
});
