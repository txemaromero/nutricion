import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  type RefObject,
} from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';

import { spacing } from '@/theme';
import { scrollDeltaToShow } from '@/utils/fieldScroll';

import type { KeyboardState } from './useKeyboard';

type MeasureCallback = (x: number, y: number, width: number, height: number) => void;

/** What a field needs to offer: its position on screen. */
export type MeasurableField = { measureInWindow: (callback: MeasureCallback) => void };

/** What the screen's scroll view needs to offer. */
export type ScrollableArea = MeasurableField & {
  scrollTo: (options: { y: number; animated?: boolean }) => void;
};

/** How a text field tells its Screen about the focus (D-32). */
export type FocusedField = {
  focused: (field: MeasurableField | null) => void;
  blurred: (field: MeasurableField | null) => void;
};

/**
 * Lets the text fields of a Screen ask it to bring them above the keyboard.
 * null outside a scrolling Screen and inside dialogs: nothing to scroll.
 */
export const FocusedFieldContext = createContext<FocusedField | null>(null);

export function useFocusedFieldContext(): FocusedField | null {
  return useContext(FocusedFieldContext);
}

/** Room left between the focused field and the keyboard or the header. */
export const FIELD_GAP = spacing.lg;

/**
 * Brings the focused field above the keyboard (D-32). Android draws edge to
 * edge and the window does not shrink for the keyboard, so nothing scrolls
 * the field into view by itself; the screen only had room to scroll (D-24).
 * - Focusing a field with the keyboard open scrolls at once.
 * - When the keyboard opens or changes size (a numeric keyboard is taller),
 *   the focused field is revealed once the keyboard is shown and its height
 *   laid out as bottom space.
 * It only scrolls as much as needed, never for a field already in view. On
 * the web there are no keyboard events: the browser scrolls by itself.
 */
export function useFocusedFieldScroll(
  scrollRef: RefObject<ScrollableArea | null>,
  keyboard: KeyboardState,
): {
  context: FocusedField;
  onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
} {
  const offset = useRef(0);
  const current = useRef<MeasurableField | null>(null);
  const keyboardTop = useRef<number | null>(keyboard.top);
  // Before the effects below, which read it.
  useLayoutEffect(() => {
    keyboardTop.current = keyboard.top;
  }, [keyboard.top]);

  const reveal = useCallback(
    (field: MeasurableField) => {
      const scroll = scrollRef.current;
      if (!scroll || keyboardTop.current === null) return;
      scroll.measureInWindow((_x, areaTop) => {
        field.measureInWindow((_fx, top, _width, height) => {
          const bottom = keyboardTop.current;
          if (bottom === null) return;
          const delta = scrollDeltaToShow({ top, height }, { top: areaTop, bottom }, FIELD_GAP);
          if (delta !== 0) {
            scroll.scrollTo({ y: Math.max(0, offset.current + delta), animated: true });
          }
        });
      });
    },
    [scrollRef],
  );

  // The keyboard opened (after the focus) or changed size.
  useEffect(() => {
    const field = current.current;
    if (keyboard.top === null || !field) return undefined;
    // One frame for the bottom space to reach the native view first.
    const frame = requestAnimationFrame(() => reveal(field));
    return () => cancelAnimationFrame(frame);
  }, [keyboard.top, reveal]);

  const context = useMemo<FocusedField>(
    () => ({
      focused: (field) => {
        current.current = field;
        if (field && keyboardTop.current !== null) reveal(field);
      },
      blurred: (field) => {
        if (current.current === field) current.current = null;
      },
    }),
    [reveal],
  );

  const onScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    offset.current = event.nativeEvent.contentOffset.y;
  }, []);

  return { context, onScroll };
}
