/**
 * La tête d'écran **en aplat d'activité** (#19) — pendant natif de
 * `.kd-wk__hero--act` : l'aplat encre de la séance devient celui de son
 * activité dominante, la deuxième passe en bande de 6 points dessous.
 *
 * C'est l'en-tête de la séance et de sa clôture. Il remplace `Header` sur ces
 * deux écrans et en reprend les deux devoirs : il **porte la zone sûre du haut**
 * (il peint sous la barre de statut), et son retour garde la cible de 44 points.
 *
 * Tout ce qui s'écrit dessus passe par la peinture de l'activité (`on`, `line`)
 * : un écran qui compose son contenu lit `useActivityPaint` avec la même
 * activité. Sans activité connue, l'aplat est l'encre, et la règle reste la
 * même.
 */

import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { ActivityType } from '@/db';
import { contrast, layout, space, text, themed, useColors, useStyles } from '@/theme';
import { ActivityBand, useActivityPaint } from './activity';
import { Icon } from './Icon';

export type HeroProps = {
  /** Les activités de la séance, la dominante d'abord. Vide : neutre. */
  activities: readonly ActivityType[];
  onBack?: () => void;
  /** La pastille d'état, à droite du retour (`HeroBadge`). */
  badge?: ReactNode;
  /**
   * La tête **défile** avec la page. Elle ne prend alors pas la zone sûre du
   * haut : c'est `HeroStatusShade`, fixe au-dessus de la page, qui la peint.
   */
  scrolls?: boolean;
  children?: ReactNode;
};

export function Hero({ activities, onBack, badge, scrolls = false, children }: HeroProps) {
  const styles = useStyles(sheets);
  const insets = useSafeAreaInsets();
  const paint = useActivityPaint(activities[0] ?? null);

  return (
    <View
      style={[
        styles.hero,
        { paddingTop: (scrolls ? 0 : insets.top) + space[6], backgroundColor: paint.fill },
      ]}
    >
      {scrolls ? null : <HeroStatusBar ink={paint.on} />}
      <View style={styles.top}>
        {onBack ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Retour"
            onPress={onBack}
            style={({ pressed }) => [styles.back, pressed && styles.backPressed]}
          >
            <Icon name="arrow-left" size={17} color={paint.on} />
            <Text style={[styles.backLabel, { color: paint.on }]}>Retour</Text>
          </Pressable>
        ) : (
          <View />
        )}
        {badge ? <View style={styles.badges}>{badge}</View> : null}
      </View>

      {children}

      <ActivityBand activity={activities[1] ?? null} style={styles.band} />
    </View>
  );
}

/**
 * La zone sûre du haut, peinte à l'aplat, **fixe** au-dessus d'une page dont la
 * tête défile (`Hero scrolls`). Sans elle, la page passerait sous la barre
 * d'état, dont les icônes sont réglées pour l'aplat, pas pour le papier.
 */
export function HeroStatusShade({ activity }: { activity: ActivityType | null }) {
  const insets = useSafeAreaInsets();
  const paint = useActivityPaint(activity);

  return (
    <View style={{ height: insets.top, backgroundColor: paint.fill }}>
      <HeroStatusBar ink={paint.on} />
    </View>
  );
}

/**
 * Les icônes de la barre d'état, sur l'aplat. En Kadens il est foncé de jour et
 * clair de nuit — l'inverse du papier ; en Classique, c'est le fond des blocs,
 * dans le sens du papier. Elles suivent donc l'**encre de l'aplat**, ni le thème
 * ni la palette : claires si elle est claire. La pile de `StatusBar` rend le
 * style de l'app au démontage de l'écran.
 */
function HeroStatusBar({ ink }: { ink: string }) {
  return (
    <StatusBar style={contrast(ink, '#000000') > contrast(ink, '#ffffff') ? 'light' : 'dark'} />
  );
}

/**
 * Une pastille posée sur l'aplat : l'état de la séance (« Prévue », « En cours »),
 * la synchronisation en attente. Contour au filet de l'aplat, mono capitales.
 *
 * `done` la remplit : c'est la séance faite. En Kadens, la coche se lit au vert
 * du « fait » sur l'encre de l'aplat, comme sur le web ; en Classique, où
 * l'aplat est blanc, la pastille se remplit de vert (`doneBadge`).
 */
export function HeroBadge({
  label,
  activity,
  done = false,
}: {
  label: string;
  activity: ActivityType | null;
  done?: boolean;
}) {
  const styles = useStyles(sheets);
  const colors = useColors();
  const paint = useActivityPaint(activity);

  return (
    <View
      style={[
        styles.badge,
        done
          ? { backgroundColor: colors.doneBadge, borderColor: colors.doneBadge }
          : { borderColor: paint.line },
      ]}
    >
      {done ? <Icon name="check" size={14} color={colors.onDoneBadge} /> : null}
      <Text style={[styles.badgeLabel, done ? styles.badgeDone : { color: paint.on }]}>
        {label}
      </Text>
    </View>
  );
}

/**
 * Les chiffres de l'aplat : deux à quatre repères, séparés au filet. Le chiffre
 * d'abord, c'est ce qu'on vient lire ; sa légende dessous.
 */
export function HeroFigures({
  activity,
  items,
}: {
  activity: ActivityType | null;
  items: { value: string; label: string }[];
}) {
  const styles = useStyles(sheets);
  const paint = useActivityPaint(activity);

  return (
    <View style={[styles.figures, { borderTopColor: paint.line }]}>
      {items.map((item, index) => (
        <View
          key={item.label}
          accessible
          accessibilityLabel={`${item.value} ${item.label}`}
          style={[styles.figure, index > 0 && [styles.figureNext, { borderLeftColor: paint.line }]]}
        >
          <Text style={[styles.figureValue, { color: paint.on }]} numberOfLines={1}>
            {item.value}
          </Text>
          <Text style={[styles.figureLabel, { color: paint.on }]}>{item.label}</Text>
        </View>
      ))}
    </View>
  );
}

const sheets = themed((c) => ({
  hero: { paddingHorizontal: space[8] },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[4],
  },
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    minHeight: layout.touchTarget,
    paddingRight: space[4],
  },
  backPressed: { opacity: 0.7 },
  backLabel: text.action,
  badges: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  // La bande déborde du rembourrage : elle file d'un bord à l'autre de l'écran.
  band: { marginHorizontal: -space[8] },

  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    paddingVertical: space[1],
    paddingHorizontal: space[3],
    borderWidth: layout.hairline,
  },
  badgeLabel: text.eyebrow,
  badgeDone: { color: c.onDoneBadge },

  figures: {
    flexDirection: 'row',
    paddingTop: space[6],
    borderTopWidth: layout.hairline,
  },
  figure: { flex: 1, gap: space[1] },
  figureNext: { paddingLeft: space[6], borderLeftWidth: layout.hairline },
  figureValue: text.heroFigure,
  figureLabel: text.captionStrong,
}));
