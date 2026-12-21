import { useEffect, useMemo, useState } from 'react';
import {
  Animated,
  Easing,
  PixelRatio,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, Mask, Polygon, RadialGradient, Stop } from 'react-native-svg';

import type { BadgeUnlock as Unlock } from '@/db';
import { fontFamily, letterSpacing, useColors } from '@/theme';

import { BadgeArt } from './BadgeArt';
import { fitNameSize, NAME_SIZE } from './badgeName';
import { halfOfSeal, SEAM_LENGTH, SEAM_POINTS, splitSeam } from './badgeSvg';

const AnimatedPolygon = Animated.createAnimatedComponent(Polygon);

export interface BadgeUnlockProps {
  badge: Unlock;
  /** « Continuer » : la scène suivante, ou la fin. */
  onContinue: () => void;
  /** Le départ du son, pendant la chute : son propre impact tombe à `T.impact`. */
  onSound?: () => void;
  /** L'impact de la médaille, pour le retour haptique (vers 1,2 s). */
  onImpact?: () => void;
  /** « Réduire les animations » : tout s'affiche dans son état final. */
  reduced?: boolean;
}

/** Les temps de la scène, en millisecondes : ceux de la maquette et du web. */
const T = {
  // 0,8 s avant l'impact, qui est à 0,8 s dans le fichier (`tools/badge-sound.mjs`).
  // Le ruban suit l'impact d'un temps à 120 : le son compte sur cet écart.
  sound: 400,
  impact: 1200,
  seam: 1350,
  ribbon: 1700,
  letters: 1850,
  letterStep: 60,
  text: 2350,
  bar: 2600,
  strike: 2850,
  button: 3000,
};

const PIECES = 30;

/** Ce que l'écran et le ruban prennent de chaque côté du nom. */
const TEXT_MARGIN = 24;
const RIBBON_PADDING = 34;

/**
 * L'écran de déblocage d'un badge (#145), environ trois secondes : les rayons
 * tournent, la médaille tombe en tournant comme une pièce et s'écrase, flash,
 * secousse, ondes de choc et confettis, le ruban se déroule et le nom arrive
 * lettre par lettre, puis le niveau, la jauge du suivant et « Continuer ».
 * Un exploit s'abat comme un tampon (sur son disque de papier, l'encre se lit
 * mal sur la nuit), un titre descend comme une bannière et la valeur battue se
 * raye. La couture d'un écusson en fait le tour.
 *
 * `badge.before` passe devant la famille : la médaille du niveau d'avant se
 * retourne dans le nouveau métal, le cachet d'un secret se fend sur le badge.
 *
 * Tout passe par l'`Animated` du cœur et le pilote natif (`transform`,
 * `opacity`), comme le reste de l'app (`theme/motion.ts`) ; seule la jauge,
 * mise à l'échelle, garde sa largeur. La scène est remontée à chaque badge
 * (`key`), si bien qu'elle se rejoue sans rien remettre à zéro.
 */
