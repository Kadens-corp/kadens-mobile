/**
 * L'activité, en couleur et en icône (#19) — pendant natif du macro web
 * `components/_activity.html.twig` et des classes porteuses `kd-act--*`.
 *
 * ## Une activité se lit deux fois
 *
 * Par son **icône**, toujours présente, et par sa **couleur** (palette « Vif »,
 * `docs/design-system.md` §2). La règle commune à tous les écrans : la couleur
 * de l'activité **dominante en aplat**, la **deuxième en bande** de 3 à 6
 * points, l'icône toujours là. Une séance sans activité connue garde le neutre,
 * l'aplat encre — c'est le même token « surface de contraste maximal » qui, de
 * nuit, devient clair.
 *
 * ## Le seul endroit qui lit les tokens d'activité
 *
 * Comme `kd-act--*` sur le web : aucun écran ne lit `activityGym` ou
 * `activityRunTint` en direct, il demande la **peinture** d'une activité
 * (`useActivityPaint`) et n'emploie qu'elle. C'est ce qui garde la table
 * activité → token écrite une fois, ici.
 *
 * Ce qui s'écrit sur l'aplat passe par `on` (`onActivity`) : blanc de jour, encre
 * de nuit, où les aplats remontent en luminosité ; l'encre du texte en
 * Classique, où l'aplat est le fond des blocs. Ce qui **marque** sur le papier
 * (rail, barre) prend `ink`, jamais `fill`. Les couleurs personnalisées
 * du lecteur arrivent par le bootstrap et ne peignent que les thèmes « Kadens »
 * (`theme/palette.ts`, qui les remonte de nuit et garde le plancher AA) ; ce
 * module n'en sait rien, il lit des tokens.
 */

import { useMemo } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import type { ActivityType } from '@/db';
import { space, text, useColors, usePalette, type ColorSet, type ThemeColors } from '@/theme';
import { Icon, type IconName } from './Icon';

/** Le dessin de chaque activité, celui du macro web `activity.icon()`. */
export const ACTIVITY_ICONS: Record<ActivityType, IconName> = {
  gym: 'dumbbell',
  running: 'footprints',
  swimming: 'waves',
  cycling: 'bike',
  mobility: 'person-standing',
  other: 'circle-dot',
};

/** Ce qu'un composant pose pour une activité. */
export type ActivityPaint = {
  /** L'aplat : la carte du jour, la tête de séance, la pastille d'un exercice. */
  fill: string;
  /** Le voile : le fond de l'exercice courant, la piste d'une jauge. */
  tint: string;
  /**
   * La teinte **qui écrit ou marque** sur papier : un sur-titre, un rail, une
   * barre. C'est l'aplat en Kadens, l'encre en Classique, où l'aplat est blanc.
   */
  ink: string;
  /** L'encre posée **sur l'aplat**. */
  on: string;
  /** Un filet ou un contour sur l'aplat. */
  line: string;
  /** L'aplat foncé : ce qui se détache dessus (une zone d'icône, une séance manquée). */
  deep: string;
};

/** La table activité → tokens, écrite une fois. Les clés courtes (`run`) sont celles du serveur. */
function tokensOf(
  c: ColorSet,
  activity: ActivityType,
): Pick<ActivityPaint, 'fill' | 'tint' | 'ink'> {
  switch (activity) {
    case 'gym':
      return { fill: c.activityGym, tint: c.activityGymTint, ink: c.activityGymText };
    case 'running':
      return { fill: c.activityRun, tint: c.activityRunTint, ink: c.activityRunText };
    case 'swimming':
      return { fill: c.activitySwim, tint: c.activitySwimTint, ink: c.activitySwimText };
    case 'cycling':
      return { fill: c.activityBike, tint: c.activityBikeTint, ink: c.activityBikeText };
    case 'mobility':
      return {
        fill: c.activityMobility,
        tint: c.activityMobilityTint,
        ink: c.activityMobilityText,
      };
    default:
      return { fill: c.activityOther, tint: c.activityOtherTint, ink: c.activityOtherText };
  }
}

/**
 * La peinture d'une activité, ou du neutre (`null`).
 *
 * Pure, pour les tables construites hors rendu ; les composants passent par
 * `useActivityPaint`.
 */
