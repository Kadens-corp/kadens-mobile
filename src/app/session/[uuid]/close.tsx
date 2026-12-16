import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  ACTIVITY_ICONS,
  Button,
  Chip,
  duration,
  hoursMinutes,
  EmptyState,
  Field,
  Figure,
  gainLabel,
  hasMuscleLoad,
  Header,
  Hero,
  HeroBadge,
  HeroStatusShade,
  Icon,
  isFeelingLevel,
  MuscleMap,
  setEffort,
  useActivityPaint,
  useKeyboardOverlap,
  type ActivityPaint,
  weight,
  weightParts,
} from '@/components';
import type { ActivityType, BodySilhouette } from '@/db';
import {
  buildBodyLoad,
  buildSessionSummary,
  closeWorkout,
  effortLabel,
  feelingLabel,
  isClosed,
  isRunning,
  longDate,
  rateableExercises,
  recordGain,
  sessionRecords,
  targetAreaLabel,
  useElapsedSeconds,
  useExerciseAreas,
  usePreferences,
  useSessionActivities,
  useSessionHistory,
  useSessionProgram,
  useWorkout,
  useWorkoutPendingSync,
  type BodyLoad,
  type DeviationAxis,
  type DeviationState,
  type ExerciseOutcome,
  type RateableExercise,
  type RecordGain,
  type SessionRecord,
  type SessionSummary,
} from '@/session';
import { layout, space, text, themed, useColors, useStyles } from '@/theme';

/**
 * Écran « Clôture de séance » (KL-33) — le dernier geste de la séance, et le
 * seul qui ne se défait pas.
 *
 * Il répond à deux questions dans cet ordre : **qu'est-ce que je viens de
 * faire**, et **est-ce que je le déclare terminé**. Le résumé passe donc avant le
 * bouton : clôturer sans avoir vu ce qu'on clôture n'a aucun intérêt, et c'est le
 * seul moment où le prévu et le fait se lisent ensemble sur le téléphone.
 *
 * ## Tout est calculé en local, comme partout ailleurs
 *
 * Le résumé sort de `buildSessionSummary` (`@/session`), qui croise le déroulé
 * déjà en base. Aucun appel réseau : l'écran s'ouvre dans un sous-sol, et un
 * résumé qui attendrait le serveur serait vide au moment précis où il sert. Le
 * verdict est aligné sur `LogComparator` — mêmes axes, mêmes six états, mêmes
 * libellés — pour qu'il ne dise pas autre chose que `/schedule/{id}` une heure
 * plus tard.
 *
 * ## L'abandon n'écrit rien, et c'est pour ça qu'il n'a pas de bouton
 *
 * « Abandon possible sans clôture » est une case du ticket, et la façon la plus
 * sûre de la tenir est de **ne rien faire** : on remonte, la séance reste
 * ouverte, son statut ne bouge pas, elle se reprend depuis « Aujourd'hui ». Un
 * bouton « Abandonner » laisserait croire qu'on jette le réalisé — alors qu'il
 * est déjà écrit, déjà en file, déjà en sécurité. Le retour s'appelle donc
 * « Reprendre la séance ».
 *
 * ## Ce que la clôture change à l'écran
 *
 * Rien ne se démonte : le même écran passe en « Séance terminée ». La note
 * devient un texte, le bouton devient « Terminer », et la marque « À
 * synchroniser » vit en lecture vive — elle apparaît si le réseau manquait et
 * disparaît **d'elle-même** dès que le push aboutit, sans que rien n'ait à
 * prévenir l'écran. C'est la démonstration visible de « rien n'est perdu », et
 * c'est aussi ce qui la rend vérifiable en mode avion.
 */
