import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Linking,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
  type ViewToken,
} from 'react-native';

import {
  ACTIVITY_ICONS,
  ActivityBand,
  ActivityList,
  activityPaint,
  Button,
  Card,
  Chip,
  EmptyState,
  Field,
  Header,
  Icon,
  KondencBanner,
  MessageSheet,
  prefetchMessageMedia,
  Sheet,
  useActivityPaint,
} from '@/components';
import type { ActivityType } from '@/db';
import {
  activityLabel,
  beginWorkout,
  createFreeWorkout,
  DAY_REACH,
  dayOffset,
  dayTitle,
  defaultFreeTitle,
  isCardioOnly,
  longDate,
  markMessageSeen,
  shiftDate,
  useDayStrip,
  useDayWorkouts,
  useMessageMediaUrls,
  usePendingMessage,
  useRunningWorkout,
  useToday,
  VISIBLE_DAYS,
  workoutStateLabel,
  type DayWorkout,
  type StripDay,
} from '@/session';
import { useKondencInvite, useOfflineNotice } from '@/sync';
import {
  layout,
  space,
  text,
  themed,
  useColors,
  useReducedMotion,
  useStyles,
  type ThemeColors,
} from '@/theme';

/**
 * Écran « Aujourd'hui » (KL-28) — la porte d'entrée de l'app.
 *
 * Il répond à une seule question, et il doit y répondre barre en main, sans
 * réseau, en moins d'une seconde : **qu'est-ce que je fais maintenant ?**
 *
 * ## Ce qu'il montre, dans cet ordre
 *
 * 1. **La séance en cours**, s'il y en a une, quel que soit son jour. C'est la
 *    reprise après fermeture de l'app : rien n'est mémorisé côté navigation,
 *    l'état vit en base (`started_at` posé, `ended_at` nul), donc une app tuée
 *    puis relancée retrouve exactement la même chose.
 * 2. **Les séances du jour sélectionné**, lues en local.
 * 3. **Une séance libre**, toujours accessible, dans une barre qui ne défile pas.
 *
 * ## Une seule action primaire
 *
 * Règle 2 du design system : le rouge porte du sens, un écran n'a qu'un bouton
 * primaire. Ici c'est **la plus urgente** — reprendre s'il y a une séance
 * ouverte, sinon démarrer la première séance actionnable du jour. Tout le reste
 * est secondaire. Sans cette règle, trois séances programmées le même jour
 * donneraient trois rouges qui ne disent plus rien.
 *
 * ## Ce que l'écran ne peut pas afficher
 *
 * Le nombre d'exercices prévus. Il vit dans `prescribed_snapshot`, le plus gros
 * document de la base, et lister un jour ne doit pas le remonter — c'est
 * l'invariant de `db/schema.ts`. La carte montre donc ce que les colonnes de la
 * séance datée et le réalisé savent déjà dire.
 */
