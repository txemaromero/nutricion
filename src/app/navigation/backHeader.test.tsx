import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { renderWithProviders } from '@/__testUtils__/renderWithProviders';

import { WebBackButton } from './backHeader';

const mockGoBack = jest.fn();
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ goBack: mockGoBack }),
}));

describe('WebBackButton', () => {
  it('is named "Volver", not "Volver, back", and goes back', async () => {
    await renderWithProviders(<WebBackButton canGoBack label="Volver" />);
    await fireEvent.press(screen.getByLabelText('Volver'));
    // React Navigation runs it on the next animation frame.
    await waitFor(() => expect(mockGoBack).toHaveBeenCalled());
    expect(screen.queryByLabelText('Volver, back')).toBeNull();
  });

  it('is not shown when there is nowhere to go back to', async () => {
    await renderWithProviders(<WebBackButton canGoBack={false} />);
    expect(screen.queryByLabelText('Volver')).toBeNull();
  });
});