export default function SessionCloseScreen() {
  const styles = useStyles(sheets);
  const { uuid } = useLocalSearchParams<{ uuid: string }>();
  const workout = useWorkout(uuid);
  const program = useSessionProgram(uuid);
  const pendingSync = useWorkoutPendingSync(uuid);
  const insets = useSafeAreaInsets();
  // La note est en bas de page, la barre d'action en dessous : c'est exactement
  // ce que le clavier recouvre (KL-39). L'écran entier remonte de ce qu'il
  // mange, donc le champ et le bouton restent visibles pendant la frappe.
  const keyboard = useKeyboardOverlap();

  // La saisie prime dès qu'on a tapé, et pas avant : `null` veut dire « rien de
  // saisi », ce que la note déjà enregistrée vient alors combler. Sans cette
  // distinction il faudrait un effet pour recopier la valeur à l'arrivée — et
  // cet effet réécrirait le champ sous les doigts au prochain pull.
  const [draft, setDraft] = useState<string | null>(null);

  // `ended_at` et non `isClosed()` : cet écran-ci parle de la clôture **faite
  // ici**, la seule qui produise une durée, un résumé et une note. Une séance
  // cochée « faite » sur le web est fermée elle aussi, mais elle n'a rien de tout
  // ça — elle tombe dans le garde-fou « rien à clôturer » plus bas.
  const closed = workout ? workout.endedAt !== null : false;
  const open = workout ? isRunning(workout) : false;
  const closedElsewhere = workout ? isClosed(workout) && workout.endedAt === null : false;
  const notes = draft ?? workout?.completionNotes ?? '';

  // Le résumé se recalcule quand le déroulé bouge, pas à chaque seconde : la
  // durée, elle, vit dans son propre composant (voir `Elapsed`).
  const summary = useMemo(
    () =>
      buildSessionSummary(program, {
        startedAt: workout?.startedAt ?? null,
        endedAt: workout?.endedAt ?? null,
      }),
    [program, workout?.startedAt, workout?.endedAt],
  );

  const deviations = useMemo(
    () => summary.outcomes.filter((outcome) => outcome.state !== 'held'),
    [summary],
  );

  // Les records de la séance, lus contre la même référence qu'en séance
  // (`exercise_history`, gelé pour la durée de la séance par `replaceHistory`).
  // C'est ici que la couronne vue ligne après ligne reçoit son nom, et le gain.
  const history = useSessionHistory(program);
  const records = useMemo(() => sessionRecords(program, history), [program, history]);

  // La carte musculaire (`areas.ts`) : les zones viennent de la bibliothèque
  // locale, que le prescrit ne fait que référencer. Le réglage de silhouette est
  // local, il n'appartient pas au compte — voir `preference.silhouette`.
  const areas = useExerciseAreas(program);
  const { silhouette } = usePreferences();
  const load = useMemo(() => buildBodyLoad(program, areas), [program, areas]);
  const rateable = useMemo(() => rateableExercises(program), [program]);
  // La couleur de la séance qu'on clôt (#19) : la même tête que pendant.
  const { activities } = useSessionActivities(program);

  if (workout === undefined) {
    return <View style={styles.screen} />;
  }

  if (workout === null) {
    return (
      <View style={styles.screen}>
        <Header title="Clôture" onBack={() => router.back()} />
        <EmptyState
          title="Séance introuvable"
          hint="Elle a pu être supprimée depuis le web, ou sortir de la fenêtre synchronisée."
          action={{ label: 'Retour', onPress: () => router.back() }}
        />
      </View>
    );
  }

  // Ni ouverte ni close : elle n'a jamais été commencée. Il n'y a rien à
  // clôturer, et poser `ended_at` sur une séance sans début décrirait une séance
  // qu'on n'a pas faite. Une séance déjà déclarée faite ailleurs tombe ici aussi,
  // pour la même raison et avec ses mots à elle.
  if (!open && !closed) {
    return (
      <View style={styles.screen}>
        <Header title="Clôture" onBack={() => router.back()} />
        <EmptyState
          title={closedElsewhere ? 'Séance déjà déclarée faite' : 'Séance pas commencée'}
          hint={
            closedElsewhere
              ? 'Elle a été marquée faite ailleurs. Rien ne la déclôture, et rien ne s’y consigne.'
              : 'Il n’y a rien à clôturer tant qu’elle n’a pas été démarrée.'
          }
          action={{ label: 'Retour', onPress: () => router.back() }}
        />
      </View>
    );
  }

  function confirmClose() {
    Alert.alert(
      'Clôturer la séance ?',
      'Elle passe en « faite » et ne se reprend plus. Refaire la même aujourd’hui, ce sera une séance libre.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Clôturer',
          // Rien de destructeur : le réalisé n'est pas perdu, il est déclaré.
          // Le ressenti vient ensuite, par-dessus cet écran déjà passé en
          // « Séance terminée » : il y revient en validant comme en passant.
          onPress: () => {
            if (closeWorkout(uuid, notes)) {
              router.push(`/session/${uuid}/rate`);
            }
          },
        },
      ],
    );
  }

  return (
    <View onLayout={keyboard.onLayout} style={[styles.screen, { paddingBottom: keyboard.overlap }]}>
      <HeroStatusShade activity={activities[0] ?? null} />
      <ScrollView>
        {/* La tête de la séance, en aplat de son activité (#19), et ses quatre
            repères dedans : c'est ce qu'on vient lire en sortant de la salle.
            Elle **défile** avec la page : fixe, elle prenait la moitié de
            l'écran, et la note de séance se serait retrouvée sous le clavier. */}
        <CloseHero
          title={closed ? 'Séance terminée' : 'Clôture'}
          date={longDate(workout.date)}
          name={workout.title ?? 'Séance libre'}
          activities={activities}
          closed={closed}
          pendingSync={pendingSync}
          onBack={() => router.back()}
        >
          <Metrics
            summary={summary}
            startedAt={workout.startedAt}
            endedAt={workout.endedAt}
            activity={activities[0] ?? null}
          />
        </CloseHero>

        <View style={styles.page}>
          <Records records={[...records]} />

          <Muscles load={load} silhouette={silhouette} />

          <Deviations outcomes={deviations} counts={summary.counts} />

          {closed ? (
            <Rating
              feeling={workout.feeling}
              sessionRpe={workout.sessionRpe}
              exercises={rateable}
              onEdit={() => router.push(`/session/${uuid}/rate`)}
            />
          ) : null}

          {closed ? (
            notes.length > 0 ? (
              <View style={styles.section}>
                <Text accessibilityRole="header" style={styles.sectionTitle}>
                  Note de séance
                </Text>
                <Text style={styles.body}>{notes}</Text>
              </View>
            ) : null
          ) : (
            <Field
              label="Note de séance"
              value={notes}
              onChangeText={setDraft}
              multiline
              placeholder="Sensations, douleur, matériel, ce qu’il faudra retenir…"
              hint="Elle part avec la séance et se lit sur le web."
            />
          )}
        </View>
      </ScrollView>

      {/* Le clavier recouvre déjà la barre gestuelle : ne compter que l'un des
          deux, sinon la barre d'action flotte au-dessus du clavier. */}
      <View
        style={[
          styles.actions,
          { paddingBottom: space[6] + (keyboard.overlap > 0 ? 0 : insets.bottom) },
        ]}
      >
        {closed ? (
          <Button
            label="Terminer"
            block
            accessibilityHint="Revenir à l’écran du jour"
            onPress={leaveToToday}
          />
        ) : (
          <>
            <Button label="Clôturer la séance" block onPress={confirmClose} />
            <Button
              label="Reprendre la séance"
              variant="ghost"
              block
              accessibilityHint="Rien n’est clôturé, la séance reste ouverte et reprenable"
              onPress={() => router.back()}
            />
          </>
        )}
      </View>
    </View>
  );
}

