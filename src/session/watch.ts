/**
 * La montre Garmin comme télécommande de l'écran de séance.
 *
 * Spec : `docs/feature-garmin-link.md`. L'essentiel tient en une phrase : **la
 * montre ne coche rien**. Le téléphone lui annonce la cible du dock, elle
 * renvoie `validate` quand on appuie sur son bouton haut, et le téléphone coche
 * par le **même chemin** que son propre bouton (`onValidate` de l'écran). Aucune
 * écriture ne naît ici, et rien ne part au serveur par ce chemin : la synchro
 * ne voit qu'une série cochée de plus.
 *
 * ## Les deux invariants qui rendent un bouton sans écran sûr
 *
 * 1. **Une validation ne vaut que pour la cible annoncée.** Le message porte la
 *    `key` de la ligne qu'affichait la montre. Si ce n'est plus la cible
 *    courante (on a coché au doigt entre-temps, réorganisé, corrigé), il est
 *    ignoré et la cible à jour repart. Sans ça, un appui parti au mauvais
 *    moment cocherait la série d'**après**.
 * 2. **Une validation ne vaut qu'une fois** (`seq`). La montre numérote ses
 *    envois ; un numéro déjà vu est accusé sans être rejoué. La numérotation
 *    repart de zéro à chaque lancement de l'appli montre, qui commence par
 *    `hello` : c'est ce message qui remet le compteur à zéro ici.
 *
 * L'accusé (`ack`) part dans tous les cas, validation retenue ou non : il dit
 * « reçu », pas « coché ». La montre l'attend trois secondes, puis affiche
 * « non transmis » sans rien rejouer.
 *
 * ## Le repos part en durée, pas en échéance
 *
 * Le téléphone envoie ce qu'il **reste** (`left`), et la montre décompte avec son
 * propre chronomètre. Une échéance absolue supposerait deux horloges à l'heure,
 * et un instant epoch en millisecondes déborde l'entier 32 bits de Monkey C. La
 * montre n'est prévenue qu'aux transitions (départ, ajustement, arrêt), jamais à
 * chaque seconde : le Bluetooth n'a pas à porter un tic-tac.
 *
 * ## Corriger les reps, sans rien écrire
 *
 * La montre peut changer les reps de la série **à venir** (`reps`). Le téléphone
 * en fait une correction posée d'avance (`withPlannedOverrides`), comme sa propre
 * feuille : rien en base avant la coche. La valeur est absolue, pas un « + 1 » :
 * un message perdu ou doublé ne décale rien. Et `validate` la porte aussi, pour
 * qu'un appui parti juste après un réglage consigne bien ce que la montre
 * affichait.
 *
 * ## La montre enregistre l'activité, le téléphone dit où on en est
 *
 * Le message `session` porte le titre et le nombre de séries cochées : la montre
 * ouvre une activité Garmin de musculation à ce nom, et pose un tour à chaque
 * série de plus, d'où qu'elle ait été cochée. Rien n'en revient dans Kadens.
 *
 * Le protocole est pur et se teste sous Jest (`targetMessage`, `restMessage`,
 * `receive`) ; le hook ne fait que le brancher sur `garmin.ts`.
 */

import { useEffect, useRef } from 'react';

import { GARMIN_SIMULATOR } from '@/config';

import {
  hasGarminLink,
  onWatchMessage,
  onWatchStatus,
  sendToWatch,
  startGarminLink,
  stopGarminLink,
  type WatchInbound,
} from './garmin';
import { lineKey, lineValues, type SessionTarget, type SetValues } from './program';
import { getRest, useRestEndsAt, type RestState } from './rest';

/**
 * L'`id` de l'appli montre (`kadens-watch/manifest.xml`). Le SDK n'adresse
 * l'appli que par lui : le changer d'un côté casse le lien sans erreur.
 */
export const WATCH_APP_ID = 'f1a16c9e-cab8-49bd-b0e1-433718ff426a';

/**
 * Ce que le téléphone envoie. Les textes partent **formatés** : la montre ne
 * connaît ni les unités ni la virgule décimale, et n'a pas à tenir une seconde
 * copie des règles d'affichage.
 */
export type WatchOutbound =
  | {
      t: 'target';
      key: string;
      name: string;
      set: string | null;
      detail: string;
      reps: number | null;
    }
  | { t: 'done' }
  | { t: 'session'; title: string; sets: number }
  | { t: 'rest'; left: number; total: number }
  | { t: 'ack'; seq: number };

/**
 * La clé d'une cible : celle de la ligne, ou de l'exercice pour un cardio, qui
 * se coche entier. C'est ce que la montre renvoie et ce qu'on compare.
 */
export function targetKey(target: SessionTarget): string {
  return target.line === null ? target.exercise.key : lineKey(target.exercise, target.line);
}

/**
 * Le message qui annonce la cible. `detail` est ce que la barre basse écrit
 * (« 8 reps × 82,5 kg ») : l'écran le calcule, ce module ne dépend pas des
 * composants. Sans cible, la séance n'a plus rien à cocher.
 */
