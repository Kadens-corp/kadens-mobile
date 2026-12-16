/**
 * Le résumé du programme (#19) : ce que les listes annoncent d'une séance sans
 * ouvrir son document, et la couleur qu'elles lui donnent.
 *
 * Les comptes suivent `WorkoutMetrics` côté serveur ; s'ils dérivaient, la carte
 * du jour annoncerait « 18 séries » là où la page de la séance en dit 20.
 */

import { db, scheduledWorkout, type ActivityType } from '@/db';
import {
  bootstrapPayload,
  exercisePayload,
  prescribedBlock,
  prescribedExercise,
  scheduledWorkout as scheduledWorkoutPayload,
  seedBootstrap,
} from '@/test/fixtures';
import { resetDatabase } from '@/test/database';

import { digestProgram } from '../digest';
import { applyBootstrap } from '../pull';
import { enqueueSchedulePut } from '../queue';

const UUID = '01890000-0000-7000-8000-0000000000d1';

const book = new Map<number, ActivityType>([
  [101, 'gym'],
  [102, 'gym'],
  [103, 'running'],
]);

beforeEach(() => {
  resetDatabase();
});

describe('digestProgram', () => {
  it('compte les exercices par activité, et les séries de travail hors échauffement', () => {
    const digest = digestProgram(
      [
        prescribedBlock(1, [
          prescribedExercise(1, {
            sets: [
              { index: 1, type: 'warmup', reps: 10, weightKg: 40, durationSeconds: null },
              { index: 2, type: 'normal', reps: 8, weightKg: 80, durationSeconds: null },
              { index: 3, type: 'to_failure', reps: 6, weightKg: 80, durationSeconds: null },
            ],
          }),
          prescribedExercise(2),
        ]),
        // Un footing : pas de séries à compter, mais une activité.
        prescribedBlock(2, [prescribedExercise(3, { type: 'duration', sets: null })]),
      ],
      book,
    );

    expect(digest).toEqual({
      activities: { gym: 2, running: 1 },
      exercises: 3,
      workingSets: 2 + 4,
    });
  });

  it('multiplie les séries par les tours du bloc, pas les exercices', () => {
    const digest = digestProgram(
      [prescribedBlock(1, [prescribedExercise(1)], { rounds: 3 })],
      book,
    );

    expect(digest?.exercises).toBe(1);
    expect(digest?.workingSets).toBe(12);
  });

  it("compte un exercice inconnu de la bibliothèque, sans lui prêter d'activité", () => {
    const digest = digestProgram([prescribedBlock(1, [prescribedExercise(9)])], book);

    expect(digest).toEqual({ activities: {}, exercises: 1, workingSets: 4 });
  });

  it('ne résume rien sans programme', () => {
    expect(digestProgram([], book)).toBeNull();
  });
});

describe('le pull', () => {
  it('range le résumé sur la séance, avec la bibliothèque que le même pull apporte', () => {
    seedBootstrap({
      exercises: [exercisePayload(101), exercisePayload(103, { activity: 'running' })],
      schedule: [
        scheduledWorkoutPayload(UUID, {
          blocks: [prescribedBlock(1, [prescribedExercise(1), prescribedExercise(3)])],
        }),
      ],
    });

    const row = db.select().from(scheduledWorkout).get();

    expect(row?.programDigest).toEqual({
      activities: { gym: 1, running: 1 },
      exercises: 2,
      workingSets: 8,
    });
  });

  it("le réécrit sur une séance protégée : c'est de la programmation", () => {
    seedBootstrap({ schedule: [scheduledWorkoutPayload(UUID)] });
    enqueueSchedulePut(UUID);

    applyBootstrap(
      bootstrapPayload({
        exercises: [exercisePayload(101), exercisePayload(102, { activity: 'mobility' })],
        schedule: [
          scheduledWorkoutPayload(UUID, {
            blocks: [prescribedBlock(1, [prescribedExercise(1), prescribedExercise(2)])],
          }),
        ],
      }),
    );

    const row = db.select().from(scheduledWorkout).get();

    expect(row?.programDigest?.activities).toEqual({ gym: 1, mobility: 1 });
  });
});