/**
 * La tête de la clôture, en aplat de l'activité de la séance (#19).
 *
 * Elle porte ce que l'en-tête et la première ligne disaient : la date, le titre
 * de l'écran, le nom de la séance avec l'icône de son activité, et l'état — la
 * pastille pleine « Faite » une fois clôturée, « À synchroniser » tant que le
 * push n'a pas abouti. Les chiffres viennent dessous, dans l'aplat.
 */
function CloseHero({
  title,
  date,
  name,
  activities,
  closed,
  pendingSync,
  onBack,
  children,
}: {
  title: string;
  date: string;
  name: string;
  activities: ActivityType[];
  closed: boolean;
  pendingSync: boolean;
  onBack: () => void;
  children: ReactNode;
}) {
  const styles = useStyles(sheets);
  const dominant = activities[0] ?? null;
  const paint = useActivityPaint(dominant);
  const on = { color: paint.on };

  return (
    <Hero
      activities={activities}
      onBack={onBack}
      scrolls
      badge={
        // Ce n'est pas une erreur, donc pas de rouge : la séance est en sécurité
        // en base et attend du réseau. La marque disparaît d'elle-même quand le
        // push aboutit — la lecture est vive.
        closed ? (
          <>
            {pendingSync ? <HeroBadge label="À synchroniser" activity={dominant} /> : null}
            <HeroBadge label="Faite" activity={dominant} done />
          </>
        ) : null
      }
    >
      {/* Compacte : le titre de l'écran passe en sur-titre, avec la date. En
          grand, il repoussait la séance elle-même sous le pli. */}
      <View style={styles.heroHead}>
        <Text accessibilityRole="header" style={[styles.heroEyebrow, on]}>
          {`${title} · ${date}`}
        </Text>
        <View style={styles.heroName}>
          {dominant !== null ? (
            <Icon name={ACTIVITY_ICONS[dominant]} size={20} color={paint.on} />
          ) : null}
          {/* Un nom saisi : Barlow, casse normale (règle 4). */}
          <Text style={[styles.heroNameText, on]}>{name}</Text>
        </View>
      </View>
      {children}
    </Hero>
  );
}

