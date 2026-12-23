import { t } from '@/i18n';
import { useSpeech } from '@/hooks/useSpeech';

import { Button } from './Button';

type Props = {
  /** Built on press, so it always reads what is on screen now. */
  getText: () => string;
  testID?: string;
};

/** "Escuchar" / "Detener": reads a result aloud (verdict + reasons). */
export function SpeakButton({ getText, testID = 'btn-speak' }: Props) {
  const { speaking, speak, stop } = useSpeech();
  return (
    <Button
      title={speaking ? t('speech.stop') : t('speech.listen')}
      icon={speaking ? 'stop-circle-outline' : 'volume-high-outline'}
      variant="secondary"
      onPress={() => (speaking ? stop() : speak(getText()))}
      accessibilityLabel={speaking ? t('speech.stopA11y') : t('speech.listenA11y')}
      testID={testID}
    />
  );
}
