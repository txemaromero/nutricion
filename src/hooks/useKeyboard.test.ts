import { act, renderHook } from '@testing-library/react-native';
import { Keyboard } from 'react-native';

import { useKeyboard } from './useKeyboard';

describe('useKeyboard', () => {
  it('follows the keyboard height and top edge, and stops listening on unmount', async () => {
    const listeners: Record<string, (e: unknown) => void> = {};
    const remove = jest.fn();
    jest.spyOn(Keyboard, 'addListener').mockImplementation(((
      name: string,
      cb: (e: unknown) => void,
    ) => {
      listeners[name] = cb;
      return { remove };
    }) as never);

    const { result, unmount } = await renderHook(() => useKeyboard());
    expect(result.current).toEqual({ height: 0, top: null });
    // iOS listens to the "will" events, Android to the "did" ones.
    const show = listeners.keyboardWillShow ?? listeners.keyboardDidShow;
    const hide = listeners.keyboardWillHide ?? listeners.keyboardDidHide;
    await act(() => show({ endCoordinates: { height: 312, screenY: 603 } }));
    expect(result.current).toEqual({ height: 312, top: 603 });
    await act(() => hide({}));
    expect(result.current).toEqual({ height: 0, top: null });
    await unmount();
    expect(remove).toHaveBeenCalledTimes(2);
  });
});
