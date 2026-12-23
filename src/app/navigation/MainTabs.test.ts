import { fontSize, minTouchSize } from '@/theme';

import { tabBarHeight } from './MainTabs';

describe('tabBarHeight', () => {
  it('leaves room for the icon, the label and the system inset', () => {
    const base = tabBarHeight(1, 0);
    expect(base).toBeGreaterThanOrEqual(minTouchSize);
    expect(base).toBeGreaterThanOrEqual(28 + fontSize.small);
    expect(tabBarHeight(1, 24)).toBe(base + 24);
  });

  it('grows with large system text and never shrinks below the default', () => {
    expect(tabBarHeight(2, 0) - tabBarHeight(1, 0)).toBeGreaterThanOrEqual(fontSize.small);
    expect(tabBarHeight(0.85, 0)).toBe(tabBarHeight(1, 0));
  });
});
