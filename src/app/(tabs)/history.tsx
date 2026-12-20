import { router } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';

import {
  ACTIVITY_ICONS,
  Card,
  EmptyState,
  hasMuscleLoad,
  Header,
  Icon,
  MuscleMap,
  useActivityPaint,
} from '@/components';
import {
  abbrDate,
  activityLabel,
  dayStamp,
  feelingLabel,
  longDate,
  targetAreaLabel,
  useBadgeShelf,
  usePastWorkouts,
  usePreferences,
  useToday,
  useWeekGlance,
  workoutStateLabel,
  type DayWorkout,
  type WeekGlance,
} from '@/session';
import type { ActivityType } from '@/db';
import { space, text, themed, useColors, usePalette, useStyles } from '@/theme';

/**
 * Écran « Historique » (KL-37) — la deuxième entrée de la barre basse.
 *
 * Il répond à la question que la bande de jours ne peut pas porter : **qu'est-ce
 * que j'ai fait ces dernières semaines ?** L'écran « Aujourd'hui » s'arrête à
 * J-2, parce qu'au-delà ce n'est plus « aujourd'hui » ; au-delà commence ici.
 *
 * ## Sa portée est celle de la base locale, et il le dit
 *
 * La fenêtre du serveur (J-30 → J+14) fait autorité et remplace en entier ce
 * qu'elle couvre : l'app n'a tout simplement pas de trente-et-unième jour à
 * montrer. Plutôt qu'un écran qui s'arrête sans prévenir, le sur-titre annonce
 * la portée et le pied renvoie au web, où l'historique est complet.
 *
 * ## Ce qu'il n'est pas
 *
 * Un tableau de bord. Aucune courbe, aucun cumul de tonnage : ces lectures-là
 * sont des pages web (KL-49, KL-50), elles supposent le serveur et une vue
 * d'ensemble qu'un téléphone en salle n'a pas à porter. Ici, une séance = une
 * ligne, et on l'ouvre pour relire ce qu'on y a fait.
 *
 * **Une exception, en tête (#131) : les sept derniers jours.** Le nombre de
 * séances de muscu faites et les muscles travaillés, série par muscle, comme à
 * la clôture d'une séance. C'est la seule question d'ensemble qu'on se pose
 * entre deux séances (« qu'est-ce que je n'ai pas travaillé cette semaine ? »),
 * elle tient dans la base locale (`week.ts`), et c'est le pendant de la carte
 * de l'accueil web.
 *
 * ## Une séance close s'ouvre, elle ne se reprend pas
 *
 * §2.3 point 5 : la clôture est terminale. Le bouton dit donc « Voir la séance »
 * et la navigation passe par un `push` direct, **sans `beginWorkout`** — celui
 * de l'écran « Aujourd'hui » n'est là que pour poser `started_at` sur une séance
 * qu'on commence, et il refuserait de toute façon celle-ci.
 */
export default function HistoryScreen() {
  const styles = useStyles(sheets);
  const workouts = usePastWorkouts();
  const today = useToday();
  const week = useWeekGlance(today);

  return (
    <View style={styles.screen}>
      <Header eyebrow="30 derniers jours" title="Historique" right={<BadgesLink />} />

      <ScrollView contentContainerStyle={styles.page}>
        {workouts.length > 0 ? (
          <>
            <WeekCard glance={week} />
            <View style={styles.rows}>
              {workouts.map((workout) => (
                <PastRow key={workout.uuid} workout={workout} />
              ))}
            </View>
            {/* Le rappel vient après la liste, pas avant : il explique une
                absence qu'on ne constate qu'en arrivant au bout. */}
            <Text style={styles.reach}>
              Cet appareil garde les trente derniers jours. L’historique complet reste sur le site.
            </Text>
          </>
        ) : (
          <EmptyState
            title="Rien derrière toi"
            hint="Une séance apparaît ici une fois clôturée, ou une fois marquée faite depuis le site."
          />
        )}
      </ScrollView>
    </View>
  );
}

/**
 * L'entrée de la vitrine des badges (#145) : ce qu'on a gagné en s'entraînant
 * se range à côté de ce qu'on a fait. Rien tant que le jeu n'est pas lancé.
 */
function BadgesLink() {
  const styles = useStyles(sheets);
  const shelf = useBadgeShelf();

  if (shelf === null || !shelf.enabled) {
    return null;
  }

  const won = shelf.earned?.length ?? 0;

  return (
    <Pressable
      onPress={() => router.push('/badges')}
      accessibilityRole="button"
      accessibilityLabel={`Badges, ${won} gagné${won > 1 ? 's' : ''}`}
      hitSlop={12}
      style={({ pressed }) => [styles.badgesLink, pressed && styles.rowPressed]}
    >
      <Text style={styles.badgesLinkLabel}>Badges · {won}</Text>
    </Pressable>
  );
}

/**
 * Les sept derniers jours (`week.ts`) : combien de séances de muscu, et les
 * muscles travaillés avec leurs séries — la carte de clôture, sur la semaine.
 *
 * Toujours rendue au-dessus d'un historique non vide, même à zéro : une semaine
 * sans séance est une réponse, pas une absence. Des séances faites sans une
 * série consignée (cochées sur le web) comptent et ne peignent rien, et la carte
 * le dit au lieu de montrer un corps gris sans explication.
 */