/**
 * Sortir d'une séance clôturée.
 *
 * On **vide la pile** au lieu de revenir en arrière : derrière cet écran il y a
 * la séance, qu'on ne peut plus dérouler (§2.3 point 5), et y retomber donnerait
 * un écran mort. Le repli couvre le cas d'une pile qui n'aurait rien à jeter — un
 * lancement direct sur cette route.
 */
function leaveToToday(): void {
  if (router.canDismiss()) {
    router.dismissAll();

    return;
  }

  router.replace('/');
}

/**
 * Le ressenti noté après la clôture, et le chemin pour le donner ou le changer.
 *
 * Il se dit même absent (« Pas noté ») : c'est le seul moyen de retrouver
 * l'écran qu'on a passé, et une section qui disparaîtrait ne se rouvrirait pas.
 */
function Rating({
  feeling,
  sessionRpe,
  exercises,
  onEdit,
}: {
  feeling: number | null;
  sessionRpe: number | null;
  exercises: RateableExercise[];
  onEdit: () => void;
}) {
  const styles = useStyles(sheets);
  const colors = useColors();
  const ratedExercises = exercises.filter((exercise) => exercise.rpe !== null).length;
  const rated = feeling !== null || sessionRpe !== null || ratedExercises > 0;

  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>
        Ressenti
      </Text>
      {rated ? (
        <View style={styles.rating}>
          {/* Le bonhomme choisi sur l'écran Ressenti, à l'encre : il redit la
              forme d'un coup d'œil, la ligne d'à côté l'écrit. */}
          {isFeelingLevel(feeling) ? (
            <Figure level={feeling} width={30} color={colors.text} />
          ) : null}
          <View style={styles.ratingRows}>
            {feeling !== null ? (
              <Text style={styles.body}>
                Forme : <Text style={styles.ratingValue}>{feelingLabel(feeling)}</Text>{' '}
                {`(${feeling}/5)`}
              </Text>
            ) : null}
            {sessionRpe !== null ? (
              <Text style={styles.body}>
                Difficulté : <Text style={styles.ratingValue}>{sessionRpe}/10</Text> ·{' '}
                {effortLabel(sessionRpe)}
              </Text>
            ) : null}
            {ratedExercises > 0 ? (
              <Text style={styles.body}>
                Exercices notés :{' '}
                <Text style={styles.ratingValue}>
                  {ratedExercises}/{exercises.length}
                </Text>
              </Text>
            ) : null}
          </View>
        </View>
      ) : (
        <Text style={styles.body}>Pas noté.</Text>
      )}
      <Button
        label={rated ? 'Modifier le ressenti' : 'Noter la séance'}
        variant="secondary"
        size="sm"
        onPress={onEdit}
      />
    </View>
  );
}

/**
 * Les quatre repères de la séance, en grands chiffres.
 *
 * **Durée, tonnage, séries, exercices** — dans cet ordre, qui est celui de la
 * question qu'on se pose en sortant de la salle. Le tonnage et les séries sont
 * ceux du **travail** : l'échauffement est exclu ici comme partout ailleurs dans
 * le projet, et il se dit en légende plutôt que de gonfler un chiffre qui se
 * compare d'une séance à l'autre.
 *
 * Une série cochée sans aucune valeur suit exactement le même traitement que
 * l'échauffement : hors du chiffre, dite en légende. Sans cette mention elle
 * disparaîtrait du décompte sans explication, alors qu'on vient de la cocher.
 */
