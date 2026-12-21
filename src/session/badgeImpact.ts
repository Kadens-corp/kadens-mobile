import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect } from 'react';

import { getPreferences } from '@/db';

/**
 * L'impact d'un badge (#145) : la vibration et le son de métal, chacun avec son
 * interrupteur dans les réglages. Le lecteur se charge au montage et pas à
 * l'impact, sinon le son arriverait après l'image ; il se libère avec l'écran.
 *
 * **`mixWithOthers`** : on s'entraîne en musique, un badge ne la coupe pas.
 *
 * Le son vient de `tools/badge-sound.mjs`, synthétisé : aucun droit à créditer.
 */
export function useBadgeImpact(): () => void {
  const player = useAudioPlayer(require('../../assets/sounds/badge.wav'));

  useEffect(() => {
    setAudioModeAsync({ interruptionMode: 'mixWithOthers', playsInSilentMode: false }).catch(
      () => undefined,
    );
  }, []);

  return useCallback(() => {
    const { vibrate, badgeSound } = getPreferences();

    if (vibrate) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => undefined);
    }
    if (badgeSound) {
      // Un second badge rejoue le même lecteur, arrêté à la fin du premier.
      player.seekTo(0).catch(() => undefined);
      player.play();
    }
  }, [player]);
}