export function BadgeUnlock({
  badge,
  onContinue,
  onSound,
  onImpact,
  reduced = false,
}: BadgeUnlockProps) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { width: screen } = useWindowDimensions();
  const letters = useMemo(() => Array.from(badge.name.toUpperCase()), [badge.name]);
  // La largeur réelle du nom, mesurée à sa pleine taille (cf. la sonde plus bas).
  const [measured, setMeasured] = useState<number | null>(null);
  const nameSize = fitNameSize({
    available: screen - 2 * (TEXT_MARGIN + RIBBON_PADDING),
    letters: letters.length,
    measured,
    pixel: 1 / PixelRatio.get(),
  });

  // Créées une fois : la scène est remontée par badge, jamais rejouée en place.
  const [v] = useState(() => ({
    rays: new Animated.Value(reduced ? 1 : 0),
    spin: new Animated.Value(0),
    coin: new Animated.Value(reduced ? 1 : 0),
    impact: new Animated.Value(reduced ? 1 : 0),
    shake: new Animated.Value(0),
    burst: new Animated.Value(reduced ? 1 : 0),
    ribbon: new Animated.Value(reduced ? 1 : 0),
    letters: letters.map(() => new Animated.Value(reduced ? 1 : 0)),
    text: new Animated.Value(reduced ? 1 : 0),
    bar: new Animated.Value(reduced ? 1 : 0),
    strike: new Animated.Value(reduced ? 1 : 0),
    // Le cachet a disparu une fois la scène jouée, donc aussi quand elle ne l'est pas.
    seal: new Animated.Value(reduced ? 1 : 0),
    crack: new Animated.Value(reduced ? 1 : 0),
    seam: new Animated.Value(reduced ? 1 : 0),
    button: new Animated.Value(reduced ? 1 : 0),
  }));

  const before = badge.before ?? null;
  const entrance: Entrance = before?.kind ?? badge.family;
  const seam = useMemo(
    () => (badge.family === 'event' && badge.svg && !reduced ? splitSeam(badge.svg) : null),
    [badge.family, badge.svg, reduced],
  );
  const halves = useMemo(
    () =>
      before?.kind === 'seal' && !reduced
        ? { left: halfOfSeal(before.svg, 'left'), right: halfOfSeal(before.svg, 'right') }
        : null,
    [before, reduced],
  );

  const pieces = useMemo(
    () =>
      Array.from({ length: PIECES }, (_, i) => ({
        size: [4, 6, 8, 10][i % 4],
        long: i % 3 === 0,
        color: [c.badgeGold, c.badgeGoldLight, c.badgeGoldDeep, c.badgeCream, c.badgeRibbon][i % 5],
        dx: (scatter(i, 1) - 0.5) * 420,
        dy: (scatter(i, 2) - 0.6) * 360,
        r: (scatter(i, 3) - 0.5) * 520,
      })),
    [c],
  );

  useEffect(() => {
    if (reduced) {
      return;
    }

    const native = { useNativeDriver: true };
    const at = (ms: number, animation: Animated.CompositeAnimation) =>
      Animated.sequence([Animated.delay(ms), animation]);
    const coin = COIN[entrance];

    const spin = Animated.loop(
      Animated.timing(v.spin, { toValue: 1, duration: 24000, easing: Easing.linear, ...native }),
    );

    const scene = Animated.parallel([
      at(300, Animated.timing(v.rays, { toValue: 1, duration: 600, ...native })),
      at(
        coin.delay,
        Animated.timing(v.coin, {
          toValue: 1,
          duration: coin.duration,
          easing: entrance === 'upgrade' ? Easing.linear : Easing.bezier(0.25, 0.75, 0.3, 1),
          ...native,
        }),
      ),
      at(
        150,
        Animated.timing(v.seal, {
          toValue: 1,
          duration: 1050,
          easing: Easing.bezier(0.25, 0.75, 0.3, 1),
          ...native,
        }),
      ),
      at(T.impact, Animated.timing(v.crack, { toValue: 1, duration: 800, ...native })),
      // Une propriété SVG ne passe pas par le pilote natif.
      at(T.seam, Animated.timing(v.seam, { toValue: 1, duration: 1000, useNativeDriver: false })),
      at(T.strike, Animated.timing(v.strike, { toValue: 1, duration: 350, ...native })),
      at(T.impact, Animated.timing(v.impact, { toValue: 1, duration: 900, ...native })),
      at(
        T.impact,
        Animated.timing(v.shake, { toValue: 1, duration: 320, easing: Easing.linear, ...native }),
      ),
      at(
        T.impact,
        Animated.timing(v.burst, {
          toValue: 1,
          duration: 1300,
          easing: Easing.bezier(0.15, 0.7, 0.4, 1),
          ...native,
        }),
      ),
      at(
        T.ribbon,
        Animated.timing(v.ribbon, {
          toValue: 1,
          duration: 450,
          easing: Easing.bezier(0.3, 1.3, 0.5, 1),
          ...native,
        }),
      ),
      ...v.letters.map((value, i) =>
        at(
          T.letters + i * T.letterStep,
          Animated.timing(value, {
            toValue: 1,
            duration: 350,
            easing: Easing.bezier(0.2, 1.4, 0.4, 1),
            ...native,
          }),
        ),
      ),
      at(T.text, Animated.timing(v.text, { toValue: 1, duration: 500, ...native })),
      at(
        T.bar,
        Animated.timing(v.bar, {
          toValue: 1,
          duration: 1000,
          easing: Easing.bezier(0.6, 0, 0.2, 1),
          ...native,
        }),
      ),
      at(
        T.button,
        Animated.timing(v.button, {
          toValue: 1,
          duration: 500,
          easing: Easing.bezier(0.2, 1.2, 0.4, 1),
          ...native,
        }),
      ),
    ]);

    const sound = setTimeout(() => onSound?.(), T.sound);
    const impact = setTimeout(() => onImpact?.(), T.impact);

    spin.start();
    scene.start();

    return () => {
      clearTimeout(sound);
      clearTimeout(impact);
      spin.stop();
      scene.stop();
    };
    // Une scène se joue une fois, au montage : elle est remontée par badge.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const coinStyle = coinMotion(entrance, v.coin);
  const shake = {
    transform: [
      {
        translateX: v.shake.interpolate({
          inputRange: [0, 0.2, 0.4, 0.6, 0.8, 1],
          outputRange: [0, -6, 5, -4, 3, 0],
        }),
      },
      {
        translateY: v.shake.interpolate({
          inputRange: [0, 0.2, 0.4, 0.6, 0.8, 1],
          outputRange: [0, 4, -5, 3, -2, 0],
        }),
      },
    ],
  };
  const fadeUp = (value: Animated.Value, distance: number) => ({
    opacity: value,
    transform: [
      { translateY: value.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) },
    ],
  });
  const progress = badge.next?.progress ?? null;
  const top =
    badge.family === 'title'
      ? 'Nouveau titre'
      : badge.secret
        ? 'Secret découvert'
        : 'Nouveau badge';
  const centre = { left: screen / 2, top: '36%' as const };

  return (
    <View style={[styles.root, { backgroundColor: c.badgeNight }]}>
      <Animated.View style={[StyleSheet.absoluteFill, shake]}>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.rays,
            centre,
            {
              opacity: v.rays,
              transform: [
                { translateX: -380 },
                { translateY: -380 },
                { scale: v.rays.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) },
                {
                  rotate: v.spin.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0deg', '360deg'],
                  }),
                },
              ],
            },
          ]}
        >
          <Rays gold={c.badgeGold} night={c.badgeNight} glow={c.badgeGoldLight} />
        </Animated.View>

        <View style={[styles.top, { top: insets.top + 22 }]}>
          <Text style={[styles.eyebrow, { color: c.badgeGold }]}>{top}</Text>
          {badge.league ? (
            <Text style={[styles.league, { color: c.badgeCream }]}>{badge.league}</Text>
          ) : null}
        </View>

        {[0, 1].map((ring) => (
          <Animated.View
            key={ring}
            pointerEvents="none"
            style={[
              styles.ring,
              centre,
              {
                borderColor: ring === 0 ? c.badgeGold : c.badgeCream,
                borderWidth: ring === 0 ? 4 : 2,
                opacity: v.impact.interpolate({ inputRange: [0, 0.01, 1], outputRange: [0, 1, 0] }),
                transform: [
                  { translateX: -100 },
                  { translateY: -100 },
                  {
                    scale: v.impact.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.5, ring === 0 ? 2.4 : 2.1],
                    }),
                  },
                ],
              },
            ]}
          />
        ))}

        <View pointerEvents="none" style={[styles.burst, centre]}>
          {pieces.map((piece, i) => (
            <Animated.View
              key={i}
              style={{
                position: 'absolute',
                width: piece.size,
                height: piece.long ? piece.size * 2.4 : piece.size,
                backgroundColor: piece.color,
                opacity: v.burst.interpolate({
                  inputRange: [0, 0.02, 0.55, 1],
                  outputRange: [0, 1, 1, 0],
                }),
                transform: [
                  {
                    translateX: v.burst.interpolate({
                      inputRange: [0, 0.55, 1],
                      outputRange: [0, piece.dx, piece.dx],
                    }),
                  },
                  {
                    translateY: v.burst.interpolate({
                      inputRange: [0, 0.55, 1],
                      outputRange: [0, piece.dy, piece.dy + 140],
                    }),
                  },
                  {
                    rotate: v.burst.interpolate({
                      inputRange: [0, 0.55, 1],
                      outputRange: ['0deg', `${piece.r}deg`, `${piece.r * 2}deg`],
                    }),
                  },
                ],
              }}
            />
          ))}
        </View>

        <View style={[styles.coinBox, { left: screen / 2 - 120 }]}>
          <Animated.View style={coinStyle}>
            {badge.family === 'feat' && (
              <View style={[styles.paper, { backgroundColor: c.badgeCream }]} />
            )}
            <BadgeArt svg={seam?.svg ?? badge.svg} width={240} />
            {seam !== null && <Seam color={seam.color} progress={v.seam} />}
          </Animated.View>
          {before?.kind === 'upgrade' && !reduced && (
            <Animated.View style={[StyleSheet.absoluteFill, previousMotion(v.coin)]}>
              <BadgeArt svg={before.svg} width={240} />
            </Animated.View>
          )}
          {halves !== null && (
            <Animated.View style={[StyleSheet.absoluteFill, coinMotion('tier', v.seal)]}>
              <Animated.View style={[StyleSheet.absoluteFill, crackMotion(v.crack, -1)]}>
                <BadgeArt svg={halves.left} width={240} />
              </Animated.View>
              <Animated.View style={[StyleSheet.absoluteFill, crackMotion(v.crack, 1)]}>
                <BadgeArt svg={halves.right} width={240} />
              </Animated.View>
            </Animated.View>
          )}
        </View>

        {/* La sonde : le nom à sa pleine taille, invisible et sans borne de
            largeur. Le nom tient toujours sur une ligne, quel que soit le badge,
            parce que sa taille vient de cette mesure et pas d'une estimation. */}
        <View
          style={styles.probe}
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <View
            testID="badge-name-probe"
            style={styles.letters}
            onLayout={(event) => setMeasured(event.nativeEvent.layout.width)}
          >
            {letters.map((letter, i) => (
              <Text
                key={i}
                allowFontScaling={false}
                style={[
                  styles.letter,
                  { fontSize: NAME_SIZE, letterSpacing: letterSpacing(0.04, NAME_SIZE) },
                ]}
              >
                {letter === ' ' ? '\u00a0' : letter}
              </Text>
            ))}
          </View>
        </View>

        <View style={styles.textBox}>
          <Animated.View
            style={[
              styles.ribbon,
              { backgroundColor: c.badgeRibbon, transform: [{ scaleX: v.ribbon }] },
            ]}
          >
            <View
              style={[
                styles.fold,
                styles.foldLeft,
                { borderTopColor: c.badgeRibbonFold, borderBottomColor: c.badgeRibbonFold },
              ]}
            />
            <View
              style={[
                styles.fold,
                styles.foldRight,
                { borderTopColor: c.badgeRibbonFold, borderBottomColor: c.badgeRibbonFold },
              ]}
            />
            <View
              style={styles.letters}
              accessible
              accessibilityRole="header"
              accessibilityLabel={badge.name}
            >
              {letters.map((letter, i) => (
                <Animated.Text
                  key={i}
                  allowFontScaling={false}
                  style={[
                    styles.letter,
                    {
                      color: c.badgeCream,
                      fontSize: nameSize,
                      letterSpacing: letterSpacing(0.04, nameSize),
                    },
                    {
                      opacity: v.letters[i],
                      transform: [
                        {
                          translateY: v.letters[i].interpolate({
                            inputRange: [0, 1],
                            outputRange: [nameSize * 0.6, 0],
                          }),
                        },
                        {
                          scale: v.letters[i].interpolate({
                            inputRange: [0, 1],
                            outputRange: [1.4, 1],
                          }),
                        },
                      ],
                    },
                  ]}
                >
                  {letter === ' ' ? '\u00a0' : letter}
                </Animated.Text>
              ))}
            </View>
          </Animated.View>

          <Animated.View style={[styles.details, fadeUp(v.text, 12)]}>
            {badge.levelLabel ? (
              <Text style={[styles.level, { color: c.badgeGold }]}>
                {badge.family === 'tier'
                  ? `Niveau ${badge.levelLabel.toLowerCase()}`
                  : badge.levelLabel}
              </Text>
            ) : null}
            {badge.beaten ? (
              <View
                style={styles.beaten}
                accessible
                accessibilityLabel={`Ancien record : ${badge.beaten}`}
              >
                <Text style={[styles.beatenLabel, { color: c.badgeCream }]}>{badge.beaten}</Text>
                <Animated.View
                  style={[
                    styles.strike,
                    { backgroundColor: c.badgeRibbon, transform: [{ scaleX: v.strike }] },
                  ]}
                />
              </View>
            ) : null}
            <Text style={[styles.description, { color: c.badgeCream }]}>{badge.description}</Text>
            {badge.next ? (
              <View style={styles.gauge}>
                <Text style={[styles.gaugeLabel, { color: c.badgeCream }]}>{badge.next.label}</Text>
                <View style={[styles.track, { backgroundColor: c.badgeMuted }]}>
                  <Animated.View
                    style={[
                      styles.bar,
                      {
                        backgroundColor: c.badgeGold,
                        width: `${Math.round((progress ?? 0) * 100)}%`,
                        transform: [{ scaleX: v.bar }],
                      },
                    ]}
                  />
                </View>
              </View>
            ) : null}
          </Animated.View>
        </View>

        <Animated.View
          style={[styles.actions, { bottom: insets.bottom + 30 }, fadeUp(v.button, 80)]}
        >
          <Pressable
            onPress={onContinue}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.continue,
              { backgroundColor: pressed ? c.badgeRibbonFold : c.badgeRibbon },
            ]}
          >
            <Text style={[styles.continueLabel, { color: c.badgeCream }]}>Continuer</Text>
          </Pressable>
        </Animated.View>

        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: c.badgeFlash,
              opacity: v.impact.interpolate({
                inputRange: [0, 0.05, 0.5, 1],
                outputRange: [0, 0.85, 0, 0],
              }),
            },
          ]}
        />
      </Animated.View>
    </View>
  );
}

