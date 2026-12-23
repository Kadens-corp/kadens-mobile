/**
 * Le protocole de la montre Garmin, vérifié sans montre ni module natif.
 *
 * Ce qui se garde ici : la montre n'obtient une coche que pour la cible
 * qu'elle affiche, une seule fois par appui, et le compteur repart quand
 * l'appli montre redémarre. Le reste (le SDK, le Bluetooth) ne se teste
 * qu'en salle.
 */

import type { LoggedExerciseRow, LoggedSetRow } from '@/db';
import {
  buildProgram,
  lineKey,
  nextTarget,
  restMessage,
  sessionMessage,
  targetKey,
  targetMessage,
  watchTitle,
  withReps,
} from '@/session';
import { prescribedBlock, prescribedExercise } from '@/test/fixtures';

import { INITIAL_WATCH_LINK, receive } from '../watch';

function loggedRow(overrides: Partial<LoggedExerciseRow> = {}): LoggedExerciseRow {
  return {
    id: 1,
    scheduledUuid: 'uuid',
    exerciseId: 101,
    exerciseName: 'Exercice 101',
    sourcePrescribedId: 1,
    position: 0,
    skipped: false,
    notes: null,
    ...overrides,
  };
}

function setRow(overrides: Partial<LoggedSetRow> = {}): LoggedSetRow {
  return {
    uuid: 'set-1',
    loggedExerciseId: 1,
    position: 1,
    type: 'normal',
    reps: 8,
    weightKg: 80,
    durationSeconds: null,
    rpe: null,
    completedAt: '2026-12-02T08:00:00Z',
    ...overrides,
  };
}

describe('targetMessage', () => {
  it('annonce la ligne courante, avec la clé que la montre renverra', () => {
    const target = nextTarget(buildProgram([prescribedBlock(1, [prescribedExercise(1)])], [], []));

    expect(target).not.toBeNull();
    expect(targetMessage(target, '8 reps × 80 kg')).toEqual({
      t: 'target',
      key: lineKey(target!.exercise, target!.line!),
      name: 'Exercice 101',
      set: 'Série 1',
      detail: '8 reps × 80 kg',
      reps: target!.line!.planned!.reps,
    });
  });

  it('préfixe le rang dans le superset', () => {
    const target = nextTarget(
      buildProgram(
        [
          prescribedBlock(1, [
            prescribedExercise(1, { groupLabel: 'A1' }),
            prescribedExercise(2, { groupLabel: 'A2' }),
          ]),
        ],
        [],
        [],
      ),
    );

    expect(targetMessage(target, '')).toMatchObject({ set: 'A1 · Série 1' });
  });

  it('coche un cardio entier : la clé est celle de l’exercice', () => {
    const target = nextTarget(
      buildProgram(
        [prescribedBlock(1, [prescribedExercise(1, { type: 'distance_pace', sets: null })])],
        [],
        [],
      ),
    );

    expect(target?.line).toBeNull();
    expect(targetMessage(target, '5 km')).toMatchObject({
      key: target!.exercise.key,
      set: null,
      reps: null,
    });
  });

  it('dit « terminé » quand il n’y a plus rien à cocher', () => {
    expect(targetMessage(null, null)).toEqual({ t: 'done' });
  });
});

describe('sessionMessage', () => {
  it('porte le titre et le nombre de séries cochées', () => {
    expect(sessionMessage({ title: 'Haut du corps', sets: 4 })).toEqual({
      t: 'session',
      title: 'Haut du corps',
      sets: 4,
    });
  });

  it('coupe un titre long entre deux mots', () => {
    expect(watchTitle('Push épaules et triceps')).toBe('Push épaules');
    expect(watchTitle('Jambes lourdes + gainage')).toBe('Jambes lourdes');
    expect(watchTitle('Anticonstitutionnellement')).toBe('Anticonstitutio');
  });

  it('nomme « Kadens » une séance sans titre', () => {
    expect(watchTitle(null)).toBe('Kadens');
    expect(watchTitle('   ')).toBe('Kadens');
  });
});

describe('restMessage', () => {
  const now = 1_798_060_000_000;

  it('envoie une durée restante, pas une échéance', () => {
    expect(restMessage({ endsAt: now + 61_500, totalSeconds: 90 }, now)).toEqual({
      t: 'rest',
      left: 61_500,
      total: 90_000,
    });
  });

  it('tient dans un entier 32 bits, même au plafond d’une heure', () => {
    const message = restMessage({ endsAt: now + 3_600_000, totalSeconds: 3_600 }, now);

    expect(message).toMatchObject({ left: 3_600_000 });
    expect(3_600_000).toBeLessThan(2 ** 31);
  });

  it('dit « pas de repos » quand il est arrêté ou déjà fini', () => {
    const none = { t: 'rest', left: 0, total: 0 };

    expect(restMessage(null, now)).toEqual(none);
    expect(restMessage({ endsAt: now, totalSeconds: 90 }, now)).toEqual(none);
    expect(restMessage({ endsAt: now - 5_000, totalSeconds: 90 }, now)).toEqual(none);
  });
});

