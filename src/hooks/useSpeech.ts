import * as Speech from 'expo-speech';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

/** A little slower than normal: easier to follow for older users. */
export const SPEECH_RATE = 0.9;

const normalise = (language: string) => language.toLowerCase().replace('_', '-');

/**
 * Chooses a Spanish voice among the installed ones: from Spain first, then
 * any Spanish; offline voices before network ones (they work without data).
 */
export function pickSpanishVoice(voices: readonly Speech.Voice[]): string | undefined {
  const spanish = voices.filter((v) => normalise(v.language).startsWith('es'));
  const best = (list: Speech.Voice[]) =>
    list.find((v) => !v.identifier.includes('network')) ?? list[0];
  const fromSpain = spanish.filter((v) => normalise(v.language) === 'es-es');
  return (best(fromSpain) ?? best(spanish))?.identifier;
}

/**
 * Options for Speech.speak. On Android expo-speech builds the locale with
 * Locale.Builder().setLanguage(), which only accepts a language ("es"): with
 * "es-ES" it silently falls back to the phone's language (verified on the
 * emulator, 2026-12-15). The voice pins Spanish from Spain when installed.
 */
export function speechOptions(platform: string, voice: string | undefined): Speech.SpeechOptions {
  return {
    language: platform === 'android' ? 'es' : 'es-ES',
    rate: SPEECH_RATE,
    ...(voice !== undefined && { voice }),
  };
}

let spanishVoice: Promise<string | undefined> | undefined;

/** Tests only: forget the voice found (installed voices are read once). */
export function resetSpeechVoiceCache(): void {
  spanishVoice = undefined;
}

function findSpanishVoice(): Promise<string | undefined> {
  spanishVoice ??= Speech.getAvailableVoicesAsync()
    .then(pickSpanishVoice)
    .catch(() => undefined);
  return spanishVoice;
}

/**
 * Reads texts aloud with the system voice. Starting a new text stops the
 * current one, and leaving the screen stops it too.
 */
export function useSpeech() {
  const [speaking, setSpeaking] = useState(false);
  // Each request gets a number: a stop (or a newer request) cancels a request
  // still waiting for the voice list.
  const request = useRef(0);

  const stop = useCallback(() => {
    request.current += 1;
    setSpeaking(false);
    void Speech.stop();
  }, []);

  const speak = useCallback((text: string) => {
    const id = (request.current += 1);
    void Speech.stop();
    setSpeaking(true);
    const done = () => {
      if (request.current === id) setSpeaking(false);
    };
    void findSpanishVoice().then((voice) => {
      if (request.current !== id) return;
      Speech.speak(text, {
        ...speechOptions(Platform.OS, voice),
        onDone: done,
        onStopped: done,
        onError: done,
      });
    });
  }, []);

  useEffect(
    () => () => {
      request.current += 1;
      void Speech.stop();
    },
    [],
  );

  return { speaking, speak, stop };
}
