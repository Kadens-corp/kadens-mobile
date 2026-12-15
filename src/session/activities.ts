/**
 * L'activité d'une séance : de quoi elle est faite, dans quel ordre (#19).
 *
 * Le redesign aux couleurs du site peint une séance à la couleur de son activité
 * **dominante**, et pose la **deuxième** en bande (`docs/design-system.md` §2,
 * « Code activité »). Ce fichier dit lesquelles ; la couleur et l'icône sont de
 * la présentation et vivent dans `@/components` (`activity.ts`).
 *
 * ## Le classement est celui du serveur, mot pour mot
 *
 * `ActivityType::rankByCount` : les activités présentes, de la plus portée à la
 * moins portée en nombre d'exercices, et à égalité l'ordre de l'enum (la salle
 * d'abord). Arbitraire mais stable, et c'est ce qui compte : une séance ne doit
 * pas changer de couleur entre le calendrier web et le téléphone.
 *
 * ## Le cardio n'est pas saisi ici, mais il se peint
 *
 * Le serveur ne fait descendre que les séances qui ont de la muscu (ou du
 * réalisé, ou pas de programme) : une sortie course pure n'arrive normalement
 * pas jusqu'au téléphone. La palette couvre pourtant les six activités — une
 * séance mixte (renfo puis footing) en porte deux, et la règle de filtrage du
 * serveur peut changer sans que l'app ait à suivre.
 */

import type { ActivityType, ProgramDigest } from '@/db';

import {
  exerciseIdOf,
  type SessionBlock,
  type SessionExercise,
  type SessionProgram,
} from './program';

/** L'ordre de déclaration de l'enum serveur : le départage à égalité. */
export const ACTIVITY_ORDER: readonly ActivityType[] = [
  'gym',
  'running',
  'swimming',
  'cycling',
  'mobility',
  'other',
];

/** Des exercices comptés par activité, l'entrée du classement. */
export type ActivityCounts = Partial<Record<ActivityType, number>>;

/**
 * Les activités présentes, la dominante d'abord. Vide quand rien n'est compté :
 * la séance garde alors le neutre (aplat encre), comme une séance sans activité
 * sur le web.
 */
export function rankActivities(counts: ActivityCounts): ActivityType[] {
  return ACTIVITY_ORDER.filter((activity) => (counts[activity] ?? 0) > 0).sort(
    // `sort` est stable : à compte égal, l'ordre de l'enum reste.
    (a, b) => (counts[b] ?? 0) - (counts[a] ?? 0),
  );
}

/**
 * Les activités d'une séance datée, la dominante d'abord.
 *
 * **Le programme d'abord**, comme `WorkoutMetrics::distinctActivities` : c'est
 * ce que le calendrier web peint, et un exercice ajouté en séance ne doit pas
 * faire changer une séance de couleur entre deux écrans.
 *
 * **Le réalisé ensuite, faute de programme.** Une séance libre n'a pas de
 * programme : sans repli, elle resterait neutre même pleine de squats. C'est le
 * même ordre que la nature d'une séance faite côté serveur (le prescrit, puis ce
 * qui a été fait).
 */
export function workoutActivities(
  digest: ProgramDigest | null,
  logged: ActivityCounts | undefined,
): ActivityType[] {
  const planned = digest === null ? [] : rankActivities(digest.activities);

  return planned.length > 0 ? planned : rankActivities(logged ?? {});
}

/** Les activités qui ne se saisissent pas sur le téléphone : elles s'importent de la montre. */
const CARDIO: ReadonlySet<ActivityType> = new Set(['running', 'swimming', 'cycling']);

/**
 * Une séance **entièrement** cardio : rien à y cocher série par série.
 *
 * L'écran du jour la montre en ligne compacte plutôt qu'en grande carte à
 * « Démarrer » : il n'y a rien à démarrer ici, son réalisé arrivera de la montre
 * (`kadens/CLAUDE.md` §3, « le réalisé se logue en muscu, s'importe en cardio »).
 * Une séance sans activité connue n'en est pas une — on ne sait pas.
 */
export function isCardioOnly(activities: readonly ActivityType[]): boolean {
  return activities.length > 0 && activities.every((activity) => CARDIO.has(activity));
}

/** L'activité de chaque exercice de bibliothèque, par identifiant. */
export type ActivityBook = ReadonlyMap<number, ActivityType>;

/**
 * Les exercices dont une séance ouverte a besoin de connaître l'activité : ceux
 * du programme **et** ceux du réalisé. Un exercice remplacé en séance en porte
 * deux — la ligne prescrite colore la séance, l'exercice fait colore sa ligne.
 * Triés et dédupliqués : c'est une clé de dépendance (`useSessionActivities`).
 */
export function activityIdsOf(program: SessionProgram): number[] {
  const ids = new Set<number>();

  for (const exercise of [...program.blocks.flatMap(blockExercises), ...program.extras]) {
    for (const id of [exercise.prescribed?.exerciseId, exercise.logged?.exerciseId]) {
      if (id != null) {
        ids.add(id);
      }
    }
  }

  return [...ids].sort((a, b) => a - b);
}

/**
 * Les activités d'une séance ouverte, la dominante d'abord : la même règle que
 * `workoutActivities`, lue sur le déroulé plutôt que sur le résumé du pull. Le
 * programme compte par **ligne prescrite**, ce qui garde à la séance la couleur
 * de la liste qu'on vient de quitter, remplacement en séance compris ; sans
 * programme, les exercices consignés.
 */
export function sessionActivities(program: SessionProgram, book: ActivityBook): ActivityType[] {
  const planned: ActivityCounts = {};

  for (const exercise of program.blocks.flatMap(blockExercises)) {
    count(planned, exercise.prescribed?.exerciseId, book);
  }

  const ranked = rankActivities(planned);

  if (ranked.length > 0) {
    return ranked;
  }

  const logged: ActivityCounts = {};

  for (const exercise of program.extras) {
    if (!exercise.skipped) {
      count(logged, exerciseIdOf(exercise), book);
    }
  }

  return rankActivities(logged);
}

/** L'activité de ce qui est **fait** sur une ligne : l'exercice consigné, sinon le prescrit. */
export function exerciseActivity(
  exercise: SessionExercise,
  book: ActivityBook,
): ActivityType | null {
  const id = exerciseIdOf(exercise);

  return id === null ? null : (book.get(id) ?? null);
}

function blockExercises(block: SessionBlock): SessionExercise[] {
  return block.groups.flatMap((group) => group.exercises);
}

function count(counts: ActivityCounts, id: number | null | undefined, book: ActivityBook): void {
  const activity = id == null ? undefined : book.get(id);

  if (activity !== undefined) {
    counts[activity] = (counts[activity] ?? 0) + 1;
  }
}
