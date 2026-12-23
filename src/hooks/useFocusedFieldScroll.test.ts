import { renderHook, waitFor } from '@testing-library/react-native';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';

import {
  FIELD_GAP,
  useFocusedFieldScroll,
  type MeasurableField,
  type ScrollableArea,
} from './useFocusedFieldScroll';
import type { KeyboardState } from './useKeyboard';

/** A view whose position on screen is known (top and height). */
const at = (top: number, height = 56): MeasurableField => ({
  measureInWindow: (callback) => callback(0, top, 360, height),
});

// The list starts at y = 100, below the header.
function scrollArea(): ScrollableArea & { scrollTo: jest.Mock } {
  return { ...at(100, 700), scrollTo: jest.fn() };
}

const HIDDEN: KeyboardState = { height: 0, top: null };
const OPEN: KeyboardState = { height: 300, top: 500 };

async function setup(keyboard: KeyboardState) {
  const scroll = scrollArea();
  const ref = { current: scroll };
  const hook = await renderHook(({ kb }: { kb: KeyboardState }) => useFocusedFieldScroll(ref, kb), {
    initialProps: { kb: keyboard },
  });
  const scrolledTo = (y: number) =>
    (hook.result.current.onScroll as (e: NativeSyntheticEvent<NativeScrollEvent>) => void)({
      nativeEvent: { contentOffset: { x: 0, y } },
    } as NativeSyntheticEvent<NativeScrollEvent>);
  return { ...hook, scroll, scrolledTo };
}

describe('useFocusedFieldScroll (D-32)', () => {
  it('reveals the focused field once the keyboard has opened', async () => {
    const { result, rerender, scroll, scrolledTo } = await setup(HIDDEN);
    scrolledTo(40);
    // The field is under where the keyboard will be (bottom at 656).
    result.current.context.focused(at(600));
    expect(scroll.scrollTo).not.toHaveBeenCalled();

    await rerender({ kb: OPEN });
    // 656 has to end at 500 - gap: scroll 180 more than the current 40.
    await waitFor(() =>
      expect(scroll.scrollTo).toHaveBeenCalledWith({
        y: 40 + 656 + FIELD_GAP - 500,
        animated: true,
      }),
    );
  });

  it('scrolls at once when moving to another field with the keyboard open', async () => {
    const { result, scroll } = await setup(OPEN);
    result.current.context.focused(at(470));
    expect(scroll.scrollTo).toHaveBeenCalledWith({ y: 470 + 56 + FIELD_GAP - 500, animated: true });
  });

  it('never moves a field that is already in view', async () => {
    const { result, rerender, scroll } = await setup(HIDDEN);
    result.current.context.focused(at(200));
    await rerender({ kb: OPEN });
    result.current.context.focused(at(300));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(scroll.scrollTo).not.toHaveBeenCalled();
  });

  it('reveals the field again when the keyboard changes size (numeric keyboards)', async () => {
    const { result, rerender, scroll } = await setup(OPEN);
    result.current.context.focused(at(380));
    expect(scroll.scrollTo).not.toHaveBeenCalled();
    await rerender({ kb: { height: 360, top: 440 } });
    await waitFor(() =>
      expect(scroll.scrollTo).toHaveBeenCalledWith({
        y: 380 + 56 + FIELD_GAP - 440,
        animated: true,
      }),
    );
  });

  it('forgets a field once it loses the focus', async () => {
    const { result, rerender, scroll } = await setup(HIDDEN);
    const field = at(600);
    result.current.context.focused(field);
    result.current.context.blurred(field);
    await rerender({ kb: OPEN });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(scroll.scrollTo).not.toHaveBeenCalled();
  });

  it('never scrolls above the start of the list', async () => {
    const { result, scroll } = await setup(OPEN);
    // Focused from code while above the visible area, with the list at the top.
    result.current.context.focused(at(20));
    expect(scroll.scrollTo).toHaveBeenCalledWith({ y: 0, animated: true });
  });
});
