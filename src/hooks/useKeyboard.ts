import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

export type KeyboardState = {
  /** Height of the on-screen keyboard; 0 when hidden. */
  height: number;
  /** Screen Y of the keyboard's top edge; null when hidden. */
  top: number | null;
};

const HIDDEN: KeyboardState = { height: 0, top: null };

/**
 * The on-screen keyboard. Android draws edge to edge, so the window no
 * longer shrinks for it: screens add its height as bottom space and bring
 * the focused field above its top edge (D-24, D-32).
 */
export function useKeyboard(): KeyboardState {
  const [keyboard, setKeyboard] = useState<KeyboardState>(HIDDEN);
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (event) =>
      setKeyboard({ height: event.endCoordinates.height, top: event.endCoordinates.screenY }),
    );
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () =>
      setKeyboard(HIDDEN),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return keyboard;
}