function Metrics({
  summary,
  startedAt,
  endedAt,
  activity,
}: {
  summary: SessionSummary;
  startedAt: string | null;
  endedAt: string | null;
  /** L'aplat sur lequel la rangée se pose (#19). */
  activity: ActivityType | null;
}) {
  const styles = useStyles(sheets);
  const paint = useActivityPaint(activity);
  const planned = summary.plannedWorkingSets;
  const done = summary.workingSets;
  const blank = summary.unmeasuredSets;
  const tonnage = summary.tonnageKg > 0 ? weightParts(summary.tonnageKg) : null;
  const plural = (count: number) => (count > 1 ? 's' : '');
  // Ce que les légendes de chaque case disaient, sur une seule ligne sous la
  // rangée : quatre légendes en colonnes de 70 points se seraient brisées.
  const notes = [
    endedAt === null ? 'durée en cours' : null,
    summary.warmupSets > 0
      ? `+ ${summary.warmupSets} série${plural(summary.warmupSets)} d’échauffement`
      : null,
    blank > 0 ? `+ ${blank} série${plural(blank)} sans valeur` : null,
    summary.skipped > 0
      ? `${summary.skipped} exercice${plural(summary.skipped)} sauté${plural(summary.skipped)}`
      : null,
  ].filter((part) => part !== null);

  return (
    // Une seule rangée de quatre, au filet de l'aplat. La grille de deux sur
    // deux faisait de la tête la moitié de l'écran, et on veut voir la séance
    // entière d'un coup d'œil, voire d'une capture.
    <View style={[styles.metrics, { borderTopColor: paint.line }]}>
      <View style={styles.stats}>
        <Elapsed startedAt={startedAt} endedAt={endedAt} paint={paint} />
        <Stat
          label="Tonnage"
          value={tonnage?.value ?? '—'}
          unit={tonnage?.unit}
          spoken={tonnage ? weight(summary.tonnageKg) : 'aucune charge consignée'}
          paint={paint}
          squeezes
        />
        <Stat
          label="Séries"
          value={planned > 0 ? `${done}/${planned}` : String(done)}
          spoken={
            planned > 0
              ? `${done} faite${plural(done)} sur ${planned} prévue${plural(planned)}`
              : `${done} faite${plural(done)}`
          }
          paint={paint}
        />
        <Stat label="Exercices" value={String(summary.exerciseCount)} paint={paint} />
      </View>
      {notes.length > 0 ? (
        <Text style={[styles.metricsNote, { color: paint.on }]}>{notes.join(' · ')}</Text>
      ) : null}
    </View>
  );
}

/**
 * Les records battus, nommés un par un, avec ce qu'ils ont gagné.
 *
 * En séance, la couronne se pose sur la ligne et la pastille dit le gain, mais on
 * ne les voit qu'exercice par exercice. C'est ici, à l'endroit où l'on relit ce
 * qu'on a fait, qu'ils se rassemblent : « Squat barre, 92,5 kg, +2,5 kg — avant
 * 90 kg ». Une phrase « Record battu sur 2 exercices » demandait de se souvenir
 * desquels ; la carte les nomme.
 *
 * Rien du tout quand il n'y en a pas. Une carte « 0 record » dirait un échec là
 * où il n'y a qu'une séance ordinaire.
 */
function Records({ records }: { records: [string, SessionRecord][] }) {
  const styles = useStyles(sheets);
  const colors = useColors();
  if (records.length === 0) {
    return null;
  }

  return (
    // Sur le voile rouge (#19) : un record est de l'intensité, la seule
    // section de l'écran à porter l'accent.
    <View style={[styles.section, styles.records]}>
      <View style={styles.recordsHead}>
        <Icon name="crown" size={20} color={colors.primaryOnTint} />
        <Text accessibilityRole="header" style={styles.sectionTitle}>
          Records battus
        </Text>
        <View style={styles.spacer} />
        <Text style={styles.recordsCount}>{records.length}</Text>
      </View>

      {/* La clé de l'exercice, pas `record.setKey` : celle-ci n'est unique
          qu'entre séries d'un même exercice (`p1` revient dans chacun), alors
          que `sessionRecords` garantit au plus un record par exercice. */}
      {records.map(([exerciseKey, record]) => (
        <RecordRow key={exerciseKey} record={record} />
      ))}
    </View>
  );
}

/**
 * Un record : l'exercice et la série à gauche, la valeur et le gain à droite.
 *
 * La marque battue s'écrit sur l'axe qui a fait le record : « avant 90 kg » quand
 * la charge a monté, « avant 8 reps » quand c'est à charge égale que les
 * répétitions ont départagé (`recordGain`).
 *
 * Au poids du corps, la valeur **est** le compte : « 15 reps », « +1 rep », et la
 * légende dit « poids du corps · avant 14 reps » plutôt que de répéter l'effort.
 */
