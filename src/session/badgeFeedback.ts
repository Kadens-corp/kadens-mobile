import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useMemo } from 'react';

import { getPreferences } from '@/db';

/**
 * La place d'un badge dans la série jouée : il l'ouvre, il la continue d'un pas,
 * ou il la referme.
 */
export type BadgeCue = 'open' | 'step-1' | 'step-2' | 'step-3' | 'close';

const SOUNDS: Record<BadgeCue, number> = {
  open: require('../../assets/sounds/badge-open.wav'),
  'step-1': require('../../assets/sounds/badge-step-1.wav'),
  'step-2': require('../../assets/sounds/badge-step-2.wav'),
  'step-3': require('../../assets/sounds/badge-step-3.wav'),
  close: require('../../assets/sounds/badge-close.wav'),
};

/** Les pas, du dernier au premier : on les compte depuis la fin (cf. `badgeCue`). */
const STEPS_FROM_END: BadgeCue[] = ['step-3', 'step-2', 'step-1'];

/**
 * Quel son pour ce badge (#145) ?
 *
 * Une séance peut en rapporter quatre ou cinq, et le même son cinq fois de suite
 * agace. La série forme donc une seule phrase : le premier joue la signature, le
 * dernier la résout, ceux du milieu font un pas court et plus doux entre les
 * deux. Un badge seul ouvre, et s'arrête là : la signature se tient sans suite.
 *
 * Les pas se comptent **depuis la fin**, parce que c'est l'accord du troisième
 * qui appelle celui de la fermeture : une série de trois joue ouverture, pas 3,
 * fermeture. Au-delà de cinq badges, ils tournent.
 */
export function badgeCue({ first, remaining }: { first: boolean; remaining: number }): BadgeCue {
  if (first) {
    return 'open';
  }
  if (remaining <= 0) {
    return 'close';
  }

  return STEPS_FROM_END[(remaining - 1) % STEPS_FROM_END.length];
}

export interface BadgeFeedback {
  /** Lance le son. Il commence pendant la chute, avant l'impact. */
  onSound: () => void;
  /** La vibration, à l'impact. */
  onImpact: () => void;
}

/**
 * Ce qu'un badge fait entendre et sentir (#145) : le son et la vibration, chacun
 * avec son interrupteur dans les réglages. Deux déclencheurs et pas un, parce
 * que le son accompagne toute la scène et que la vibration n'en marque que le
 * choc ; c'est `BadgeUnlock` qui tient l'horloge.
 *
 * **À appeler dans un composant remonté à chaque badge, avec un `cue` qui ne
 * bouge plus.** Le lecteur se charge au montage, sinon le son arriverait après
 * l'image, et il se libère avec la scène ; changer de `cue` en route le
 * remplacerait, et couperait le son en cours.
 *
 * **`mixWithOthers`** : on s'entraîne en musique, un badge ne la coupe pas.
 *
 * Les sons viennent de `tools/badge-sound.mjs`, synthétisés : aucun droit à
 * créditer.
 */
export function useBadgeFeedback(cue: BadgeCue): BadgeFeedback {
  const player = useAudioPlayer(SOUNDS[cue]);

  useEffect(() => {
    setAudioModeAsync({ interruptionMode: 'mixWithOthers', playsInSilentMode: false }).catch(
      () => undefined,
    );
  }, []);

  const onSound = useCallback(() => {
    if (getPreferences().badgeSound) {
      player.play();
    }
  }, [player]);

  const onImpact = useCallback(() => {
    if (getPreferences().vibrate) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => undefined);
    }
  }, []);

  return useMemo(() => ({ onSound, onImpact }), [onSound, onImpact]);
}