export function activityPaint(c: ThemeColors, activity: ActivityType | null): ActivityPaint {
  if (activity === null) {
    return {
      fill: c.paintNeutral,
      tint: c.fill,
      ink: c.text,
      on: c.onPaintNeutral,
      line: c.paintLine,
      deep: c.paintNeutralDeep,
    };
  }

  const tokens = tokensOf(c, activity);

  return {
    ...tokens,
    on: c.onActivity,
    line: c.paintLine,
    // Le `color-mix(… var(--act) 82%, var(--color-shade))` du web, calculé ici :
    // React Native ne mélange pas les couleurs. En Classique, l'aplat est le
    // neutre, et son aplat foncé le sien.
    deep: tokens.fill === c.paintNeutral ? c.paintNeutralDeep : mix(tokens.fill, c.shade, 0.82),
  };
}

/** La peinture d'une activité, dans le thème courant. Mémoïsée par thème et par activité. */
export function useActivityPaint(activity: ActivityType | null): ActivityPaint {
  const colors = useColors();

  return useMemo(() => activityPaint(colors, activity), [colors, activity]);
}

/**
 * La bande de la deuxième activité, sous un aplat. Rien sans deuxième activité :
 * une bande de la même couleur que l'aplat ne dirait rien.
 */
export function ActivityBand({
  activity,
  height = 6,
  style,
}: {
  activity: ActivityType | null;
  height?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const paint = useActivityPaint(activity);
  // En Classique, toutes les activités sont à l'encre : la bande prolongerait
  // l'aplat sans rien dire. La deuxième activité se lit à son icône et à son nom.
  const classic = usePalette() === 'classic';

  if (activity === null || classic) {
    return null;
  }

  return <View style={[{ height, backgroundColor: paint.fill }, style]} />;
}

/**
 * La pastille d'une activité : un carré plein, son icône dessus. C'est ce qui
 * marque un exercice dans le déroulé, et ce qui reste quand la couleur ne se lit
 * pas.
 */
export function ActivityMark({
  activity,
  size = 32,
}: {
  activity: ActivityType | null;
  size?: number;
}) {
  const paint = useActivityPaint(activity);

  return (
    <View
      // Décorative : le nom de l'exercice ou de l'activité est écrit à côté.
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[layouts.mark, { width: size, height: size, backgroundColor: paint.fill }]}
    >
      <Icon
        name={activity === null ? 'circle-dot' : ACTIVITY_ICONS[activity]}
        size={Math.round(size * 0.56)}
        color={paint.on}
      />
    </View>
  );
}

/**
 * Les activités d'une séance, icône et nom, posées sur un aplat. C'est ce qui
 * fait lire l'activité **sans** la couleur. Le libellé vient de l'appelant
 * (`activityLabel`, `@/session`), comme `labelOf` de la carte musculaire.
 */
export function ActivityList({
  activities,
  color,
  labelOf,
}: {
  activities: readonly ActivityType[];
  color: string;
  labelOf: (activity: ActivityType) => string;
}) {
  return (
    <View style={layouts.list}>
      {activities.map((activity) => (
        <View key={activity} style={layouts.item}>
          <Icon name={ACTIVITY_ICONS[activity]} size={17} color={color} />
          <Text style={[layouts.label, { color }]}>{labelOf(activity)}</Text>
        </View>
      ))}
    </View>
  );
}

/**
 * Le badge d'une activité : plein, à sa couleur, icône et nom dessus — le
 * `.kd-badge--act` du web. C'est la marque d'un exercice dans la bibliothèque.
 */
export function ActivityBadge({ activity, label }: { activity: ActivityType; label: string }) {
  const paint = useActivityPaint(activity);

  return (
    <View style={[layouts.badge, { backgroundColor: paint.fill }]}>
      <Icon name={ACTIVITY_ICONS[activity]} size={13} color={paint.on} />
      <Text style={[layouts.badgeLabel, { color: paint.on }]}>{label}</Text>
    </View>
  );
}

/** Mélange deux couleurs `#rrggbb` : `ratio` de la première. */
export function mix(first: string, second: string, ratio: number): string {
  const a = channels(first);
  const b = channels(second);

  if (a === null || b === null) {
    return first;
  }

  return `#${a
    .map((value, index) =>
      Math.round(value * ratio + b[index] * (1 - ratio))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

function channels(hex: string): [number, number, number] | null {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);

  return match === null
    ? null
    : [parseInt(match[1], 16), parseInt(match[2], 16), parseInt(match[3], 16)];
}

/** Sans couleur, donc hors thème : la même feuille pour les deux papiers. */
const layouts = StyleSheet.create({
  list: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space[7], rowGap: space[2] },
  item: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  label: text.captionStrong,
  mark: { alignItems: 'center', justifyContent: 'center' },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    paddingVertical: space[1],
    paddingHorizontal: space[3],
  },
  badgeLabel: text.eyebrow,
});