function RecordRow({ record }: { record: SessionRecord }) {
  const styles = useStyles(sheets);
  const gain = recordGain(record);
  const { headline, detail } = recordWording(record, gain);

  return (
    <View
      accessible
      accessibilityLabel={`${record.name}, ${headline}, ${gainLabel(gain)}, ${detail}`}
      style={styles.recordRow}
    >
      <View style={styles.recordWhat}>
        {/* Un nom saisi : Barlow, casse normale (règle 4). */}
        <Text style={styles.recordName}>{record.name}</Text>
        <Text style={styles.caption}>{detail}</Text>
      </View>
      <View style={styles.recordHow}>
        <Text style={styles.recordLoad}>{headline}</Text>
        <Text style={styles.recordGain}>{gainLabel(gain)}</Text>
      </View>
    </View>
  );
}

/** La grandeur du record, et la légende qui dit d'où il part. */
function recordWording(
  record: SessionRecord,
  gain: RecordGain,
): { headline: string; detail: string } {
  if (record.metric === 'reps') {
    // Un compte de répétitions donne toujours une grandeur : le repli ne sert
    // qu'au typage.
    return {
      headline: setEffort(record.reps, null) ?? String(record.reps),
      detail: `poids du corps · avant ${setEffort(record.previous.reps, null) ?? record.previous.reps}`,
    };
  }

  const effort = setEffort(record.reps, record.durationSeconds);
  const before =
    gain.axis === 'weight'
      ? weight(record.previous.weightKg)
      : (setEffort(record.previous.reps, null) ?? weight(record.previous.weightKg));

  return {
    headline: weight(record.weightKg),
    detail: `${effort !== null ? `${effort} · ` : ''}avant ${before}`,
  };
}

/**
 * La durée, dans son propre composant.
 *
 * **Volontairement isolée** : elle se rafraîchit chaque seconde tant que la
 * séance est ouverte (`useElapsedSeconds`), et faire re-rendre l'écran entier à
 * ce rythme ferait sauter la saisie de la note juste en dessous. Une fois la
 * séance close, l'intervalle s'arrête et la valeur ne bouge plus : c'est la durée
 * qui part au serveur.
 */
function Elapsed({
  startedAt,
  endedAt,
  paint,
}: {
  startedAt: string | null;
  endedAt: string | null;
  paint: ActivityPaint;
}) {
  const seconds = useElapsedSeconds(startedAt, endedAt);

  return (
    <Stat
      label="Durée"
      value={seconds === null ? '—' : hoursMinutes(seconds)}
      paint={paint}
      first
      squeezes
    />
  );
}

/**
 * Un chiffre de la rangée et ce qu'il mesure. Le chiffre d'abord : c'est ce
 * qu'on vient lire. L'unité est écrite plus petit, pour que « 7534,5 » tienne.
 */
function Stat({
  label,
  value,
  unit,
  spoken,
  paint,
  first = false,
  squeezes = false,
}: {
  label: string;
  value: string;
  unit?: string | null;
  /** Ce que TalkBack lit, quand le chiffre seul dirait mal la chose. */
  spoken?: string;
  paint: ActivityPaint;
  first?: boolean;
  /** La case peut rétrécir : son chiffre (une durée, un tonnage) s'ajuste. */
  squeezes?: boolean;
}) {
  const styles = useStyles(sheets);
  const on = { color: paint.on };

  return (
    <View
      accessible
      accessibilityLabel={`${label} : ${spoken ?? value}`}
      style={[
        styles.stat,
        squeezes && styles.statSqueezes,
        !first && [styles.statNext, { borderLeftColor: paint.line }],
      ]}
    >
      <Text style={[styles.statLabel, on]} numberOfLines={1}>
        {label}
      </Text>
      {/* `adjustsFontSizeToFit` protège du seul cas qui déborde : un tonnage à
          cinq chiffres sur une petite largeur. */}
      <Text style={[styles.statValue, on]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
        {unit ? <Text style={styles.statUnit}>{` ${unit}`}</Text> : null}
      </Text>
    </View>
  );
}

/**
 * Ce que la séance a chargé, sur une silhouette.
 *
 * ## La section disparaît quand il n'y a rien à cartographier
 *
 * Pas d'état vide dessiné, et c'est l'exception assumée à la règle du projet : un
 * corps entièrement gris sous le titre « Muscles chargés » ne dirait rien de plus
 * qu'un silence, et il le dirait à une sortie course — qui n'a pas de zones parce
 * qu'elle n'a pas de séries, pas parce que quelque chose a échoué. Le résumé
 * au-dessus a déjà tout dit d'elle.
 *
 * ## Le dessin est une aide, la légende est la source
 *
 * Trois nuances de rouge ne se comptent pas à l'œil et ne survivent pas à un
 * daltonisme : **chaque zone est écrite, chiffrée et ordonnée** en dessous, du
 * plus chargé au moins chargé. La carte donne la forme, la liste donne les
 * nombres — et rien n'existe seulement dans la carte.
 *
 * Les deux compteurs de bas de section suivent la règle de l'écran : ce qui sort
 * du dessin se dit, jamais ne s'escamote. « Corps entier » n'y peint rien
 * (`areas.ts`), une zone inconnue non plus.
 */
function Muscles({ load, silhouette }: { load: BodyLoad; silhouette: BodySilhouette }) {
  const styles = useStyles(sheets);

  if (!hasMuscleLoad(load)) {
    return null;
  }

  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>
        Muscles chargés
      </Text>
      <Text style={styles.caption}>D’après les séries de travail consignées.</Text>

      <MuscleMap load={load} silhouette={silhouette} labelOf={targetAreaLabel} />
    </View>
  );
}