/**
 * Un nombre dans [0, 1[ qui ne dépend que de la pièce et de l'axe : les
 * confettis partent dans tous les sens, mais toujours les mêmes, et le rendu
 * reste pur.
 */
function scatter(piece: number, axis: number): number {
  const x = Math.sin(piece * 127.1 + axis * 311.7) * 43758.5453;

  return x - Math.floor(x);
}

type Entrance = Unlock['family'] | 'upgrade' | 'seal';

/** Quand le dessin part, et combien de temps il met : il touche à `T.impact`. */
const COIN: Record<Entrance, { delay: number; duration: number }> = {
  tier: { delay: 450, duration: 1050 },
  event: { delay: 450, duration: 1050 },
  feat: { delay: 750, duration: 700 },
  title: { delay: 550, duration: 900 },
  upgrade: { delay: 0, duration: 1400 },
  seal: { delay: T.impact, duration: 350 },
};

/** Le trajet commun aux deux faces : monter, se retourner, s'écraser à 1,2 s (0,86). */
function flip(value: Animated.Value) {
  return {
    lift: value.interpolate({
      inputRange: [0, 0.18, 0.45, 0.86, 0.93, 1],
      outputRange: [0, 0, -30, 14, -6, 0],
    }),
    scaleX: value.interpolate({
      inputRange: [0, 0.18, 0.45, 0.86, 0.93, 1],
      outputRange: [0.9, 1, 1.1, 1.06, 0.98, 1],
    }),
    scaleY: value.interpolate({
      inputRange: [0, 0.18, 0.45, 0.86, 0.93, 1],
      outputRange: [0.9, 1, 1.1, 0.94, 1.02, 1],
    }),
  };
}

