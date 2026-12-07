/**
 * Le ressenti d'une séance : forme 1-5, difficulté 1-10, notés après la clôture.
 *
 * Ce que ces tests tiennent : c'est la seule écriture d'une séance **close**
 * (garde inverse de tout le réalisé), elle ne retire jamais une note — le web
 * seul le fait — et sa mutation part dans la même transaction, sinon un pull
 * remplacerait une note jamais envoyée.
 *
 * Et pour les exercices (#16) : la note va dans la dernière série de travail,
 * nulle part ailleurs, et celle-là s'efface.
 */

import { eq } from 'drizzle-orm';

import type { LoggedSetPayload } from '@/api';
import { db, loggedSet, scheduledWorkout } from '@/db';
import {
  beginWorkout,
  closeWorkout,
  effortLabel,
  feelingLabel,
  rateableExercises,
  rateWorkout,
} from '@/session';
import { listMutations, readScheduleDocument } from '@/sync';
import { resetDatabase } from '@/test/database';
import {
  loggedExercise,
  prescribedBlock,
  prescribedExercise,
  scheduledWorkout as scheduledWorkoutPayload,
  seedBootstrap,
} from '@/test/fixtures';
import { programOf } from '@/test/program';

const UUID = '01890000-0000-7000-8000-000000000301';

function workoutRow() {
  return db.select().from(scheduledWorkout).where(eq(scheduledWorkout.uuid, UUID)).get();
}

function closedWorkout(overrides: Parameters<typeof scheduledWorkoutPayload>[1] = {}) {
  seedBootstrap({ schedule: [scheduledWorkoutPayload(UUID, overrides)] });
  beginWorkout(UUID);
  closeWorkout(UUID);
}

beforeEach(() => {
  resetDatabase();
});

describe('rateWorkout', () => {
  it('note une séance close et empile sa mutation', () => {
    closedWorkout();

    expect(rateWorkout(UUID, { feeling: 4, sessionRpe: 7 })).toBe(true);

    expect(workoutRow()).toMatchObject({ feeling: 4, sessionRpe: 7 });
    expect(listMutations().map((mutation) => mutation.payload.uuid)).toEqual([UUID]);
  });

  it('refuse une séance encore ouverte : on note ce qui est fini', () => {
    seedBootstrap({ schedule: [scheduledWorkoutPayload(UUID)] });
    beginWorkout(UUID);

    expect(rateWorkout(UUID, { feeling: 4, sessionRpe: 7 })).toBe(false);
    expect(workoutRow()?.feeling).toBeNull();
  });

  it('refuse une séance déclarée faite ailleurs : elle se note sur le web', () => {
    seedBootstrap({ schedule: [scheduledWorkoutPayload(UUID, { status: 'done' })] });

    expect(rateWorkout(UUID, { feeling: 3, sessionRpe: null })).toBe(false);
    expect(listMutations()).toHaveLength(0);
  });

  it('change une note sans jamais retirer l’autre axe', () => {
    closedWorkout();
    rateWorkout(UUID, { feeling: 4, sessionRpe: 7 });

    expect(rateWorkout(UUID, { feeling: null, sessionRpe: 9 })).toBe(true);

    expect(workoutRow()).toMatchObject({ feeling: 4, sessionRpe: 9 });
  });

  it('n’écrit rien quand rien ne change, ni hors échelle', () => {
    closedWorkout();
    rateWorkout(UUID, { feeling: 4, sessionRpe: 7 });
    const before = listMutations()[0].attempts;

    expect(rateWorkout(UUID, { feeling: 4, sessionRpe: 7 })).toBe(false);
    expect(rateWorkout(UUID, { feeling: 6, sessionRpe: 11 })).toBe(false);
    expect(rateWorkout(UUID, { feeling: 2.5, sessionRpe: 0 })).toBe(false);

    expect(workoutRow()).toMatchObject({ feeling: 4, sessionRpe: 7 });
    expect(listMutations()).toHaveLength(1);
    expect(listMutations()[0].attempts).toBe(before);
  });
});

/** L'uuid d'une série de test : lisible, et unique dans la séance. */
const setUuid = (n: number) => `01890000-0000-7000-8000-0000000009${String(n).padStart(2, '0')}`;

function set(n: number, overrides: Partial<LoggedSetPayload> = {}): LoggedSetPayload {
  return {
    uuid: setUuid(n),
    position: n,
    type: 'normal',
    reps: 8,
    weightKg: 80,
    durationSeconds: null,
    rpe: null,
    completedAt: null,
    ...overrides,
  };
}