export function targetMessage(target: SessionTarget | null, detail: string | null): WatchOutbound {
  if (target === null) {
    return { t: 'done' };
  }

  const parts = [
    target.exercise.groupLabel,
    target.line === null ? null : `Série ${target.line.index}`,
  ].filter((part): part is string => part !== null);

  return {
    t: 'target',
    key: targetKey(target),
    name: target.exercise.name,
    set: parts.length > 0 ? parts.join(' · ') : null,
    detail: detail ?? '',
    reps: targetReps(target),
  };
}

/** Au-delà, c'est une faute de frappe. La montre tient la même borne. */
const REPS_MAX = 200;

/**
 * Les reps que la montre peut régler. `0` : la série se compte en reps mais
 * aucune n'est connue. `null` : rien à régler (une durée, un cardio).
 */
function targetReps(target: SessionTarget): number | null {
  if (target.line === null) {
    return null;
  }

  const values = lineValues(target.line);

  return values?.reps ?? (values?.durationSeconds != null ? null : 0);
}

/**
 * La même cible, avec les reps voulues sur la montre. Revenue au prescrit, la
 * correction s'efface au lieu de se poser, comme dans la feuille du téléphone.
 */
export function withReps(target: SessionTarget, reps: number): SessionTarget {
  if (target.line === null) {
    return target;
  }

  const { line } = target;
  const base = lineValues(line) ?? { reps: null, weightKg: null, durationSeconds: null };
  const values: SetValues = {
    reps,
    weightKg: base.weightKg,
    durationSeconds: base.durationSeconds,
  };
  const asPlanned =
    line.planned !== null &&
    line.planned.reps === values.reps &&
    line.planned.weightKg === values.weightKg &&
    line.planned.durationSeconds === values.durationSeconds;

  return { ...target, line: { ...line, override: asPlanned ? null : values } };
}

/** Au-delà, Garmin ne garantit plus le nom d'une activité (`createSession`). */
const TITLE_MAX = 15;

/**
 * Le nom de l'activité Garmin, qui sera aussi son titre sur Strava.
 *
 * Coupé entre deux mots, sans laisser pendre un mot de liaison : « Push épaules
 * et triceps » donne « Push épaules », pas « Push épaules et ».
 */