export default function TodayScreen() {
  const styles = useStyles(sheets);
  const today = useToday();
  const kondenc = useKondencInvite(today);
  const { offline } = useOfflineNotice();
  // La sélection est un **écart**, pas une date. C'est ce qui la garde juste
  // quand minuit passe pendant que l'app dort : `today` bouge (`useToday`), le
  // jour affiché suit, et la sélection ne peut jamais sortir de la bande. Une
  // date absolue aurait demandé de la recaler à la main, donc d'ajouter un état
  // qui décrit ce que celui-ci dit déjà.
  const [offset, setOffset] = useState(0);
  const selected = shiftDate(today, offset);
  const [freeSheetOpen, setFreeSheetOpen] = useState(false);
  const [freeTitle, setFreeTitle] = useState('');
  // La bande glisse sur plusieurs semaines : aujourd'hui peut sortir de l'écran
  // sans que la sélection change. `recenter` est un ordre, pas un état — chaque
  // incrément demande à la bande de ramener le jour choisi sous les yeux.
  const [todayVisible, setTodayVisible] = useState(true);
  const [recenter, setRecenter] = useState(0);

  const strip = useDayStrip(today);
  const workouts = useDayWorkouts(selected);
  const running = useRunningWorkout();
  // Un message programmé du jour, lu à la date **réelle** et pas à la date
  // affichée : feuilleter la semaine ne doit pas ouvrir un anniversaire en
  // avance. Toute fermeture vaut « vu » (`markMessageSeen`).
  const message = usePendingMessage(today);
  const mediaUrls = useMessageMediaUrls();

  useEffect(() => prefetchMessageMedia(mediaUrls), [mediaUrls]);

  // La séance en cours ne se montre en bandeau que si elle n'est pas déjà dans
  // la liste affichée : deux fois la même carte ferait douter qu'il s'agit de la
  // même séance.
  const runningElsewhere = running && running.date !== selected ? running : null;

  // L'unique action primaire. Le bandeau de reprise la prend s'il est là ; sinon
  // c'est la première séance du jour qu'on peut ouvrir.
  const primaryUuid = runningElsewhere
    ? null
    : (workouts.find((workout) => workout.running) ?? workouts.find((workout) => !workout.closed))
        ?.uuid;

  function open(uuid: string) {
    if (beginWorkout(uuid)) {
      router.push(`/session/${uuid}`);
    }
  }

  // Ouvrir **sans** passer par `beginWorkout` : c'est ce que fait « Voir la
  // séance », et c'est le seul chemin possible pour une séance close — la
  // clôture est terminale (§2.3 point 5), `beginWorkout` la refuse, et un bouton
  // dont l'appui n'ouvrait rien ressemblait à un écran figé. C'est la règle que
  // l'historique tient déjà (`(tabs)/history.tsx`), elle vaut ici pour la même
  // raison.
  function view(uuid: string) {
    router.push(`/session/${uuid}`);
  }

  function openFreeSheet() {
    // Le brouillon repart du défaut à chaque ouverture : la feuille est un
    // geste, pas un formulaire qu'on retrouve à moitié rempli trois jours plus
    // tard. Posé ici plutôt que dans un effet de la feuille — c'est l'ouverture
    // qui est l'événement, pas le rendu.
    setFreeTitle(defaultFreeTitle(today));
    setFreeSheetOpen(true);
  }

  function startFree() {
    setFreeSheetOpen(false);
    // Toujours à la date du jour (`createFreeWorkout`) : on ramène donc
    // l'affichage sur aujourd'hui, sinon la séance qu'on vient de créer
    // n'apparaîtrait nulle part.
    backToToday();
    router.push(`/session/${createFreeWorkout(freeTitle)}`);
  }

  function backToToday() {
    setOffset(0);
    setRecenter((count) => count + 1);
  }

  return (
    <View style={styles.screen}>
      {/* Plus d'action « Réglages » ici depuis KL-37 : c'est une entrée de la
          barre basse. Le même chemin à deux endroits ferait douter qu'il mène au
          même écran — et celui-ci est au pouce. */}
      <Header
        eyebrow={longDate(selected)}
        title={dayTitle(selected, today)}
        // Le chemin du retour n'apparaît que quand on s'est éloigné : par la
        // sélection, ou en poussant la bande. Toujours là, il serait un bouton
        // qui ne fait rien une fois sur deux.
        right={offset !== 0 || !todayVisible ? <BackToToday onPress={backToToday} /> : null}
      />

      <DayStrip
        cells={strip}
        selected={selected}
        recenter={recenter}
        onSelect={setOffset}
        onTodayVisible={setTodayVisible}
      />

      <ScrollView contentContainerStyle={styles.page}>
        {runningElsewhere ? (
          <ResumeBanner
            title={runningElsewhere.title}
            day={dayTitle(runningElsewhere.date, today)}
            offset={dayOffset(runningElsewhere.date, today)}
            onResume={() => open(runningElsewhere.uuid)}
          />
        ) : null}

        {/* Jamais pendant une séance, d'où qu'elle vienne, ni hors réseau : le
            récap se lit sur le site, un lien qui ne s'ouvre pas est du bruit. */}
        {kondenc && !running && !offline ? (
          <KondencBanner invite={kondenc} onPress={() => void Linking.openURL(kondenc.url)} />
        ) : null}

        {workouts.length > 0 ? (
          workouts.map((workout) =>
            // Une séance tout cardio n'a rien à démarrer ici : son réalisé
            // arrive de la montre. Elle se lit en ligne compacte, et s'ouvre.
            isCardioOnly(workout.activities) && !workout.running ? (
              <CompactWorkout
                key={workout.uuid}
                workout={workout}
                onView={() => view(workout.uuid)}
              />
            ) : (
              <WorkoutCard
                key={workout.uuid}
                workout={workout}
                primary={workout.uuid === primaryUuid}
                onView={() => view(workout.uuid)}
                onStart={() => open(workout.uuid)}
              />
            ),
          )
        ) : (
          // Pas d'`action` ici : « Séance libre » est déjà dans la barre du bas,
          // et la même action à deux endroits ferait douter qu'elle fait la même
          // chose.
          <EmptyState
            title={emptyTitle(selected, today)}
            hint="Une séance libre se démarre sans programme, à la date du jour."
          />
        )}
      </ScrollView>

      {/* La barre d'action ne défile pas : « toujours accessible » veut dire
          atteignable sans remonter une liste, y compris au milieu d'une journée
          chargée. Elle ne compte plus la zone sûre du bas depuis KL-37 : la barre
          d'onglets est en dessous et c'est elle qui la prend — l'ajouter ici
          creuserait deux fois le même dégagement. */}
      <View style={styles.actions}>
        <Button
          label={offset === 0 ? 'Séance libre' : "Séance libre aujourd'hui"}
          variant="secondary"
          block
          onPress={openFreeSheet}
        />
      </View>

      <FreeWorkoutSheet
        visible={freeSheetOpen}
        title={freeTitle}
        placeholder={defaultFreeTitle(today)}
        onChangeTitle={setFreeTitle}
        onClose={() => setFreeSheetOpen(false)}
        onStart={startFree}
      />

      {/* Jamais en même temps que la séance libre : une feuille à la fois. */}
      <MessageSheet
        visible={message !== null && !freeSheetOpen}
        body={message?.body ?? ''}
        mediaUrl={message?.mediaUrl ?? null}
        onClose={() => {
          if (message) {
            markMessageSeen(message.id);
          }
        }}
      />
    </View>
  );
}

