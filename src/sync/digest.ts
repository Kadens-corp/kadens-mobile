import type { ActivityType, PrescribedBlock, ProgramDigest } from '@/db';

/**
 * Le résumé d'un programme, tel que le pull le range sur la séance datée (#19).
 *
 * Il répond aux trois questions que les listes posent sans ouvrir la séance :
 * **de quoi elle est faite** (les exercices par activité, d'où sa couleur),
 * combien d'exercices, combien de séries de travail. Les deux comptes suivent
 * `WorkoutMetrics` côté serveur, pour que le téléphone n'annonce pas autre chose
 * que la page de la séance :
 *
 * - une **ligne** du programme est un exercice, quel que soit le nombre de tours
 *   du bloc (`exerciseCount`) ;
 * - une **série de travail** est une série prescrite hors échauffement, et les
 *   tours d'un bloc la multiplient (`getWorkingSetCount() * rounds`). Une ligne
 *   sans séries (cardio, AMRAP) n'en compte aucune.
 *
 * L'activité vient de la **bibliothèque locale** : le programme ne transporte
 * que l'identifiant de l'exercice. Une ligne dont l'exercice est inconnu (retiré
 * de la bibliothèque, ou ligne sans exercice) compte dans les exercices mais pas
 * dans les activités, exactement comme `distinctActivities` qui saute un
 * `getExercise()` nul.
 *
 * Pur : la transaction du pull lui passe l'annuaire, les tests aussi.
 */
export function digestProgram(
  blocks: PrescribedBlock[],
  activityOf: ReadonlyMap<number, ActivityType>,
): ProgramDigest | null {
  if (blocks.length === 0) {
    return null;
  }

  const activities: Partial<Record<ActivityType, number>> = {};
  let exercises = 0;
  let workingSets = 0;

  for (const block of blocks) {
    const rounds = Math.max(1, block.rounds ?? 1);

    for (const line of block.exercises) {
      exercises += 1;

      const activity = line.exerciseId === null ? undefined : activityOf.get(line.exerciseId);

      if (activity !== undefined) {
        activities[activity] = (activities[activity] ?? 0) + 1;
      }

      const working = line.sets?.filter((set) => set.type !== 'warmup').length ?? 0;
      workingSets += working * rounds;
    }
  }

  return { activities, exercises, workingSets };
}