function WeekCard({ glance }: { glance: WeekGlance }) {
  const styles = useStyles(sheets);
  const { silhouette } = usePreferences();
  const gym = useActivityPaint('gym');
  const { sessions, load } = glance;

  return (
    <Card
      title="7 derniers jours"
      // Le titre de section (19) et la plage de dates en toutes lettres ne
      // tenaient pas ensemble sur un téléphone : le titre se cassait mot par
      // mot. Il descend au pas d'un libellé d'action, qui garde la famille, et
      // les mois s'abrègent (« 29 oct. – 4 nov. »).
      titleStyle={styles.weekTitle}
      right={
        <Text style={styles.weekRange}>
          {abbrDate(glance.from)} – {abbrDate(glance.to)}
        </Text>
      }
    >
      <View style={styles.stack}>
        <View
          accessible
          accessibilityLabel={`${sessions} séance${sessions > 1 ? 's' : ''} de muscu faite${sessions > 1 ? 's' : ''}`}
          style={styles.count}
        >
          {/* Le compte sur l'aplat de la salle (#19) : c'est de la muscu qu'il
              parle, et c'est la couleur qui le dit avant le mot. */}
          <View style={[styles.countBox, { backgroundColor: gym.fill }]}>
            <Text style={[styles.countValue, { color: gym.on }]}>{sessions}</Text>
          </View>
          <Text style={styles.countLabel}>
            séance{sessions > 1 ? 's' : ''} de muscu faite{sessions > 1 ? 's' : ''}
          </Text>
        </View>

        {hasMuscleLoad(load) ? (
          <MuscleMap load={load} silhouette={silhouette} labelOf={targetAreaLabel} height={200} />
        ) : (
          <Text style={styles.caption}>
            {sessions > 0
              ? 'Aucune série consignée sur la période : les muscles se lisent sur le réalisé.'
              : 'Rien de fait ces sept derniers jours.'}
          </Text>
        )}
      </View>
    </Card>
  );
}

/**
 * Une séance passée, en ligne (#19) : le jour en colonne, puis la séance en
 * aplat de son activité — l'icône de la dominante, le nom, le ressenti, l'état.
 *
 * Aucun bouton : la ligne entière ouvre la séance. Relire n'est jamais urgent,
 * et une colonne de « Voir la séance » répétés ne disait rien de plus que la
 * ligne elle-même.
 *
 * **L'état se dit sans la couleur.** Faite : une coche dans une pastille carrée
 * (`doneBadge`), calée comme « Manquée » : une coche nue au bord de l'aplat
 * flottait hors de la ligne. En Kadens, la coche prend l'accent (la couleur de
 * la salle, `activityGym`) plutôt que le vert du « fait », qui jurait sur
 * l'encre de nuit ; le contraste est celui de `onActivity` sur `activityGym`,
 * déjà tenu (`doneBadge` vaut `onActivity` en Kadens). En Classique, la
 * pastille reste pleine de vert sous l'encre inverse. Manquée : la pastille
 * écrite en rouge (l'échec, règle 2) sur un aplat assombri — la hachure du
 * calendrier web, que React Native ne dessine pas. Ni l'un ni l'autre : rien,
 * la séance a été rouverte ici et s'annonce dans son libellé.
 */
