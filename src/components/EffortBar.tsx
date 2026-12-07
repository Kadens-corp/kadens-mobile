/**
 * EffortBar — le RPE d'un exercice, de 1 à 10, sur une barre.
 *
 * La version compacte d'`EffortSelector`, faite pour être **empilée** : une par
 * exercice, sous la difficulté de la séance. Même échelle, mêmes rouges, sans
 * l'escalier ni le grand chiffre.
 *
 * ## On tape, et on peut glisser
 *
 * Un appui pose la note : cinq exercices, cinq appuis. Glisser l'ajuste sans
 * relever le doigt, parce qu'un cran fait une trentaine de points de large et
 * qu'on tombe parfois à côté. Pas un curseur de réglage : un curseur est toujours
 * quelque part, et « pas noté » doit pouvoir se voir.
 *
 * Le glissement ne s'arme qu'à l'**horizontale** et renonce dès que le doigt part
 * à la verticale : la page défile sous ces barres, et défiler ne doit pas noter.
 *
 * ## Cette note s'efface
 *
 * Retaper le cran retenu l'enlève, contrairement aux deux échelles de la séance :
 * c'est le RPE d'une série, que le téléphone a toujours su vider (`rating.ts`).
 * Glisser, lui, n'efface jamais.
 */

import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

import { layout, space, text, themed, useStyles } from '@/theme';

import { EFFORT_LIT, EFFORT_MAX, EFFORT_STEPS, effortAt } from './effortScale';

export type EffortBarProps = {
  /** Le nom de l'exercice noté. */
  label: string;
  value: number | null;
  /** `null` quand on retape le cran retenu. */
  onChange: (value: number | null) => void;
  /** Le palier d'un cran (« Difficile »), lu par TalkBack. */
  describe: (value: number) => string | null;
  testID?: string;
};

/** Ce que le doigt parcourt avant qu'on tranche entre glisser et défiler. */
const SLOP = 10;

export function EffortBar({ label, value, onChange, describe, testID }: EffortBarProps) {
  const styles = useStyles(sheets);
  const lit = useStyles(EFFORT_LIT);
  const [width, setWidth] = useState(0);

  function slideTo(x: number) {
    const step = effortAt(x, width);

    if (step !== null && step !== value) {
      onChange(step);
    }
  }

  const slide = Gesture.Pan()
    .activeOffsetX([-SLOP, SLOP])
    .failOffsetY([-SLOP, SLOP])
    // La note vit dans l'état de l'écran : rien à faire sur le fil d'interface.
    .runOnJS(true)
    .onStart((event) => slideTo(event.x))
    .onUpdate((event) => slideTo(event.x));

  if (testID) {
    slide.withTestId(`${testID}-slide`);
  }

  return (
    <View testID={testID} style={styles.wrap}>
      <View style={styles.head}>
        {/* Un nom saisi : Barlow, casse normale (règle 4). */}
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.value}>{value === null ? '—' : `${value}/${EFFORT_MAX}`}</Text>
      </View>

      <GestureDetector gesture={slide}>
        <View
          testID={testID ? `${testID}-bar` : undefined}
          accessibilityRole="radiogroup"
          accessibilityLabel={label}
          onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
          style={styles.bar}
        >
          {EFFORT_STEPS.map((step) => {
            const active = step === value;
            const on = value !== null && step <= value;
            const tier = describe(step);

            return (
              <Pressable
                key={step}
                testID={testID ? `${testID}-${step}` : undefined}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                accessibilityLabel={`${label}, ${step} sur ${EFFORT_MAX}${tier ? `, ${tier}` : ''}`}
                accessibilityHint={active ? 'Effacer la note' : undefined}
                onPress={() => onChange(active ? null : step)}
                style={styles.column}
              >
                <View
                  style={[
                    styles.step,
                    on ? lit[step - 1] : styles.stepOff,
                    active && styles.stepActive,
                  ]}
                />
                <Text style={[styles.number, active && styles.numberActive]}>{step}</Text>
              </Pressable>
            );
          })}
        </View>
      </GestureDetector>
    </View>
  );
}

const sheets = themed((c) => ({
  wrap: { gap: space[2] },
  head: { flexDirection: 'row', alignItems: 'baseline', gap: space[4] },
  label: { ...text.bodyStrong, color: c.text, flex: 1 },
  value: { ...text.numeric, color: c.text },
  // Pas de `gap` : l'espace entre deux crans appartient à l'un des deux, sinon
  // un appui tombé entre eux ne noterait rien.
  bar: { flexDirection: 'row' },
  column: {
    flex: 1,
    minHeight: layout.touchTarget,
    justifyContent: 'center',
    gap: space[2],
    paddingHorizontal: 1,
  },
  step: { height: 20, borderWidth: 1 },
  stepOff: { backgroundColor: c.track, borderColor: c.track },
  stepActive: { borderColor: c.text },
  number: { ...text.eyebrow, color: c.textSecondary, textAlign: 'center' },
  numberActive: { color: c.text },
}));