/** Les six états de `LogDeviation`, mot pour mot ceux du serveur. */
const STATE_LABELS: Record<DeviationState, string> = {
  held: 'Tenu',
  exceeded: 'Dépassé',
  lightened: 'Allégé',
  skipped: 'Sauté',
  not_logged: 'Non réalisé',
  unplanned: 'Hors programme',
};

/**
 * Les écarts au prescrit, un par exercice.
 *
 * **Seuls les écarts sont listés** : « tenu » est le cas nominal, et une liste
 * qui répète douze fois « tenu » enterre les deux lignes qui comptent. Le compte
 * des exercices tenus se dit en une phrase au-dessus, ce qui suffit à savoir que
 * rien n'a été oublié.
 *
 * Un exercice **sauté** ou **hors programme** est une déclaration, pas une
 * mesure : il n'a pas de valeurs à confronter, et la ligne se réduit à son état.
 */
function Deviations({
  outcomes,
  counts,
}: {
  outcomes: ExerciseOutcome[];
  counts: Record<DeviationState, number>;
}) {
  const styles = useStyles(sheets);
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>
        Écarts au prescrit
      </Text>

      {outcomes.length === 0 ? (
        // Deux vides qui ne veulent pas dire la même chose : tout a été tenu, ou
        // il n'y avait rien à tenir. Le second n'est pas une réussite.
        <EmptyState
          compact
          title={counts.held > 0 ? 'Rien à signaler' : 'Rien à comparer'}
          hint={
            counts.held > 0
              ? `${counts.held} exercice${counts.held > 1 ? 's' : ''} tenu${counts.held > 1 ? 's' : ''}, tel${counts.held > 1 ? 's' : ''} que prévu${counts.held > 1 ? 's' : ''}.`
              : 'Cette séance n’avait pas de programme.'
          }
        />
      ) : (
        <>
          {counts.held > 0 ? (
            <Text style={styles.caption}>
              {counts.held} exercice{counts.held > 1 ? 's' : ''} tenu{counts.held > 1 ? 's' : ''},
              le reste ci-dessous.
            </Text>
          ) : null}
          {outcomes.map((outcome) => (
            <DeviationRow key={outcome.key} outcome={outcome} />
          ))}
        </>
      )}
    </View>
  );
}

/** Un exercice qui n'a pas fait ce qui était écrit : ce qui était prévu, ce qui a été fait. */
function DeviationRow({ outcome }: { outcome: ExerciseOutcome }) {
  const styles = useStyles(sheets);
  const detail =
    outcome.axis === null || outcome.planned === null || outcome.logged === null
      ? null
      : `${axisValue(outcome.axis, outcome.logged)} au lieu de ${axisValue(outcome.axis, outcome.planned)}`;

  return (
    <View
      accessible
      accessibilityLabel={`${outcome.name}, ${STATE_LABELS[outcome.state]}${detail ? `, ${detail}` : ''}`}
      style={styles.deviation}
    >
      <View style={styles.deviationHead}>
        <Text style={styles.name} numberOfLines={1}>
          {outcome.name}
        </Text>
        <View style={styles.spacer} />
        <Chip label={STATE_LABELS[outcome.state]} />
      </View>
      {detail ? <Text style={styles.deviationDetail}>{detail}</Text> : null}
    </View>
  );
}

/**
 * Une valeur d'axe, mise en forme.
 *
 * Le domaine rend des grandeurs brutes (kg, répétitions, secondes) — c'est ici
 * qu'elles deviennent lisibles, avec les mêmes fonctions que le reste de l'app
 * (`@/components`, pendant natif d'`UnitFormatter`).
 */