/**
 * La médaille d'avant, jusqu'à la tranche. React Native n'a pas de faces dans
 * un même espace 3D : deux vues tournent, et l'une remplace l'autre quand la
 * médaille est de profil, donc invisible.
 */
function previousMotion(value: Animated.Value) {
  const { lift, scaleX, scaleY } = flip(value);

  return {
    opacity: value.interpolate({
      inputRange: [0, 0.18, 0.655, 0.656],
      outputRange: [0, 1, 1, 0],
      extrapolate: 'clamp' as const,
    }),
    transform: [
      { perspective: 900 },
      { translateY: lift },
      {
        rotateY: value.interpolate({
          inputRange: [0, 0.45, 0.655, 1],
          outputRange: ['0deg', '0deg', '90deg', '90deg'],
        }),
      },
      { scaleX },
      { scaleY },
    ],
  };
}

/** Une moitié du cachet part sur le côté en tournant. */
function crackMotion(value: Animated.Value, side: -1 | 1) {
  return {
    opacity: value.interpolate({ inputRange: [0, 0.4, 1], outputRange: [1, 1, 0] }),
    transform: [
      { translateX: value.interpolate({ inputRange: [0, 1], outputRange: [0, 150 * side] }) },
      { translateY: value.interpolate({ inputRange: [0, 1], outputRange: [0, 90] }) },
      {
        rotate: value.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${50 * side}deg`] }),
      },
    ],
  };
}

/**
 * La couture d'un écusson, cousue point par point. Elle est déjà en pointillés :
 * c'est un masque plein, dessiné par-dessus, qui la découvre.
 */
function Seam({ color, progress }: { color: string; progress: Animated.Value }) {
  return (
    <Svg width={240} height={300} viewBox="0 0 200 250" style={StyleSheet.absoluteFill}>
      <Defs>
        <Mask id="seam" maskUnits="userSpaceOnUse" x={0} y={0} width={200} height={250}>
          <AnimatedPolygon
            points={SEAM_POINTS}
            fill="none"
            stroke="white"
            strokeWidth={6}
            strokeDasharray={[SEAM_LENGTH, SEAM_LENGTH]}
            strokeDashoffset={progress.interpolate({
              inputRange: [0, 1],
              outputRange: [SEAM_LENGTH, 0],
            })}
          />
        </Mask>
      </Defs>
      <Polygon
        points={SEAM_POINTS}
        fill="none"
        stroke={color}
        strokeWidth={2.5}
        strokeDasharray={[5, 4]}
        mask="url(#seam)"
      />
    </Svg>
  );
}

/**
 * Comment le dessin arrive : une pièce qui tombe, un tampon qui s'abat, une
 * bannière qui descend, une médaille qui se retourne, un badge sous un cachet.
 */
function coinMotion(entrance: Entrance, value: Animated.Value) {
  if (entrance === 'upgrade') {
    const { lift, scaleX, scaleY } = flip(value);

    return {
      opacity: value.interpolate({
        inputRange: [0.655, 0.656],
        outputRange: [0, 1],
        extrapolate: 'clamp' as const,
      }),
      transform: [
        { perspective: 900 },
        { translateY: lift },
        {
          rotateY: value.interpolate({
            inputRange: [0, 0.655, 0.86, 1],
            outputRange: ['-90deg', '-90deg', '0deg', '0deg'],
          }),
        },
        { scaleX },
        { scaleY },
      ],
    };
  }

  if (entrance === 'seal') {
    return {
      opacity: value.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }),
      transform: [{ scale: value.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }],
    };
  }

  if (entrance === 'feat') {
    return {
      opacity: value.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }),
      transform: [
        { scale: value.interpolate({ inputRange: [0, 0.6, 1], outputRange: [2.6, 0.94, 1] }) },
        {
          rotate: value.interpolate({
            inputRange: [0, 0.6, 1],
            outputRange: ['-14deg', '-4deg', '0deg'],
          }),
        },
      ],
    };
  }

  if (entrance === 'title') {
    return {
      opacity: value.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 1] }),
      transform: [
        { translateY: value.interpolate({ inputRange: [0, 0.7, 1], outputRange: [-420, 10, 0] }) },
      ],
    };
  }

  return {
    opacity: value.interpolate({ inputRange: [0, 0.12, 1], outputRange: [0, 1, 1] }),
    transform: [
      { perspective: 900 },
      {
        translateY: value.interpolate({
          inputRange: [0, 0.72, 0.84, 1],
          outputRange: [-560, 14, -8, 0],
        }),
      },
      {
        rotateY: value.interpolate({
          inputRange: [0, 0.72, 1],
          outputRange: ['1440deg', '0deg', '0deg'],
        }),
      },
      {
        scaleX: value.interpolate({
          inputRange: [0, 0.72, 0.84, 1],
          outputRange: [0.55, 1.06, 0.98, 1],
        }),
      },
      {
        scaleY: value.interpolate({
          inputRange: [0, 0.72, 0.84, 1],
          outputRange: [0.55, 0.94, 1.02, 1],
        }),
      },
    ],
  };
}

/** Les rayons dorés et leur lueur, fondus dans la nuit vers le bord. */
function Rays({ gold, night, glow }: { gold: string; night: string; glow: string }) {
  const rays = Array.from({ length: 24 }, (_, i) => {
    const a = (i * 15 * Math.PI) / 180;
    const b = ((i * 15 + 5) * Math.PI) / 180;
    return `380,380 ${380 + 380 * Math.cos(a)},${380 + 380 * Math.sin(a)} ${380 + 380 * Math.cos(b)},${380 + 380 * Math.sin(b)}`;
  });

  return (
    <Svg width={760} height={760}>
      <Defs>
        <RadialGradient id="fade" cx="50%" cy="50%" r="50%">
          <Stop offset="0.35" stopColor={night} stopOpacity={0} />
          <Stop offset="1" stopColor={night} stopOpacity={1} />
        </RadialGradient>
        <RadialGradient id="glow" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={glow} stopOpacity={0.5} />
          <Stop offset="1" stopColor={glow} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      {rays.map((points, i) => (
        <Polygon key={i} points={points} fill={gold} fillOpacity={0.2} />
      ))}
      <Circle cx={380} cy={380} r={380} fill="url(#fade)" />
      <Circle cx={380} cy={380} r={150} fill="url(#glow)" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  rays: { position: 'absolute', width: 760, height: 760 },
  top: { position: 'absolute', left: 24, right: 24, alignItems: 'center' },
  eyebrow: {
    fontFamily: fontFamily('mono', '600'),
    fontSize: 13,
    letterSpacing: letterSpacing(0.3, 13),
    textTransform: 'uppercase',
  },
  league: {
    marginTop: 6,
    fontFamily: fontFamily('mono', '600'),
    fontSize: 10,
    letterSpacing: letterSpacing(0.12, 10),
    textTransform: 'uppercase',
    opacity: 0.7,
  },
  ring: { position: 'absolute', width: 200, height: 200, borderRadius: 100 },
  burst: { position: 'absolute', width: 0, height: 0 },
  coinBox: { position: 'absolute', top: '36%', width: 240, marginTop: -170 },
  paper: {
    position: 'absolute',
    left: '3%',
    right: '3%',
    top: '12.4%',
    aspectRatio: 1,
    borderRadius: 999,
  },
  probe: { position: 'absolute', left: 0, top: 0, width: 10000, flexDirection: 'row', opacity: 0 },
  textBox: {
    position: 'absolute',
    left: TEXT_MARGIN,
    right: TEXT_MARGIN,
    top: '58%',
    alignItems: 'center',
  },
  // `minHeight` : les replis ont une hauteur fixe, un nom long (donc petit) ne
  // doit pas laisser le ruban plus bas qu'eux.
  ribbon: {
    paddingHorizontal: RIBBON_PADDING,
    paddingVertical: 8,
    minHeight: 64,
    maxWidth: '100%',
    justifyContent: 'center',
  },
  fold: {
    position: 'absolute',
    top: 10,
    width: 0,
    height: 0,
    borderTopWidth: 22,
    borderBottomWidth: 22,
  },
  foldLeft: { left: -18, borderLeftWidth: 18, borderLeftColor: 'transparent' },
  foldRight: { right: -18, borderRightWidth: 18, borderRightColor: 'transparent' },
  letters: { flexDirection: 'row', flexWrap: 'nowrap', justifyContent: 'center' },
  letter: { fontFamily: fontFamily('display', '800'), lineHeight: undefined, flexShrink: 0 },
  details: { alignItems: 'center', marginTop: 22, width: '100%' },
  level: {
    fontFamily: fontFamily('mono', '600'),
    fontSize: 11,
    letterSpacing: letterSpacing(0.12, 11),
    textTransform: 'uppercase',
    textAlign: 'center',
  },
  description: {
    marginTop: 8,
    fontFamily: fontFamily('body', '400'),
    fontSize: 17,
    textAlign: 'center',
  },
  beaten: { marginTop: 6, justifyContent: 'center' },
  beatenLabel: { fontFamily: fontFamily('mono', '600'), fontSize: 11, opacity: 0.6 },
  strike: {
    position: 'absolute',
    left: -4,
    right: -4,
    height: 2,
    transformOrigin: 'left',
  },
  gauge: { marginTop: 26, width: 280, maxWidth: '100%' },
  gaugeLabel: {
    alignSelf: 'flex-end',
    fontFamily: fontFamily('mono', '600'),
    fontSize: 9,
    letterSpacing: letterSpacing(0.12, 9),
    textTransform: 'uppercase',
    opacity: 0.6,
  },
  track: { marginTop: 6, height: 8 },
  bar: { height: 8, transformOrigin: 'left' },
  actions: { position: 'absolute', left: 24, right: 24 },
  continue: { height: 54, alignItems: 'center', justifyContent: 'center' },
  continueLabel: {
    fontFamily: fontFamily('display', '800'),
    fontSize: 20,
    textTransform: 'uppercase',
  },
});
