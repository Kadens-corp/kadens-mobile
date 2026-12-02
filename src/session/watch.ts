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
 * Le protocole est pur et se teste sous Jest (`targetMessage`, `receive`) ; le
 * hook ne fait que le brancher sur `garmin.ts`.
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
import { lineKey, type SessionTarget } from './program';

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
  | { t: 'target'; key: string; name: string; set: string | null; detail: string }
  | { t: 'done' }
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
  };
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
 * - `ignore` : un message incompris. Une appli montre plus récente que le
 *   téléphone ne doit rien casser.
 */
export type WatchDecision =
  { kind: 'resend' } | { kind: 'ack'; seq: number; validate: boolean } | { kind: 'ignore' };

export function receive(
  state: WatchLinkState,
  message: WatchInbound,
  currentKey: string | null,
): { state: WatchLinkState; decision: WatchDecision } {
  if (message.t === 'hello') {
    return { state: INITIAL_WATCH_LINK, decision: { kind: 'resend' } };
  }

  const { seq, key } = message;

  if (message.t !== 'validate' || typeof key !== 'string' || !isSeq(seq)) {
    return { state, decision: { kind: 'ignore' } };
  }

  if (seq <= state.lastSeq) {
    return { state, decision: { kind: 'ack', seq, validate: false } };
  }

  return {
    state: { lastSeq: seq },
    decision: { kind: 'ack', seq, validate: currentKey !== null && key === currentKey },
  };
}

function isSeq(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

/**
 * Branche la montre sur l'écran de séance, tant que `running` est vrai.
 *
 * `target` est la cible du dock (`nextTarget`), `detail` ce que le dock en
 * écrit, `onValidate` le geste du dock. Sans module natif, ne fait rien.
 */
export function useGarminLink(
  running: boolean,
  target: SessionTarget | null,
  detail: string | null,
  onValidate: (target: SessionTarget) => void,
): void {
  const message = targetMessage(target, detail);
  // Une chaîne, pour que l'envoi ne suive que les vrais changements de cible et
  // pas chaque rendu de l'écran.
  const serialized = running ? JSON.stringify(message) : null;

  // Ce que les écouteurs lisent au moment où la montre parle : la cible
  // **courante**, pas celle du rendu qui les a abonnés.
  const latest = useRef({ target, message, onValidate });
  const link = useRef(INITIAL_WATCH_LINK);

  useEffect(() => {
    latest.current = { target, message, onValidate };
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
        sendToWatch(latest.current.message);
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

      if (decision.kind === 'ack') {
        sendToWatch({ t: 'ack', seq: decision.seq });
      }

      if (decision.kind === 'ack' && decision.validate && current.target !== null) {
        // La nouvelle cible partira d'elle-même au rendu suivant.
        current.onValidate(current.target);
      } else {
        sendToWatch(current.message);
      }
    });

    return () => {
      offMessage();
      offStatus();
      stopGarminLink();
    };
  }, [running]);

  useEffect(() => {
    if (serialized !== null) {
      sendToWatch(JSON.parse(serialized) as WatchOutbound);
    }
  }, [serialized]);
}
