import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as Speech from 'expo-speech';

import { pickSpanishVoice, resetSpeechVoiceCache, speechOptions } from '@/hooks/useSpeech';

import { SpeakButton } from './SpeakButton';

const speech = jest.mocked(Speech);

describe('SpeakButton', () => {
  beforeEach(() => jest.clearAllMocks());

  it('reads the text in Spanish, a little slower, and can be stopped', async () => {
    await render(<SpeakButton getText={() => 'Nutella. No recomendado.'} />);
    await fireEvent.press(
      screen.getByRole('button', { name: 'Escuchar el resultado en voz alta' }),
    );
    await waitFor(() =>
      expect(speech.speak).toHaveBeenCalledWith(
        'Nutella. No recomendado.',
        expect.objectContaining({ language: 'es-ES', rate: 0.9 }),
      ),
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Detener la lectura en voz alta' }));
    expect(speech.stop).toHaveBeenCalled();
    expect(
      screen.getByRole('button', { name: 'Escuchar el resultado en voz alta' }),
    ).toBeOnTheScreen();
  });

  it('goes back to "Escuchar" when the voice finishes', async () => {
    await render(<SpeakButton getText={() => 'Texto'} />);
    await fireEvent.press(screen.getByTestId('btn-speak'));
    expect(screen.getByText('Detener')).toBeOnTheScreen();
    await waitFor(() => expect(speech.speak).toHaveBeenCalled());
    const options = speech.speak.mock.calls[0]![1]!;
    await act(async () => {
      (options.onDone as () => void)();
    });
    expect(screen.getByText('Escuchar')).toBeOnTheScreen();
  });

  it('stops reading when the screen closes', async () => {
    const { unmount } = await render(<SpeakButton getText={() => 'Texto'} />);
    await unmount();
    expect(speech.stop).toHaveBeenCalled();
  });
});

describe('voice choice', () => {
  const voice = (identifier: string, language: string) =>
    ({ identifier, name: identifier, language, quality: 'Default' }) as never;

  it('prefers an offline voice from Spain, then any Spanish voice', () => {
    expect(
      pickSpanishVoice([
        voice('en-us-x-iog-local', 'en-US'),
        voice('es-es-x-eea-network', 'es-ES'),
        voice('es-es-x-eed-local', 'es-ES'),
        voice('es-us-x-sfb-local', 'es-US'),
      ]),
    ).toBe('es-es-x-eed-local');
    expect(pickSpanishVoice([voice('es-us-x-sfb-local', 'es_US')])).toBe('es-us-x-sfb-local');
    expect(pickSpanishVoice([voice('en-us-x-iog-local', 'en-US')])).toBeUndefined();
  });

  it('passes only the language on Android (expo-speech rejects "es-ES" there)', () => {
    expect(speechOptions('android', 'es-es-x-eed-local')).toEqual({
      language: 'es',
      rate: 0.9,
      voice: 'es-es-x-eed-local',
    });
    expect(speechOptions('ios', undefined)).toEqual({ language: 'es-ES', rate: 0.9 });
  });

  it('does not start a reading stopped while the voices were loading', async () => {
    jest.clearAllMocks();
    resetSpeechVoiceCache();
    let resolveVoices: (voices: never[]) => void = () => undefined;
    speech.getAvailableVoicesAsync.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveVoices = resolve;
      }),
    );
    await render(<SpeakButton getText={() => 'Texto'} />);
    await fireEvent.press(screen.getByTestId('btn-speak'));
    await fireEvent.press(screen.getByTestId('btn-speak'));
    await act(async () => {
      resolveVoices([]);
      await Promise.resolve();
    });
    expect(speech.speak).not.toHaveBeenCalled();
    expect(screen.getByText('Escuchar')).toBeOnTheScreen();
  });
});
