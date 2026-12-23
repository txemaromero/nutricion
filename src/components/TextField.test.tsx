import { fireEvent, render, screen } from '@testing-library/react-native';

import { FocusedFieldContext } from '@/hooks/useFocusedFieldScroll';

import { AppDialog } from './AppDialog';
import { TextField } from './TextField';

const focusedField = () => ({ focused: jest.fn(), blurred: jest.fn() });

describe('TextField and the keyboard (D-32)', () => {
  it('tells its Screen about the focus and still calls its own handlers', async () => {
    const context = focusedField();
    const onFocus = jest.fn();
    const onBlur = jest.fn();
    await render(
      <FocusedFieldContext.Provider value={context}>
        <TextField label="Nombre" testID="input-nombre" onFocus={onFocus} onBlur={onBlur} />
      </FocusedFieldContext.Provider>,
    );
    await fireEvent(screen.getByTestId('input-nombre'), 'focus');
    expect(context.focused).toHaveBeenCalledTimes(1);
    expect(context.focused.mock.calls[0]![0]).not.toBeNull();
    expect(onFocus).toHaveBeenCalled();

    await fireEvent(screen.getByTestId('input-nombre'), 'blur');
    expect(context.blurred).toHaveBeenCalledWith(context.focused.mock.calls[0]![0]);
    expect(onBlur).toHaveBeenCalled();
  });

  it('does not scroll the screen behind a dialog', async () => {
    const context = focusedField();
    await render(
      <FocusedFieldContext.Provider value={context}>
        <AppDialog visible title="Eliminar cuenta" actions={null} onRequestClose={jest.fn()}>
          <TextField label="Contraseña" testID="input-dialog" password />
        </AppDialog>
      </FocusedFieldContext.Provider>,
    );
    await fireEvent(screen.getByTestId('input-dialog'), 'focus');
    expect(context.focused).not.toHaveBeenCalled();
  });
});