describe('noter les exercices', () => {
  /** Échauffement, entraînement (deux exercices), retour au calme, un hors-programme. */
  function fullWorkout() {
    closedWorkout({
      blocks: [
        prescribedBlock(1, [prescribedExercise(1)], { role: 'warmup' }),
        prescribedBlock(2, [prescribedExercise(2), prescribedExercise(3)]),
        prescribedBlock(3, [prescribedExercise(4)], { role: 'cooldown' }),
      ],
      log: [
        loggedExercise({ sourcePrescribedId: 1, position: 0, sets: [set(1)] }),
        loggedExercise({
          sourcePrescribedId: 2,
          position: 1,
          sets: [set(2, { type: 'warmup' }), set(3), set(4, { rpe: 7 })],
        }),
        loggedExercise({ sourcePrescribedId: 3, position: 2, sets: [set(5), set(6)] }),
        loggedExercise({ sourcePrescribedId: 4, position: 3, sets: [set(7)] }),
        loggedExercise({ sourcePrescribedId: null, position: 4, sets: [set(8)] }),
      ],
    });
  }

  const rpeOf = (n: number) =>
    db
      .select()
      .from(loggedSet)
      .where(eq(loggedSet.uuid, setUuid(n)))
      .get()?.rpe;

  it('propose l’entraînement et le hors-programme, sur leur dernière série', () => {
    fullWorkout();

    expect(
      rateableExercises(programOf(UUID)).map((exercise) => [exercise.setUuid, exercise.rpe]),
    ).toEqual([
      // Déjà notée en séance : elle arrive remplie.
      [setUuid(4), 7],
      [setUuid(6), null],
      [setUuid(8), null],
    ]);
  });

  it('laisse de côté un exercice sauté, ou sans série de travail faite', () => {
    closedWorkout({
      blocks: [
        prescribedBlock(
          1,
          [1, 2, 3, 4].map((id) => prescribedExercise(id)),
        ),
      ],
      log: [
        loggedExercise({ sourcePrescribedId: 1, position: 0, skipped: true, sets: [set(1)] }),
        loggedExercise({ sourcePrescribedId: 2, position: 1, sets: [set(2, { type: 'warmup' })] }),
        // La dernière série n'a rien mesuré : c'est la précédente qui porte la note.
        loggedExercise({ sourcePrescribedId: 3, position: 2, sets: [set(3), set(4, { reps: 0 })] }),
      ],
    });

    expect(rateableExercises(programOf(UUID)).map((exercise) => exercise.setUuid)).toEqual([
      setUuid(3),
    ]);
  });

  it('écrit la note sur la série visée seulement, et empile la mutation', () => {
    fullWorkout();

    const sets = new Map([[setUuid(6), 4]]);

    expect(rateWorkout(UUID, { feeling: null, sessionRpe: null, sets })).toBe(true);

    expect([5, 6, 8].map(rpeOf)).toEqual([null, 4, null]);
    expect(rpeOf(4)).toBe(7);
    expect(listMutations()).toHaveLength(1);
    expect(readScheduleDocument(UUID)?.log?.[2].sets?.map(({ rpe }) => rpe)).toEqual([null, 4]);
  });

  it('efface une note retirée, et ignore une valeur hors échelle', () => {
    fullWorkout();

    rateWorkout(UUID, { feeling: null, sessionRpe: null, sets: new Map([[setUuid(4), 11]]) });
    expect(rpeOf(4)).toBe(7);

    rateWorkout(UUID, { feeling: null, sessionRpe: null, sets: new Map([[setUuid(4), null]]) });
    expect(rpeOf(4)).toBeNull();
  });

  it('ne touche ni une séance ouverte, ni la série d’une autre séance', () => {
    const other = '01890000-0000-7000-8000-000000000302';
    const sets = new Map([[setUuid(1), 8]]);

    seedBootstrap({
      schedule: [
        scheduledWorkoutPayload(UUID, { log: [loggedExercise({ sets: [set(1)] })] }),
        scheduledWorkoutPayload(other, { blocks: [] }),
      ],
    });
    beginWorkout(UUID);
    expect(rateWorkout(UUID, { feeling: null, sessionRpe: null, sets })).toBe(false);

    closeWorkout(UUID);
    beginWorkout(other);
    closeWorkout(other);
    expect(rateWorkout(other, { feeling: null, sessionRpe: null, sets })).toBe(false);
    expect(rpeOf(1)).toBeNull();
  });
});

describe('les libellés', () => {
  it('suivent les échelles de Garmin', () => {
    expect([1, 2, 3, 4, 5].map(feelingLabel)).toEqual([
      'Très faible',
      'Faible',
      'Normal',
      'En forme',
      'Très en forme',
    ]);
    expect([1, 2, 3, 4, 6, 7, 8, 9, 10].map(effortLabel)).toEqual([
      'Très léger',
      'Léger',
      'Léger',
      'Modéré',
      'Modéré',
      'Difficile',
      'Difficile',
      'Très difficile',
      'Maximal',
    ]);
    expect(feelingLabel(null)).toBeNull();
    expect(effortLabel(0)).toBeNull();
  });
});