function PastRow({ workout }: { workout: DayWorkout }) {
  const styles = useStyles(sheets);
  const colors = useColors();
  const doneInk = usePalette() === 'classic' ? colors.onDoneBadge : colors.activityGym;
  const state = workoutStateLabel(workout);
  const [dominant = null, second = null] = workout.activities;
  const paint = useActivityPaint(dominant);
  const missed = workout.status === 'missed' && !workout.running;
  const stamp = dayStamp(workout.date);
  const detail = pastDetail(workout);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${longDate(workout.date)}, ${workout.title ?? 'Séance libre'}, ${state.label}. ${detail}`}
      accessibilityHint="Voir la séance"
      onPress={() => router.push(`/session/${workout.uuid}`)}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <View style={styles.stamp}>
        <Text style={styles.stampWeekday}>{stamp.weekday}</Text>
        <Text style={styles.stampDay}>{stamp.day}</Text>
      </View>

      <View
        style={[
          styles.rowBody,
          { backgroundColor: missed ? paint.deep : paint.fill },
          second !== null && styles.rowBanded,
        ]}
      >
        <View style={styles.rowIcon}>
          <Icon
            name={dominant === null ? 'circle-dot' : ACTIVITY_ICONS[dominant]}
            size={20}
            color={paint.on}
          />
        </View>
        <View style={styles.rowText}>
          {/* Un nom saisi : Barlow, casse normale (règle 4). */}
          <Text style={[styles.rowName, { color: paint.on }]} numberOfLines={2}>
            {workout.title ?? 'Séance libre'}
          </Text>
          <Text style={[styles.rowDetail, { color: paint.on }]} numberOfLines={1}>
            {detail}
          </Text>
        </View>
        {missed ? (
          <View style={styles.missed}>
            <Text style={styles.missedLabel}>{state.label}</Text>
          </View>
        ) : state.done ? (
          <View style={styles.done}>
            <Icon name="check" size={16} color={doneInk} />
          </View>
        ) : (
          <View style={styles.rowState} />
        )}
        {/* La deuxième activité, en bande au pied de l'aplat. */}
        {second !== null ? <SecondBand activity={second} /> : null}
      </View>
    </Pressable>
  );
}

/** La bande de la deuxième activité, posée au pied de la ligne sans la grandir. */
function SecondBand({ activity }: { activity: ActivityType }) {
  const styles = useStyles(sheets);
  const paint = useActivityPaint(activity);

  // En Classique, toutes les activités ont le même aplat : la bande ne dirait
  // rien, comme `ActivityBand`.
  if (usePalette() === 'classic') {
    return null;
  }

  return <View style={[styles.band, { backgroundColor: paint.fill }]} />;
}

/**
 * Ce qu'on cherche en parcourant l'historique : comment ça s'est passé, pas
 * seulement si ça a eu lieu. Le ressenti d'abord, sinon les séries consignées ;
 * la difficulté ensuite. Rien de tout ça — une sortie cardio n'a pas de séries
 * (§0.2) — et la ligne dit de quoi la séance était faite.
 */
function pastDetail(workout: DayWorkout): string {
  const parts: string[] = [];
  const feeling = feelingLabel(workout.feeling);

  if (feeling !== null) {
    parts.push(feeling);
  } else if (workout.loggedSets > 0) {
    parts.push(`${workout.loggedSets} série${workout.loggedSets > 1 ? 's' : ''}`);
  }

  if (workout.sessionRpe !== null) {
    parts.push(`difficulté ${workout.sessionRpe}/10`);
  }

  if (parts.length === 0) {
    parts.push(
      workout.activities.length > 0
        ? workout.activities.map(activityLabel).join(', ')
        : 'Aucune série consignée',
    );
  }

  // Pas une erreur, donc pas de rouge : la séance attend juste du réseau.
  if (workout.pendingSync) {
    parts.push('à synchroniser');
  }

  const sentence = parts.join(', ');

  return sentence.charAt(0).toUpperCase() + sentence.slice(1);
}

const sheets = themed((c) => ({
  screen: { flex: 1, backgroundColor: c.bg },
  // Pas de dégagement pour la barre basse : `TabSlot` rend l'écran **au-dessus**
  // d'elle, elle ne le recouvre pas. C'est la différence avec le web, où la
  // barre est `fixed` et où `.kd-page` doit lui réserver sa hauteur.
  page: { padding: space[8], gap: space[8] },
  stack: { gap: space[6] },
  caption: { ...text.caption, color: c.textSecondary },
  rows: { gap: space[4] },

  // Une ligne d'historique (#19) : la colonne du jour sur la carte, la séance
  // en aplat. Les couleurs de l'aplat sont posées à l'appel.
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
    minHeight: 68,
    backgroundColor: c.surfaceRaised,
  },
  rowPressed: { opacity: 0.85 },
  badgesLink: { minHeight: 44, justifyContent: 'center' as const, paddingHorizontal: space[2] },
  badgesLinkLabel: { ...text.action, color: c.text },
  stamp: { width: 58, alignItems: 'center', justifyContent: 'center', gap: space[1] },
  stampWeekday: { ...text.eyebrow, color: c.textSecondary },
  stampDay: { ...text.sectionTitle, color: c.text },
  rowBody: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  // La bande prend sa place en rembourrage : le texte ne passe pas dessous.
  rowBanded: { paddingBottom: 4 },
  rowIcon: { width: 42, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  rowText: {
    flex: 1,
    gap: space[1],
    paddingTop: space[4],
    paddingBottom: space[5],
    paddingRight: space[3],
  },
  rowName: text.name,
  rowDetail: text.captionStrong,
  rowState: { minWidth: space[8], alignItems: 'flex-start' },
  band: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 4 },
  // « Manquée » s'écrit au rouge qui écrit, sur le papier : posé sur l'aplat, il
  // aurait dépendu de la couleur de l'activité pour se lire.
  missed: {
    marginRight: space[5],
    paddingVertical: space[1],
    paddingHorizontal: space[3],
    backgroundColor: c.surfaceRaised,
  },
  done: {
    width: 28,
    height: 28,
    marginRight: space[5],
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.doneBadge,
  },
  missedLabel: { ...text.eyebrow, color: c.statusMissedText },
  weekTitle: { ...text.action, flexShrink: 0 },
  weekRange: { ...text.caption, color: c.textSecondary, flexShrink: 1, textAlign: 'right' },
  count: { flexDirection: 'row', alignItems: 'center', gap: space[5] },
  countBox: { minWidth: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  countValue: { ...text.kpi, fontSize: 30, lineHeight: 30 },
  countLabel: { ...text.body, color: c.textSecondary, flexShrink: 1 },
  reach: { ...text.caption, color: c.textSecondary, textAlign: 'center' },
}));