function axisValue(axis: DeviationAxis, value: number): string {
  switch (axis) {
    case 'tonnage':
    case 'weight':
      return weight(value);
    case 'reps':
      return `${value} rep${value > 1 ? 's' : ''}`;
    case 'duration':
      return duration(value);
    case 'sets':
      return `${value} série${value > 1 ? 's' : ''}`;
  }
}

const sheets = themed((c) => ({
  screen: { flex: 1, backgroundColor: c.bg },
  page: { padding: space[8], gap: space[8] },
  spacer: { flex: 1 },

  // La tête en aplat (#19). Ses couleurs viennent de la peinture de l'activité,
  // posées à l'appel.
  heroHead: { gap: space[2], paddingTop: space[1], paddingBottom: space[6] },
  heroEyebrow: text.eyebrow,
  heroName: { flexDirection: 'row', alignItems: 'center', gap: space[4] },
  heroNameText: { ...text.pageName, flexShrink: 1 },
  name: { ...text.name, color: c.text, flexShrink: 1 },
  body: { ...text.body, color: c.textSecondary },
  caption: { ...text.caption, color: c.textSecondary },

  // Quatre chiffres sur une rangée. Chaque case prend la largeur de son
  // contenu : « 7534,5 kg » a besoin de plus de place que « 5 ».
  metrics: { borderTopWidth: layout.hairline, paddingBottom: space[5] },
  stats: { flexDirection: 'row', paddingTop: space[5] },
  // Seules les cases dont le chiffre s'ajuste (`squeezes`) cèdent de la place :
  // une case qui rétrécit tronque son libellé, « EXERCI… ».
  stat: { flexGrow: 1, flexShrink: 0, flexBasis: 'auto', gap: space[1] },
  statSqueezes: { flexShrink: 1, minWidth: 0 },
  statNext: { paddingLeft: space[4], marginLeft: space[1], borderLeftWidth: layout.hairline },
  statLabel: text.eyebrow,
  statValue: text.heroStat,
  statUnit: text.captionStrong,
  metricsNote: { ...text.captionStrong, marginTop: space[3] },

  // La carte des records. La couronne de la ligne de série, à l'identique et en
  // plus grand — c'est ce qui fait que la carte nomme le symbole, et pas un autre.
  recordsHead: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  recordsCount: { ...text.numeric, color: c.textSecondary },
  recordRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space[4],
    paddingTop: space[4],
    borderTopWidth: layout.hairline,
    borderTopColor: c.dividerSoft,
  },
  recordWhat: { flex: 1, gap: space[1] },
  recordName: { ...text.bodyStrong, color: c.text },
  recordHow: { alignItems: 'flex-end', gap: space[1] },
  recordLoad: { ...text.numeric, color: c.text },
  // Le gain s'écrit en rouge : c'est de l'intensité. `primaryOnTint`, le rouge
  // qui écrit, pas celui qui peint.
  recordGain: { ...text.numericMinor, color: c.primaryOnTint },
  records: { backgroundColor: c.primaryTint, borderColor: c.primaryTrack },

  section: {
    gap: space[4],
    paddingVertical: space[7],
    paddingHorizontal: space[7],
    backgroundColor: c.surfaceRaised,
    borderWidth: layout.hairline,
    borderColor: c.border,
  },
  sectionTitle: { ...text.sectionTitle, color: c.text },
  rating: { flexDirection: 'row', alignItems: 'center', gap: space[5] },
  ratingRows: { flexShrink: 1, gap: space[2] },
  ratingValue: { ...text.bodyStrong, color: c.text },

  // Un filet gauche, pas un fond : l'écart se signale sans introduire de teinte,
  // et l'identité n'a qu'une couleur — elle est prise (règle 2).
  deviation: {
    gap: space[2],
    borderLeftWidth: 2,
    borderLeftColor: c.borderStrong,
    paddingLeft: space[5],
  },
  deviationHead: { flexDirection: 'row', alignItems: 'center', gap: space[4] },
  deviationDetail: { ...text.numeric, color: c.textSecondary },

  // La barre d'action ne défile pas : clôturer doit être atteignable sans
  // remonter la liste des écarts, et c'est là que le pouce arrive.
  actions: {
    gap: space[4],
    paddingTop: space[6],
    paddingBottom: space[6],
    paddingHorizontal: space[8],
    backgroundColor: c.surfaceRaised,
    borderTopWidth: layout.hairline,
    borderTopColor: c.border,
  },
}));