type StripCell = StripDay;

/** Ce qui compte pour dire qu'un jour est « à l'écran » : plus de la moitié de sa case. */
const VIEWABILITY = { itemVisiblePercentThreshold: 50 };

/**
 * La bande des jours : cinq à l'écran, et le reste à portée de doigt.
 *
 * Ce n'est pas un `Chip` : un `Chip` est une marque de lecture et ne se tape pas
 * (règle posée en KL-23). Un jour se choisit au doigt, il lui faut donc son
 * plancher tactile et son état sélectionné.
 *
 * ## Elle glisse, jour par jour
 *
 * À l'ouverture, elle montre J-2 → J+2, comme elle l'a toujours fait. Un geste
 * vers la gauche découvre les jours qui viennent, vers la droite ceux d'avant,
 * jusqu'au bord de la fenêtre synchronisée (`dayWindow`). La bande s'**aimante**
 * sur une case : elle ne s'arrête jamais sur un jour coupé en deux, qu'on
 * hésiterait à taper.
 *
 * **Faire glisser ne choisit rien.** Le jour choisi reste celui qu'on a tapé, et
 * l'en-tête continue de le nommer. Une sélection qui suivrait le défilement
 * changerait la liste des séances sous les yeux à chaque geste, pour un simple
 * coup d'œil sur la semaine prochaine.
 *
 * **Elle ne bouge jamais sous le doigt.** Une case tapée est forcément visible :
 * la bande n'a aucune raison de se recentrer dessus. Elle ne défile d'elle-même
 * que si le jour choisi est hors de l'écran (le retour à aujourd'hui, dans
 * l'en-tête), et ce mouvement s'efface sous « Supprimer les animations ».
 */
function DayStrip({
  cells,
  selected,
  recenter,
  onSelect,
  onTodayVisible,
}: {
  cells: StripCell[];
  selected: string;
  /** Incrémenté pour demander de ramener le jour choisi à l'écran. */
  recenter: number;
  onSelect: (offset: number) => void;
  onTodayVisible: (visible: boolean) => void;
}) {
  // Remontée quand la bande gagne des jours **avant** : un premier pull, ou le
  // lendemain. Les index glissent alors tous d'autant, et une position de
  // défilement gardée telle quelle montrerait d'autres jours. Repartir de
  // J-2 → J+2 est le seul état dont on est sûr.
  return (
    <DayRail
      key={cells[0].date}
      cells={cells}
      selected={selected}
      recenter={recenter}
      onSelect={onSelect}
      onTodayVisible={onTodayVisible}
    />
  );
}

