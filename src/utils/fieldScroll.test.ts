import { scrollDeltaToShow } from './fieldScroll';

// A screen whose list starts at y = 100 (below the header), with the
// keyboard's top edge at y = 500, and 24 of room around the field.
const AREA = { top: 100, bottom: 500 };
const GAP = 24;

describe('scrollDeltaToShow (D-32)', () => {
  it('leaves a field that is already in view where it is', () => {
    expect(scrollDeltaToShow({ top: 200, height: 56 }, AREA, GAP)).toBe(0);
    // Exactly at the limits.
    expect(scrollDeltaToShow({ top: 124, height: 56 }, AREA, GAP)).toBe(0);
    expect(scrollDeltaToShow({ top: 420, height: 56 }, AREA, GAP)).toBe(0);
  });

  it('raises a field under the keyboard until it sits just above it', () => {
    // Bottom at 656: it has to end at 476 (500 - 24).
    expect(scrollDeltaToShow({ top: 600, height: 56 }, AREA, GAP)).toBe(180);
    // Partly covered.
    expect(scrollDeltaToShow({ top: 430, height: 56 }, AREA, GAP)).toBe(10);
  });

  it('brings down a field above the visible area', () => {
    expect(scrollDeltaToShow({ top: 40, height: 56 }, AREA, GAP)).toBe(-84);
  });

  it('shows the top of a field taller than the room left', () => {
    // A long ingredients box: 400 tall, only 352 of room.
    expect(scrollDeltaToShow({ top: 300, height: 400 }, AREA, GAP)).toBe(176);
    expect(scrollDeltaToShow({ top: 50, height: 400 }, AREA, GAP)).toBe(-74);
  });
});
