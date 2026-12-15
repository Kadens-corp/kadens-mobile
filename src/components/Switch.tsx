/**
 * Switch — un réglage qui s'allume ou s'éteint, sur toute sa ligne.
 *
 * Il remplace, dans les réglages, les boutons « Vibration : activée » : un
 * bouton pleine largeur qui écrit son état dans son libellé se lit mal (il faut
 * lire la fin de la phrase pour savoir où on en est) et prend trois fois la
 * hauteur d'une ligne. Ici l'état se voit à la forme, le libellé dit seulement
 * ce qu'on règle.
 *
 * ## Toute la ligne est la cible
 *
 * Le curseur dessiné fait 26 points de haut, sous le plancher tactile. Ce n'est
 * pas lui qu'on vise : la ligne entière, libellé compris, est un seul
 * `Pressable` d'au moins `layout.touchTarget`. C'est aussi ce que TalkBack
 * annonce, en un seul arrêt (« Vibration, interrupteur, activé »), au lieu d'un
 * libellé muet suivi d'un contrôle sans nom.
 *
 * ## Allumé à l'encre, jamais en rouge
 *
 * Comme la pilule retenue (`FilterChip`), l'état allumé s'inverse à l'encre. Un
 * réglage actif n'est ni une action primaire, ni une intensité, ni un échec : il
 * n'a pas droit au rouge. Éteint, le cadre et le curseur sont à `textSoft`, qui
 * tient le 3:1 d'un contrôle sur le bloc (`contrast.test.ts`) ; un filet pâle se
 * confondrait avec le séparateur de ligne.
 */

import { Pressable, Text, View } from 'react-native';

import { layout, space, text, themed, useStyles } from '@/theme';

export type SwitchProps = {
  /** Ce qu'on règle, sans l'état : « Vibration en fin de repos ». */
  label: string;
  value: boolean;
  onValueChange: (next: boolean) => void;
  accessibilityHint?: string;
  testID?: string;
};

export function Switch({ label, value, onValueChange, accessibilityHint, testID }: SwitchProps) {
  const styles = useStyles(sheets);
  return (
    <Pressable
      testID={testID}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ checked: value }}
      onPress={() => onValueChange(!value)}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.track, value && styles.trackOn]}>
        <View style={[styles.knob, value && styles.knobOn]} />
      </View>
    </Pressable>
  );
}

const sheets = themed((c) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[5],
    minHeight: layout.touchTarget,
  },
  rowPressed: { opacity: 0.6 },
  label: { ...text.body, color: c.text, flexShrink: 1 },
  track: {
    width: 46,
    height: 26,
    padding: 2,
    borderWidth: layout.hairline,
    borderColor: c.textSoft,
    backgroundColor: c.surfaceRaised,
    alignItems: 'flex-start',
  },
  trackOn: { borderColor: c.text, backgroundColor: c.text, alignItems: 'flex-end' },
  knob: { width: 20, height: 20, backgroundColor: c.textSoft },
  knobOn: { backgroundColor: c.surfaceRaised },
}));
