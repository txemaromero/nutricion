import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Keyboard } from 'react-native';

import { spacing } from '@/theme';

import { AppDialog } from './AppDialog';
import { Banner } from './Banner';
import { Button } from './Button';
import { CheckboxRow } from './CheckboxRow';
import { PasswordStrengthMeter } from './PasswordStrengthMeter';
import { RadioGroup } from './RadioGroup';
import { TextField } from './TextField';

describe('Button', () => {
  it('is an accessible button that calls onPress', async () => {
    const onPress = jest.fn();
    await render(<Button title="Guardar" onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does not fire while loading or disabled and announces it', async () => {
    const onPress = jest.fn();
    await render(<Button title="Guardar" onPress={onPress} loading testID="b" />);
    expect(screen.getByTestId('b')).toBeDisabled();
    expect(screen.getByTestId('b')).toBeBusy();
    await fireEvent.press(screen.getByTestId('b'));
    expect(onPress).not.toHaveBeenCalled();
  });

  it('uses the link role for link buttons', async () => {
    await render(<Button title="Ver todo" variant="link" onPress={jest.fn()} />);
    expect(screen.getByRole('link', { name: 'Ver todo' })).toBeOnTheScreen();
  });
});

describe('TextField', () => {
  it('shows a visible label, the error as text and announces it', async () => {
    await render(<TextField label="Email" value="" error="Escribe un email válido" testID="f" />);
    expect(screen.getByText('Email')).toBeOnTheScreen();
    expect(screen.getByTestId('f-error')).toHaveTextContent('⚠ Escribe un email válido');
    expect(screen.getByLabelText('Email')).toBeOnTheScreen();
  });

  it('toggles password visibility', async () => {
    await render(<TextField label="Contraseña" value="secreta" password testID="p" />);
    expect(screen.getByTestId('p').props.secureTextEntry).toBe(true);
    await fireEvent.press(screen.getByRole('button', { name: 'Mostrar Contraseña' }));
    expect(screen.getByTestId('p').props.secureTextEntry).toBe(false);
  });

  it('wraps read-only values so they stay visible with large text', async () => {
    await render(
      <TextField label="Email" value="a.long.address@example.com" editable={false} testID="e" />,
    );
    expect(screen.getByTestId('e').props).toMatchObject({ multiline: true, scrollEnabled: false });
    await render(<TextField label="Nombre" value="Ana" testID="n" />);
    expect(screen.getByTestId('n').props.multiline).toBe(false);
  });
});

describe('CheckboxRow', () => {
  it('exposes the checked state and toggles from the whole row', async () => {
    const onToggle = jest.fn();
    const { rerender } = await render(
      <CheckboxRow label="Diabetes" checked={false} onToggle={onToggle} />,
    );
    const row = screen.getByRole('checkbox', { name: 'Diabetes' });
    expect(row).not.toBeChecked();
    await fireEvent.press(row);
    expect(onToggle).toHaveBeenCalled();
    await rerender(<CheckboxRow label="Diabetes" checked onToggle={onToggle} />);
    expect(screen.getByRole('checkbox', { name: 'Diabetes' })).toBeChecked();
  });
});

describe('RadioGroup', () => {
  it('selects an option', async () => {
    const onChange = jest.fn();
    await render(
      <RadioGroup
        label="Género"
        value="femenino"
        onChange={onChange}
        error="Selecciona una opción"
        options={[
          { value: 'masculino', label: 'Masculino' },
          { value: 'femenino', label: 'Femenino' },
        ]}
      />,
    );
    expect(screen.getByRole('radio', { name: 'Femenino' })).toBeChecked();
    await fireEvent.press(screen.getByRole('radio', { name: 'Masculino' }));
    expect(onChange).toHaveBeenCalledWith('masculino');
    expect(screen.getByText('⚠ Selecciona una opción')).toBeOnTheScreen();
  });
});

describe('Banner, dialog and strength meter', () => {
  it('renders an alert banner with its message', async () => {
    await render(<Banner tone="error" message="Algo falló" />);
    expect(screen.getByRole('alert', { name: 'Algo falló' })).toHaveTextContent(/Algo falló/);
  });

  it('renders the dialog only when visible', async () => {
    const { rerender } = await render(
      <AppDialog visible={false} title="Título" onRequestClose={jest.fn()} actions={null} />,
    );
    expect(screen.queryByText('Título')).toBeNull();
    await rerender(
      <AppDialog
        visible
        title="Título"
        message="Mensaje"
        onRequestClose={jest.fn()}
        actions={<Button title="Aceptar" onPress={jest.fn()} />}
      />,
    );
    // Modal content may render asynchronously: wait for it.
    expect(await screen.findByText('Mensaje')).toBeOnTheScreen();
    expect(await screen.findByRole('button', { name: 'Aceptar' })).toBeOnTheScreen();
  });

  it('keeps the dialog above the on-screen keyboard, so its buttons stay in sight', async () => {
    const listeners: Record<string, (e: unknown) => void> = {};
    const spy = jest.spyOn(Keyboard, 'addListener').mockImplementation(((
      name: string,
      cb: (e: unknown) => void,
    ) => {
      listeners[name] = cb;
      return { remove: jest.fn() };
    }) as never);
    await render(
      <AppDialog visible title="Título" testID="dlg" onRequestClose={jest.fn()} actions={null} />,
    );
    const backdrop = () => screen.getByTestId('dlg-backdrop');
    expect(await screen.findByTestId('dlg-backdrop')).toHaveStyle({ paddingBottom: spacing.lg });
    const show = listeners.keyboardWillShow ?? listeners.keyboardDidShow;
    await act(() => show({ endCoordinates: { height: 300, screenY: 615 } }));
    expect(backdrop()).toHaveStyle({ paddingBottom: spacing.lg + 300 });
    spy.mockRestore();
  });

  it('describes password strength in words', async () => {
    const { rerender } = await render(<PasswordStrengthMeter password="" />);
    expect(screen.queryByTestId('password-strength')).toBeNull();
    await rerender(<PasswordStrengthMeter password="abc" />);
    expect(screen.getByText('Seguridad de la contraseña: demasiado corta')).toBeOnTheScreen();
    await rerender(<PasswordStrengthMeter password="Abcdefgh1!" />);
    expect(screen.getByText('Seguridad de la contraseña: fuerte')).toBeOnTheScreen();
  });
});
