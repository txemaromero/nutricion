import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { barPercent, VerdictBarChart } from './VerdictBarChart';

const counts = (apto: number, precaucion: number, noRecomendado: number, sinDatos = 0) => ({
  APTO: apto,
  PRECAUCION: precaucion,
  NO_RECOMENDADO: noRecomendado,
  SIN_DATOS: sinDatos,
});

// The rows are hidden from screen readers (the chart is announced as one
// summary), so queries must include hidden elements.
const HIDDEN = { includeHiddenElements: true };

const widthOf = (testID: string) =>
  StyleSheet.flatten(screen.getByTestId(testID, HIDDEN).props.style).width as string;

describe('barPercent', () => {
  it('scales to the largest count and keeps small counts visible', () => {
    expect(barPercent(4, 4)).toBe(100);
    expect(barPercent(1, 4)).toBe(25);
    expect(barPercent(1, 200)).toBe(3);
    expect(barPercent(0, 4)).toBe(0);
    expect(barPercent(0, 0)).toBe(0);
  });
});

describe('VerdictBarChart', () => {
  it('shows every verdict with its full name, number and bar', async () => {
    await render(<VerdictBarChart counts={counts(2, 0, 1)} rangeLabel="30 días" />);
    for (const name of ['Apto', 'Precaución', 'No recomendado']) {
      expect(screen.getByText(name, HIDDEN)).toBeOnTheScreen();
    }
    expect(screen.getByTestId('chart-row-NO_RECOMENDADO', HIDDEN)).toHaveTextContent(
      /No recomendado\s*1/,
    );
    expect(widthOf('chart-bar-APTO')).toBe('100%');
    expect(widthOf('chart-bar-NO_RECOMENDADO')).toBe('50%');
    expect(widthOf('chart-bar-PRECAUCION')).toBe('0%');
    // "Sin datos" only appears when it has products.
    expect(screen.queryByTestId('chart-row-SIN_DATOS', HIDDEN)).toBeNull();
  });

  it('adds the "Sin datos" row when there are such products', async () => {
    await render(<VerdictBarChart counts={counts(0, 0, 0, 3)} rangeLabel="Todo" />);
    expect(screen.getByTestId('chart-row-SIN_DATOS', HIDDEN)).toBeOnTheScreen();
    expect(widthOf('chart-bar-SIN_DATOS')).toBe('100%');
  });

  it('gives screen readers one summary and shows an empty state', async () => {
    const { rerender } = await render(
      <VerdictBarChart counts={counts(2, 0, 1)} rangeLabel="30 días" />,
    );
    expect(screen.getByTestId('verdict-chart')).toHaveAccessibleName(/\(30 días\): 2 aptos/);
    await rerender(<VerdictBarChart counts={counts(0, 0, 0)} rangeLabel="7 días" />);
    expect(screen.getByText('No hay productos consultados en este periodo.')).toBeOnTheScreen();
  });
});