export function watchTitle(title: string | null): string {
  const text = title?.trim() ?? '';

  if (text === '') {
    return 'Kadens';
  }

  if (text.length <= TITLE_MAX) {
    return text;
  }

  // Un caractère de plus que la limite : une espace pile après garde le mot entier.
  const space = text.slice(0, TITLE_MAX + 1).lastIndexOf(' ');
  const cut = text.slice(0, space > 0 ? space : TITLE_MAX);

  return (
    cut
      .replace(/[\s\-–—·:,/+&(]+$/u, '')
      .replace(/\s+(et|de|du|des|la|le|les|à|au|aux|en)$/iu, '') || 'Kadens'
  );
}

/** La séance en cours, telle que la montre l'enregistre. */
export function sessionMessage(session: WatchSession): WatchOutbound {
  return { t: 'session', title: watchTitle(session.title), sets: session.sets };
}

/** Ce que l'écran dit de la séance : son titre et le nombre de séries cochées. */
export interface WatchSession {
  title: string | null;
  sets: number;
}

/**
 * Le repos en cours, en millisecondes : ce qu'il reste et sa durée totale.
 *
 * `left` à zéro veut dire « pas de repos » : passé, arrêté ou déjà fini. La
 * montre efface alors son décompte **sans vibrer**, la vibration n'appartient
 * qu'à une échéance qu'elle a vue arriver.
 */
export function restMessage(
  rest: Pick<RestState, 'endsAt' | 'totalSeconds'> | null,
  now: number,
): WatchOutbound {
  const left = rest === null ? 0 : Math.max(0, Math.round(rest.endsAt - now));

  return left === 0 || rest === null
    ? { t: 'rest', left: 0, total: 0 }
    : { t: 'rest', left, total: rest.totalSeconds * 1_000 };
}

/** Ce que le lien retient d'un message à l'autre : le dernier `seq` traité. */
export interface WatchLinkState {
  lastSeq: number;
}

export const INITIAL_WATCH_LINK: WatchLinkState = { lastSeq: 0 };

/**
 * Ce qu'il faut faire d'un message de la montre.
 *
 * - `resend` : renvoyer la cible (la montre vient de se lancer).
 * - `ack` : accuser `seq`, et cocher la cible courante si `validate` est vrai.
 *   Faux veut dire doublon ou cible périmée : on renvoie alors la cible, pour
 *   que la montre affiche celle qui compte.
 *   `reps` porte les reps réglées sur la montre, si elles l'ont été.
 * - `adjust` : corriger les reps de la cible courante, sans la cocher.
 * - `ignore` : un message incompris. Une appli montre plus récente que le
 *   téléphone ne doit rien casser.
 */
export type WatchDecision =
  | { kind: 'resend' }
  | { kind: 'ack'; seq: number; validate: boolean; reps?: number }
  | { kind: 'adjust'; reps: number }
  | { kind: 'ignore' };

export function receive(
  state: WatchLinkState,
  message: WatchInbound,
  currentKey: string | null,
): { state: WatchLinkState; decision: WatchDecision } {
  if (message.t === 'hello') {
    return { state: INITIAL_WATCH_LINK, decision: { kind: 'resend' } };
  }

  const { seq, key, reps } = message;

  if (message.t === 'reps') {
    if (typeof key !== 'string' || !isReps(reps)) {
      return { state, decision: { kind: 'ignore' } };
    }

    // Réglage d'une série qui n'est plus la cible : on renvoie la bonne.
    return {
      state,
      decision: key === currentKey ? { kind: 'adjust', reps } : { kind: 'resend' },
    };
  }

  if (message.t !== 'validate' || typeof key !== 'string' || !isSeq(seq)) {
    return { state, decision: { kind: 'ignore' } };
  }

  if (seq <= state.lastSeq) {
    return { state, decision: { kind: 'ack', seq, validate: false } };
  }

  return {
    state: { lastSeq: seq },
    decision: {
      kind: 'ack',
      seq,
      validate: currentKey !== null && key === currentKey,
      ...(isReps(reps) ? { reps } : {}),
    },
  };
}

function isReps(value: unknown): value is number {
  return isSeq(value) && value <= REPS_MAX;
}

function isSeq(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

/**
 * Branche la montre sur l'écran de séance, tant que `running` est vrai.
 *
 * `session` nomme l'activité que la montre enregistre, `target` est la cible du
 * dock (`nextTarget`), `detail` ce que le dock en écrit, `onValidate` son geste
 * et `onAdjust` la correction posée d'avance. Sans module natif, ne fait rien.
 */
export function useGarminLink(
  running: boolean,
  session: WatchSession,
  target: SessionTarget | null,
  detail: string | null,
  onValidate: (target: SessionTarget) => void,
  onAdjust: (target: SessionTarget) => void,
): void {
  const message = targetMessage(target, detail);
  // Une chaîne, pour que l'envoi ne suive que les vrais changements de cible et
  // pas chaque rendu de l'écran.
  const serialized = running ? JSON.stringify(message) : null;
  const restEndsAt = useRestEndsAt();

  // Ce que les écouteurs lisent au moment où la montre parle : la cible
  // **courante**, pas celle du rendu qui les a abonnés.
  const latest = useRef({ session, target, message, onValidate, onAdjust });
  const link = useRef(INITIAL_WATCH_LINK);

  useEffect(() => {
    latest.current = { session, target, message, onValidate, onAdjust };
  });

  useEffect(() => {
    if (!running || !hasGarminLink()) {
      return;
    }

    link.current = INITIAL_WATCH_LINK;
    startGarminLink(WATCH_APP_ID, GARMIN_SIMULATOR);

    const offStatus = onWatchStatus((status) => {
      // La montre revient : elle a pu manquer des cibles pendant son absence.
      if (status.state === 'connected') {
        sendToWatch(sessionMessage(latest.current.session));
        sendToWatch(latest.current.message);
        sendToWatch(restMessage(getRest(), Date.now()));
      }
    });

    const offMessage = onWatchMessage((inbound) => {
      const current = latest.current;
      const { state, decision } = receive(
        link.current,
        inbound,
        current.target === null ? null : targetKey(current.target),
      );

      link.current = state;

      if (decision.kind === 'ignore') {
        return;
      }

      if (decision.kind === 'adjust') {
        if (current.target !== null) {
          // La cible corrigée repart d'elle-même au rendu suivant.
          current.onAdjust(withReps(current.target, decision.reps));
        }

        return;
      }

      if (decision.kind === 'ack') {
        sendToWatch({ t: 'ack', seq: decision.seq });
      }

      if (decision.kind === 'ack' && decision.validate && current.target !== null) {
        // La nouvelle cible partira d'elle-même au rendu suivant.
        current.onValidate(
          decision.reps === undefined ? current.target : withReps(current.target, decision.reps),
        );
      } else {
        sendToWatch(current.message);
      }

      if (decision.kind === 'resend') {
        // La montre vient de se lancer : elle ouvre son activité, et reprend le
        // décompte où il en est si on est en plein repos.
        sendToWatch(sessionMessage(current.session));
        sendToWatch(restMessage(getRest(), Date.now()));
      }
    });

    return () => {
      offMessage();
      offStatus();
      stopGarminLink();
    };
  }, [running]);

  const { title, sets } = session;

  useEffect(() => {
    if (running) {
      sendToWatch(sessionMessage({ title, sets }));
    }
  }, [running, title, sets]);

  useEffect(() => {
    if (serialized !== null) {
      sendToWatch(JSON.parse(serialized) as WatchOutbound);
    }
  }, [serialized]);

  useEffect(() => {
    if (running) {
      sendToWatch(restMessage(getRest(), Date.now()));
    }
  }, [running, restEndsAt]);
}
