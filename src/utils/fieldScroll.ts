/** Vertical position and size of a field, in window coordinates. */
export type FieldBox = { top: number; height: number };

/** The part of the screen where a field can be seen. */
export type VisibleArea = {
  /** Top of the scroll view (below the header). */
  top: number;
  /** Top of the keyboard. */
  bottom: number;
};

/**
 * How far to scroll (positive: content up) so that a field is fully visible
 * with `gap` of room around it, or 0 when it already is (D-32).
 * - A field under the keyboard rises until it sits `gap` above it.
 * - A field above the visible area (focused from code) comes down.
 * - A field taller than the visible area shows its top, where typing starts.
 */
export function scrollDeltaToShow(field: FieldBox, area: VisibleArea, gap: number): number {
  const room = area.bottom - area.top - 2 * gap;
  if (field.height > room) return field.top - (area.top + gap);
  const below = field.top + field.height + gap - area.bottom;
  if (below > 0) return below;
  const above = field.top - gap - area.top;
  if (above < 0) return above;
  return 0;
}