describe('withReps', () => {
  const target = nextTarget(buildProgram([prescribedBlock(1, [prescribedExercise(1)])], [], []))!;
  const planned = target.line!.planned!;

  it('ne change que les reps, la charge reste', () => {
    expect(withReps(target, planned.reps! - 1).line!.override).toEqual({
      ...planned,
      reps: planned.reps! - 1,
    });
  });

  it('efface la correction revenue au prescrit', () => {
    const corrected = withReps(target, planned.reps! + 2);

    expect(withReps(corrected, planned.reps!).line!.override).toBeNull();
  });
});

describe('receive', () => {
  const blocks = [prescribedBlock(1, [prescribedExercise(1)])];
  const first = nextTarget(buildProgram(blocks, [], []))!;
  const second = nextTarget(buildProgram(blocks, [loggedRow()], [setRow()]))!;

  it('valide la cible annoncée et retient le numéro', () => {
    const { state, decision } = receive(
      INITIAL_WATCH_LINK,
      { t: 'validate', key: targetKey(first), seq: 1 },
      targetKey(first),
    );

    expect(decision).toEqual({ kind: 'ack', seq: 1, validate: true });
    expect(state.lastSeq).toBe(1);
  });

  it('refuse une validation partie pour une cible qui a bougé', () => {
    // On a coché au doigt pendant que l'appui voyageait : la cible est passée
    // à la série 2, l'appui visait la série 1.
    expect(targetKey(second)).not.toBe(targetKey(first));

    const { decision } = receive(
      INITIAL_WATCH_LINK,
      { t: 'validate', key: targetKey(first), seq: 1 },
      targetKey(second),
    );

    expect(decision).toEqual({ kind: 'ack', seq: 1, validate: false });
  });

  it('accuse un doublon sans le rejouer', () => {
    const message = { t: 'validate', key: targetKey(first), seq: 4 };
    const once = receive(INITIAL_WATCH_LINK, message, targetKey(first));
    const twice = receive(once.state, message, targetKey(first));

    expect(twice.decision).toEqual({ kind: 'ack', seq: 4, validate: false });
  });

  it('remet le compteur à zéro quand l’appli montre redémarre', () => {
    const before = receive(
      INITIAL_WATCH_LINK,
      { t: 'validate', key: targetKey(first), seq: 9 },
      targetKey(first),
    );
    const hello = receive(before.state, { t: 'hello' }, targetKey(second));

    expect(hello.decision).toEqual({ kind: 'resend' });

    // Relancée, la montre repart de 1 : ce n'est pas un doublon.
    const after = receive(
      hello.state,
      { t: 'validate', key: targetKey(second), seq: 1 },
      targetKey(second),
    );

    expect(after.decision).toEqual({ kind: 'ack', seq: 1, validate: true });
  });

  it('ne coche rien quand la séance n’a plus de cible', () => {
    const { decision } = receive(INITIAL_WATCH_LINK, { t: 'validate', key: 'x', seq: 1 }, null);

    expect(decision).toEqual({ kind: 'ack', seq: 1, validate: false });
  });

  it('corrige les reps de la cible affichée, sans la cocher', () => {
    const key = targetKey(first);

    expect(receive(INITIAL_WATCH_LINK, { t: 'reps', key, reps: 7 }, key).decision).toEqual({
      kind: 'adjust',
      reps: 7,
    });
  });

  it('renvoie la cible quand le réglage visait une série déjà passée', () => {
    expect(
      receive(INITIAL_WATCH_LINK, { t: 'reps', key: targetKey(first), reps: 7 }, targetKey(second))
        .decision,
    ).toEqual({ kind: 'resend' });
  });

  it('valide avec les reps que la montre affichait', () => {
    const key = targetKey(first);

    expect(
      receive(INITIAL_WATCH_LINK, { t: 'validate', key, seq: 1, reps: 7 }, key).decision,
    ).toEqual({ kind: 'ack', seq: 1, validate: true, reps: 7 });
  });

  it('ignore ce qu’il ne comprend pas', () => {
    for (const message of [
      { t: 'validate', key: 'k' },
      { t: 'validate', key: 'k', seq: 0 },
      { t: 'validate', key: 'k', seq: 1.5 },
      { t: 'validate', seq: 1 },
      { t: 'reps', key: 'k' },
      { t: 'reps', key: 'k', reps: 0 },
      { t: 'reps', key: 'k', reps: 7.5 },
      { t: 'reps', key: 'k', reps: 201 },
      { t: 'lap' },
      {},
    ]) {
      expect(receive(INITIAL_WATCH_LINK, message, 'k').decision).toEqual({ kind: 'ignore' });
    }
  });
});