function DayRail({
  cells,
  selected,
  recenter,
  onSelect,
  onTodayVisible,
}: {
  cells: StripCell[];
  selected: string;
  recenter: number;
  onSelect: (offset: number) => void;
  onTodayVisible: (visible: boolean) => void;
}) {
  const styles = useStyles(sheets);
  const reducedMotion = useReducedMotion();
  const list = useRef<FlatList<StripCell>>(null);
  // La bande est pleine largeur, en portrait seulement : la fenêtre suffit, et
  // évite un premier rendu à largeur nulle le temps qu'un `onLayout` réponde.
  const cellWidth = useWindowDimensions().width / VISIBLE_DAYS;
  const lastStart = Math.max(0, cells.length - VISIBLE_DAYS);
  const todayIndex = cells.findIndex((cell) => cell.offset === 0);
  const initialIndex = clampIndex(todayIndex - DAY_REACH, lastStart);

  // Les jours à l'écran, en dates et non en index : c'est ce que l'effet
  // ci-dessous compare au jour choisi.
  const shown = useRef({
    first: cells[initialIndex].date,
    last: cells[Math.min(cells.length - 1, initialIndex + VISIBLE_DAYS - 1)].date,
  });

  const onViewableItemsChanged = useCallback(
    ({ viewableItems }: { viewableItems: ViewToken<StripCell>[] }) => {
      const dates = viewableItems.map((token) => token.item.date).sort();

      if (dates.length === 0) {
        return;
      }

      shown.current = { first: dates[0], last: dates[dates.length - 1] };
      onTodayVisible(viewableItems.some((token) => token.item.offset === 0));
    },
    [onTodayVisible],
  );

  useEffect(() => {
    const index = cells.findIndex((cell) => cell.date === selected);

    if (index < 0 || (selected >= shown.current.first && selected <= shown.current.last)) {
      return;
    }

    list.current?.scrollToIndex({
      index: clampIndex(index - DAY_REACH, lastStart),
      animated: !reducedMotion,
    });
    // `cells` reste hors des dépendances : un pull qui recompte les séances ne
    // doit pas faire bouger la bande, seul un changement de choix le peut.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, recenter]);

  return (
    <FlatList
      ref={list}
      horizontal
      data={cells}
      keyExtractor={(cell) => cell.date}
      style={styles.strip}
      showsHorizontalScrollIndicator={false}
      initialScrollIndex={initialIndex}
      getItemLayout={(_, index) => ({ length: cellWidth, offset: cellWidth * index, index })}
      snapToInterval={cellWidth}
      decelerationRate="fast"
      viewabilityConfig={VIEWABILITY}
      onViewableItemsChanged={onViewableItemsChanged}
      renderItem={({ item: cell }) => {
        const active = cell.date === selected;

        return (
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={`${cell.weekday} ${cell.dayOfMonth}`}
            accessibilityHint={dayHint(cell)}
            onPress={() => onSelect(cell.offset)}
            style={({ pressed }) => [
              styles.day,
              { width: cellWidth },
              active && styles.dayActive,
              pressed && !active && styles.dayPressed,
            ]}
          >
            <Text style={[styles.dayWeekday, active && styles.dayLabelActive]}>{cell.weekday}</Text>
            <Text style={[styles.dayNumber, active && styles.dayLabelActive]}>
              {cell.dayOfMonth}
            </Text>
            {/* Une bande, pas un compteur : à cette taille un chiffre se lit
                mal. Elle dit ce qu'il y a ce jour-là à la couleur de chaque
                séance (#19), un segment par séance, dans l'ordre de la liste. */}
            <DayMarks marks={cell.marks} active={active} />
          </Pressable>
        );
      }}
    />
  );
}

/**
 * La couleur d'un segment : la teinte qui **marque** de l'activité (`ink`), pas
 * son aplat — en Classique, l'aplat est le fond même de la case. L'encre passe à
 * l'encre inverse sur le jour choisi, qui est lui-même à l'encre : c'est le cas
 * d'une séance sans activité connue, et de toutes en Classique.
 */
function markColor(colors: ThemeColors, mark: ActivityType | null, active: boolean): string {
  const ink = mark === null ? colors.text : activityPaint(colors, mark).ink;

  return active && ink === colors.text ? colors.onInk : ink;
}

function clampIndex(index: number, last: number): number {
  return Math.min(last, Math.max(0, index));
}

/**
 * La bande d'un jour : un segment par séance, à la couleur de son activité
 * dominante. Une séance sans activité connue se marque à l'encre — ce qu'était
 * le point d'avant — et passe à l'encre inverse sur le jour choisi.
 *
 * Toujours la même hauteur, vide comprise : la grille ne saute pas d'un jour à
 * l'autre.
 */
function DayMarks({ marks, active }: { marks: (ActivityType | null)[]; active: boolean }) {
  const styles = useStyles(sheets);
  const colors = useColors();

  return (
    <View style={styles.dayMarks}>
      {marks.map((mark, index) => (
        <View
          key={index}
          style={[styles.dayMark, { backgroundColor: markColor(colors, mark, active) }]}
        />
      ))}
    </View>
  );
}

/** Ce que TalkBack dit d'un jour : combien de séances, et de quoi. */
function dayHint(cell: StripCell): string {
  if (cell.total === 0) {
    return 'Aucune séance';
  }

  const kinds = [
    ...new Set(cell.marks.flatMap((mark) => (mark === null ? [] : [activityLabel(mark)]))),
  ];
  const head = `${cell.total} séance${cell.total > 1 ? 's' : ''}`;

  return kinds.length > 0 ? `${head} : ${kinds.join(', ')}` : head;
}

/**
 * Le retour à aujourd'hui, en icône.
 *
 * Un libellé « Aujourd'hui » à côté du titre « Aujourd'hui » (la bande poussée
 * sans rien choisir) cassait le titre en deux, en plein mot. L'icône est celle
 * de l'onglet « Aujourd'hui », juste en dessous : même dessin, même sens, et la
 * barre d'onglets en donne la légende. TalkBack, lui, lit le libellé.
 *
 * **Il ne pousse rien en apparaissant.** Dessiné à la hauteur d'une ligne de
 * titre (30), il ne grandit pas l'en-tête, et la bande ne descend pas sous le
 * doigt qui vient de la pousser. Sa cible, elle, garde le plancher de 44 : le
 * `hitSlop` l'étend sans prendre de place.
 */
const TODAY_SIZE = 30;
const TODAY_SLOP = (layout.touchTarget - TODAY_SIZE) / 2;

function BackToToday({ onPress }: { onPress: () => void }) {
  const styles = useStyles(sheets);
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Revenir à aujourd’hui"
      onPress={onPress}
      hitSlop={TODAY_SLOP}
      style={({ pressed }) => [styles.backToToday, pressed && styles.backToTodayPressed]}
    >
      <Icon name="calendar-days" size={18} color={colors.text} />
    </Pressable>
  );
}

/** Le rappel d'une séance ouverte un autre jour. La reprise passe avant tout le reste. */
function ResumeBanner({
  title,
  day,
  offset,
  onResume,
}: {
  title: string | null;
  day: string;
  offset: number;
  onResume: () => void;
}) {
  const styles = useStyles(sheets);
  return (
    <Card title="Séance en cours" right={<Chip label={day} tone="planned" dot />}>
      <View style={styles.stack}>
        <Text style={styles.name}>{title ?? 'Séance libre'}</Text>
        <Text style={styles.caption}>
          {offset === 0
            ? 'Commencée aujourd’hui, jamais clôturée.'
            : 'Commencée un autre jour, jamais clôturée.'}
        </Text>
        <Button label="Reprendre" onPress={onResume} block />
      </View>
    </Card>
  );
}

/**
 * Une séance du jour.
 *
 * **Lire avant de commencer.** Une séance pas encore ouverte offre deux chemins :
 * « Voir la séance », qui déroule le programme sans rien écrire, et « Démarrer »,
 * qui pose `started_at`. Un seul gros bouton « Démarrer » obligeait à commencer
 * la séance pour savoir ce qu'elle contient — or on regarde ce qu'on a à faire
 * avant de poser son sac, parfois la veille, et démarrer n'est pas anodin : c'est
 * l'heure de début du réalisé, et le pull cesse alors de toucher la séance.
 *
 * Le rouge reste sur **« Démarrer »**, et seulement sur la séance élue (règle 2) :
 * c'est l'action, pas la lecture. Il est le plus petit des deux, ce qui ne pose
 * pas de problème ici — cet écran se tape debout mais posément, contrairement à
 * la barre de validation d'une séance en cours (KL-39).
 *
 * Une séance **en cours** ne se scinde pas : « Reprendre » ouvre le même écran
 * que « Voir la séance » l'aurait fait, deux cibles pour un seul chemin.
 */
function WorkoutCard({
  workout,
  primary,
  onView,
  onStart,
}: {
  workout: DayWorkout;
  primary: boolean;
  onView: () => void;
  onStart: () => void;
}) {
  const styles = useStyles(sheets);
  const state = workoutStateLabel(workout);
  const [dominant = null, second = null] = workout.activities;
  const paint = useActivityPaint(dominant);
  const on = { color: paint.on };
  const digest = workout.programDigest;

  return (
    <View style={styles.card}>
      {/* L'aplat entier ouvre la séance : c'est la plus grande cible de
          l'écran, et « voir ce qu'il y a à faire » est le geste le plus
          fréquent. Les deux boutons dessous restent, pour qui cherche un
          bouton — et pour « Démarrer », qui ne se fait pas par mégarde. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${workout.title ?? 'Séance libre'}, ${state.label}`}
        accessibilityHint="Voir la séance"
        onPress={onView}
        style={({ pressed }) => [
          styles.cardHero,
          { backgroundColor: paint.fill },
          pressed && styles.cardHeroPressed,
        ]}
      >
        <View style={styles.cardTop}>
          <Text style={[styles.cardEyebrow, on]} numberOfLines={1}>
            {workout.plan?.title ?? (workout.freeform ? 'Hors plan' : 'Séance programmée')}
          </Text>
          <View style={styles.cardBadges}>
            {/* Ce n'est pas une erreur, donc pas de rouge : la séance est en
                sécurité en base, elle attend juste du réseau. */}
            {workout.pendingSync ? <Pill label="À synchroniser" activity={dominant} /> : null}
            <Pill label={state.label} activity={dominant} />
          </View>
        </View>

        {/* Un nom saisi : Barlow, casse normale (règle 4). */}
        <Text style={[styles.cardName, on]}>{workout.title ?? 'Séance libre'}</Text>

        {workout.activities.length > 0 ? (
          <ActivityList activities={workout.activities} color={paint.on} labelOf={activityLabel} />
        ) : null}

        {workout.loggedSets > 0 ? (
          <Text style={[styles.cardMeta, on]}>
            {workout.loggedSets} série{workout.loggedSets > 1 ? 's' : ''} consignée
            {workout.loggedSets > 1 ? 's' : ''}
          </Text>
        ) : null}

        {/* Ce que le programme annonce, sans l'ouvrir (`program_digest`). Pas
            de durée : l'estimation vit sur le serveur, et une estimation
            refaite ici finirait par ne pas dire la même chose que le site. */}
        {digest !== null && digest.exercises > 0 ? (
          <View style={[styles.figures, { borderTopColor: paint.line }]}>
            <Figure value={digest.exercises} unit="exercice" color={paint.on} />
            {digest.workingSets > 0 ? (
              <Figure value={digest.workingSets} unit="série" color={paint.on} line={paint.line} />
            ) : null}
          </View>
        ) : null}
      </Pressable>

      <ActivityBand activity={second} />

      <View style={styles.cardActions}>
        {workout.closed ? (
          // Pas de reprise après clôture (§2.3 point 5). L'ouvrir reste utile —
          // on relit ce qu'on a fait — mais ce n'est plus une séance à dérouler.
          <Button label="Voir la séance" variant="secondary" block onPress={onView} />
        ) : workout.running ? (
          <Button
            label="Reprendre"
            variant={primary ? 'primary' : 'secondary'}
            block
            onPress={onStart}
          />
        ) : (
          <>
            {/* La lecture prend la largeur restante, l'action garde la sienne :
                « Démarrer » est court, et une cible de taille constante d'une
                carte à l'autre se vise mieux qu'une moitié d'écran variable. */}
            <Button
              label="Voir la séance"
              variant="secondary"
              style={[styles.grow, styles.tight]}
              accessibilityHint="Dérouler le programme sans la commencer"
              onPress={onView}
            />
            <Button
              label="Démarrer"
              variant={primary ? 'primary' : 'secondary'}
              style={styles.tight}
              accessibilityHint="Elle passe en cours : c’est le début du réalisé"
              onPress={onStart}
            />
          </>
        )}
      </View>
    </View>
  );
}

/**
 * Une séance tout cardio, en ligne compacte (#19).
 *
 * Elle n'a ni « Démarrer » ni séries : le téléphone ne saisit pas le cardio, son
 * réalisé s'importe de la montre. Elle reste **visible**, parce que la journée
 * se lit en entier — « salle ce matin, footing ce soir » — et elle s'ouvre pour
 * relire son programme. L'aplat est celui de son activité, l'icône sur une zone
 * plus foncée, comme la case du calendrier web.
 */
function CompactWorkout({ workout, onView }: { workout: DayWorkout; onView: () => void }) {
  const styles = useStyles(sheets);
  const state = workoutStateLabel(workout);
  const [dominant = null, second = null] = workout.activities;
  const paint = useActivityPaint(dominant);
  const on = { color: paint.on };

  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${workout.title ?? 'Séance'}, ${state.label}`}
        accessibilityHint="Voir la séance"
        onPress={onView}
        style={({ pressed }) => [
          styles.compact,
          { backgroundColor: paint.fill },
          pressed && styles.cardHeroPressed,
        ]}
      >
        <View style={[styles.compactIcon, { backgroundColor: paint.deep }]}>
          {dominant !== null ? (
            <Icon name={ACTIVITY_ICONS[dominant]} size={22} color={paint.on} />
          ) : null}
        </View>
        <View style={styles.compactBody}>
          <Text style={[styles.compactName, on]} numberOfLines={2}>
            {workout.title ?? 'Séance'}
          </Text>
          <Text style={[styles.cardMeta, on]} numberOfLines={1}>
            {workout.activities.map(activityLabel).join(', ')}
          </Text>
        </View>
        <View style={styles.compactPill}>
          <Pill label={state.label} activity={dominant} />
        </View>
      </Pressable>
      <ActivityBand activity={second} height={4} />
    </View>
  );
}

/** Un chiffre de la carte et ce qu'il compte. */
function Figure({
  value,
  unit,
  color,
  line,
}: {
  value: number;
  unit: string;
  color: string;
  /** Le filet qui le sépare du précédent ; absent pour le premier. */
  line?: string;
}) {
  const styles = useStyles(sheets);
  const label = `${unit}${value > 1 ? 's' : ''}`;

  return (
    <View
      accessible
      accessibilityLabel={`${value} ${label}`}
      style={[styles.figure, line !== undefined && [styles.figureNext, { borderLeftColor: line }]]}
    >
      <Text style={[styles.figureValue, { color }]}>{value}</Text>
      <Text style={[styles.cardMeta, { color }]}>{label}</Text>
    </View>
  );
}

/** Une marque posée sur l'aplat : contour au filet de l'aplat, mono capitales. */
function Pill({ label, activity }: { label: string; activity: ActivityType | null }) {
  const styles = useStyles(sheets);
  const paint = useActivityPaint(activity);

  return (
    <View style={[styles.pill, { borderColor: paint.line }]}>
      <Text style={[styles.pillLabel, { color: paint.on }]}>{label}</Text>
    </View>
  );
}

/**
 * La feuille de démarrage d'une séance libre.
 *
 * Un geste explicite, et un titre modifiable : sans elle, un appui malheureux
 * créerait une séance datée que rien ne permet encore de supprimer depuis le
 * téléphone. Le titre est pré-rempli et daté (`defaultFreeTitle`) — trois séances
 * libres du même mois nommées pareil seraient illisibles au calendrier web.
 */
function FreeWorkoutSheet({
  visible,
  title,
  placeholder,
  onChangeTitle,
  onClose,
  onStart,
}: {
  visible: boolean;
  title: string;
  placeholder: string;
  onChangeTitle: (title: string) => void;
  onClose: () => void;
  onStart: () => void;
}) {
  const styles = useStyles(sheets);
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Séance libre"
      footer={<Button label="Démarrer" onPress={onStart} block />}
    >
      <Text style={styles.body}>
        Une séance sans programme, datée d’aujourd’hui. Elle apparaîtra au calendrier en « hors plan
        » une fois synchronisée.
      </Text>
      <Field
        label="Titre"
        value={title}
        onChangeText={onChangeTitle}
        placeholder={placeholder}
        hint="Modifiable maintenant, pas après."
      />
    </Sheet>
  );
}

/** L'état vide dit *quel* jour est vide : « rien de prévu » sur un écran daté est ambigu. */
function emptyTitle(selected: string, today: string): string {
  switch (dayOffset(selected, today)) {
    case 0:
      return 'Rien de prévu aujourd’hui';
    case -1:
      return 'Rien n’était prévu hier';
    case 1:
      return 'Rien de prévu demain';
    default:
      return selected < today ? 'Rien n’était prévu ce jour-là' : 'Rien de prévu ce jour-là';
  }
}

const sheets = themed((c) => ({
  screen: { flex: 1, backgroundColor: c.bg },
  page: { padding: space[8], gap: space[7] },
  stack: { gap: space[6] },
  // La carte du jour (#19) : un aplat d'activité, puis sa barre d'actions au
  // filet, sans filet du haut — l'aplat fait déjà le bord.
  card: { backgroundColor: c.surfaceRaised },
  cardHero: {
    gap: space[7],
    paddingTop: space[7],
    paddingBottom: space[8],
    paddingHorizontal: space[8],
  },
  cardHeroPressed: { opacity: 0.85 },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[4],
  },
  cardEyebrow: { ...text.eyebrow, flexShrink: 1 },
  cardBadges: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  cardName: text.heroName,
  cardMeta: text.captionStrong,
  cardActions: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: space[4],
    padding: space[6],
    borderWidth: layout.hairline,
    borderTopWidth: 0,
    borderColor: c.border,
  },
  figures: { flexDirection: 'row', paddingTop: space[6], borderTopWidth: layout.hairline },
  figure: { flex: 1, gap: space[1] },
  figureNext: { paddingLeft: space[6], borderLeftWidth: layout.hairline },
  figureValue: text.heroFigure,
  pill: { paddingVertical: space[1], paddingHorizontal: space[3], borderWidth: layout.hairline },
  pillLabel: text.eyebrow,

  // La séance tout cardio, en ligne.
  compact: { flexDirection: 'row', alignItems: 'stretch', minHeight: 72 },
  compactIcon: { width: 52, alignItems: 'center', justifyContent: 'center' },
  compactBody: {
    flex: 1,
    justifyContent: 'center',
    gap: space[1],
    paddingVertical: space[5],
    paddingHorizontal: space[6],
  },
  compactName: text.name,
  compactPill: { justifyContent: 'center', paddingRight: space[6] },
  // `flexShrink: 1` en plus de `flexGrow` : sans lui, un libellé plus long que
  // la place disponible (grande police système) pousserait « Démarrer » hors de
  // la carte au lieu de se tronquer.
  grow: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
  // Les deux boutons de la carte partagent une ligne de 314 points : au
  // rembourrage d'un bouton moyen (20 de chaque côté), « Voir la séance » se
  // tronquait. La hauteur et la cible ne bougent pas, seul le blanc latéral.
  tight: { paddingHorizontal: space[5] },
  name: { ...text.name, color: c.text },
  caption: { ...text.caption, color: c.textSecondary },
  body: { ...text.body, color: c.textSecondary },

  // `flexGrow: 0` : une liste horizontale s'étire sinon sur toute la hauteur
  // libre et repousse les séances sous la ligne de flottaison. `flexShrink: 0`
  // pour l'inverse : une `ScrollView` se rétrécit par défaut, et la grande carte
  // du jour (#19) prenait sa hauteur à la bande, bandes d'activité comprises.
  strip: {
    flexGrow: 0,
    flexShrink: 0,
    backgroundColor: c.surfaceRaised,
    borderBottomWidth: layout.hairline,
    borderBottomColor: c.border,
  },
  day: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[1],
    minHeight: layout.touchTarget + space[5],
    paddingVertical: space[4],
    borderRightWidth: layout.hairline,
    borderRightColor: c.dividerSoft,
  },
  backToToday: {
    justifyContent: 'center',
    alignItems: 'center',
    width: TODAY_SIZE,
    height: TODAY_SIZE,
    borderWidth: layout.hairline,
    borderColor: c.border,
    backgroundColor: c.surface,
  },
  backToTodayPressed: { backgroundColor: c.fill },
  // Le jour choisi s'inverse à l'encre, comme le bouton secondaire pressé : la
  // sélection se lit d'un coup d'œil sans introduire de teinte (règle 2).
  dayActive: { backgroundColor: c.surfaceInk },
  dayPressed: { backgroundColor: c.fill },
  dayWeekday: { ...text.eyebrow, color: c.textSecondary },
  dayNumber: { ...text.numeric, color: c.text },
  dayLabelActive: { color: c.onInk },
  // La bande touche les bords de la case : collée à sa voisine, elle se lit
  // comme une frise de la semaine.
  dayMarks: { flexDirection: 'row', alignSelf: 'stretch', height: 6, marginTop: space[3] },
  dayMark: { flex: 1 },

  actions: {
    paddingTop: space[6],
    paddingBottom: space[6],
    paddingHorizontal: space[8],
    backgroundColor: c.surfaceRaised,
    borderTopWidth: layout.hairline,
    borderTopColor: c.border,
  },
}));
