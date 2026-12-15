/**
 * De quoi une séance est faite, dans quel ordre (#19).
 *
 * Le classement est celui du serveur (`ActivityType::rankByCount`) : s'il
 * dérivait, une séance changerait de couleur entre le calendrier web et le
 * téléphone.
 */

import type { ProgramDigest } from '@/db';
import {
  isCardioOnly,
  rankActivities,
  sessionActivities,
  workoutActivities,
  type SessionProgram,
} from '@/session';

function digest(activities: ProgramDigest['activities']): ProgramDigest {
  return { activities, exercises: 0, workingSets: 0 };
}

describe('rankActivities', () => {
  it('range de la plus portée à la moins portée', () => {
    expect(rankActivities({ mobility: 1, running: 3, gym: 2 })).toEqual([
      'running',
      'gym',
      'mobility',
    ]);
  });

  it("départage à égalité par l'ordre de l'enum serveur, la salle d'abord", () => {
    expect(rankActivities({ other: 2, cycling: 2, gym: 2 })).toEqual(['gym', 'cycling', 'other']);
  });

  it('ignore une activité comptée à zéro', () => {
    expect(rankActivities({ gym: 0, swimming: 1 })).toEqual(['swimming']);
  });
});

describe('workoutActivities', () => {
  it('lit le programme avant le réalisé', () => {
    expect(workoutActivities(digest({ gym: 3 }), { running: 5 })).toEqual(['gym']);
  });

  it('se rabat sur le réalisé sans programme : une séance libre a une couleur', () => {
    expect(workoutActivities(null, { gym: 2, mobility: 1 })).toEqual(['gym', 'mobility']);
  });

  it("reste neutre quand rien ne dit l'activité", () => {
    expect(workoutActivities(digest({}), undefined)).toEqual([]);
  });
});

describe('isCardioOnly', () => {
  it('reconnaît une séance où rien ne se saisit ici', () => {
    expect(isCardioOnly(['running', 'cycling'])).toBe(true);
  });

  it('ne range pas une séance mixte dans le cardio : il y a des séries à cocher', () => {
    expect(isCardioOnly(['gym', 'running'])).toBe(false);
  });

  it('ne range pas une séance sans activité connue dans le cardio', () => {
    expect(isCardioOnly([])).toBe(false);
  });
});

describe('sessionActivities', () => {
  const book = new Map([
    [101, 'gym' as const],
    [102, 'running' as const],
    [103, 'mobility' as const],
  ]);

  function exercise(prescribedId: number | null, loggedId: number | null) {
    return {
      prescribed: prescribedId === null ? null : { exerciseId: prescribedId },
      logged: loggedId === null ? null : { exerciseId: loggedId },
      skipped: false,
    };
  }

  function program(blockExercises: object[], extras: object[] = []): SessionProgram {
    return {
      blocks: [{ groups: [{ exercises: blockExercises }] }],
      extras,
    } as unknown as SessionProgram;
  }

  it('compte les lignes prescrites, remplacement en séance compris', () => {
    // La ligne de course remplacée par de la mobilité reste de la course : la
    // séance garde la couleur qu'elle avait dans la liste.
    expect(sessionActivities(program([exercise(101, null), exercise(102, 103)]), book)).toEqual([
      'gym',
      'running',
    ]);
  });

  it('lit les exercices consignés quand il n’y a pas de programme', () => {
    expect(sessionActivities(program([], [exercise(null, 103)]), book)).toEqual(['mobility']);
  });
});
