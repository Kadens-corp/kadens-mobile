/**
 * Le repos entre deux séries : décompte, notification, vibration (KL-31).
 *
 * ## Un magasin de module, pas un état d'écran
 *
 * Même patron que la session d'`@/api`, et pour une raison voisine : le repos
 * doit survivre à ce qui l'affiche. On ouvre la feuille d'ajustement, on revient
 * à « Aujourd'hui » pour vérifier la séance de demain, on verrouille le
 * téléphone — le compte à rebours continue, parce qu'il n'appartient à aucun
 * composant. Un `useState` dans l'écran de séance serait remis à zéro à chaque
 * démontage, et un contexte ne se lirait pas depuis le module qui programme la
 * notification.
 *
 * Il n'y a qu'**un** repos à la fois : on ne se repose pas de deux séries en
 * parallèle. Démarrer en remplace un en cours, ce qui est exactement ce que fait
 * cocher la série suivante d'un superset.
 *
 * ## L'échéance est un instant, jamais un compteur qui décrémente
 *
 * `endsAt` est un horodatage absolu et le restant se **recalcule** à chaque tick.
 * Un compteur décrémenté d'une seconde par tick dériverait de plusieurs secondes
 * sur un repos de trois minutes, et surtout il serait faux au retour d'
 * arrière-plan : Android suspend la boucle JS, les intervalles ne rattrapent pas
 * leur retard. Avec un instant, revenir dans l'app rend la bonne valeur, ou zéro.
 *
 * ## Le repos ne se persiste pas, et c'est un choix
 *
 * Rien de tout ça ne va en base. Un repos n'est pas du réalisé : il ne part pas
 * au serveur, le contrat n'a nulle part où le mettre, et le persister ferait
 * ressurgir un décompte de 90 secondes trois heures après, au prochain
 * lancement. Conséquence assumée : une app **tuée** pendant un repos perd son
 * décompte. La notification déjà programmée, elle, survit — c'est le système qui
 * la tient — et c'est bien ce qu'on veut de la part d'une app tuée en
 * arrière-plan. Si l'app est **relancée**, en revanche, cette notification n'a
 * plus rien à signaler : `initRestNotifications()` la purge au démarrage.
 *
 * ## Qui décide d'afficher la notification
 *
 * Personne, dans ce fichier. La notification est programmée **dès le début du
 * repos**, et c'est le gestionnaire global (`setNotificationHandler`) qui la tait
 * si l'app se trouve au premier plan à l'échéance — l'écran a déjà son décompte,
 * une bannière par-dessus serait du bruit. Décider nous-mêmes au moment de
 * l'échéance, en lisant `AppState`, supposerait que la boucle JS tourne encore à
 * cet instant précis : c'est justement ce qu'Android ne garantit pas.
 *
 * ## Hors de l'app, le décompte passe au système
 *
 * Téléphone verrouillé, ou une autre app à l'écran, la barre de repos n'est plus
 * visible, et la boucle JS qui la fait défiler est suspendue. Le décompte part
 * donc dans le volet, en notification persistante, au moment où l'app quitte
 * l'écran — un instant où la boucle JS tourne encore, puisque c'est elle qui
 * reçoit l'événement. Ce n'est pas une notification qu'on réécrit chaque
 * seconde (on ne le pourrait pas) : c'est un `Chronometer` réglé une fois sur
 * l'échéance, que le système fait défiler seul (`countdown.ts`,
 * `modules/rest-countdown`). Elle disparaît d'elle-même à l'échéance, où
 * l'avertissement « Repos terminé » prend le relais, et au retour dans l'app,
 * où la barre reprend la main. Les deux ne se montrent jamais en même temps.
 *
 * ## Une seule alerte dans le volet, et jamais après coup
 *
 * « Repos terminé » ne vaut que jusqu'à ce qu'on revienne à la séance. Elle se
 * retire donc au retour dans l'app, au départ du repos suivant et à l'arrêt du
 * repos. Et comme la boucle JS peut manquer ces moments (app tuée), toutes
 * portent le **même identifiant** : Android remplace alors l'ancienne au lieu
 * d'en empiler une par série.
 *
 * ## Les notifications se coupent, le repos non
 *
 * Le réglage `notifications` éteint les deux à la fois, l'alerte et le décompte
 * du volet : ce sont les deux moitiés du même avertissement hors de l'app. La
 * barre de repos et la vibration au premier plan ne passent pas par une
 * notification, elles restent. Coupé, le réglage évite aussi de demander la
 * permission Android : on ne demande pas le droit de faire ce qu'on ne fera pas.
 */

import * as Notifications from 'expo-notifications';
import { useSyncExternalStore } from 'react';
import { AppState, Platform, Vibration, type NativeEventSubscription } from 'react-native';

import { getPreferences, patchPreferences } from '@/db';

import { hideRestCountdown, showRestCountdown } from './countdown';
import type { SessionExercise } from './program';

/** Le pas d'ajustement, en secondes. « + 15 s / - 15 s », mot pour mot du ticket. */
export const REST_STEP = 15;

/**
 * Bornes d'un repos. Le plancher est le pas lui-même : en dessous, le décompte
 * n'a plus le temps d'être lu. Le plafond est l'heure — au-delà, ce n'est plus un
 * repos entre deux séries, c'est un rappel, et l'app n'en fait pas.
 */
const REST_MIN = REST_STEP;
const REST_MAX = 3_600;

/**
 * Au-delà de ce retard, on ne vibre plus à l'échéance.
 *
 * Le cas : l'app était en arrière-plan, sa boucle JS suspendue, la notification a
 * déjà averti. Au retour au premier plan le premier tick découvre un repos fini
 * depuis longtemps — vibrer là serait un contretemps, l'information est vieille.
 */
const VIBRATE_GRACE_MS = 2_000;

/** Deux impulsions courtes, séparées : ça se distingue d'un message reçu. */
const VIBRATION_PATTERN = [0, 250, 150, 250];

/**
 * Les deux canaux Android, et pourquoi ils sont deux.
 *
 * Un canal de notification Android est **figé après sa création** : seuls son nom
 * et sa description restent modifiables, jamais sa vibration. Une préférence
 * « vibration » à un seul canal n'aurait donc plus aucun effet dès la deuxième
 * ouverture de l'app. On crée les deux, et c'est la notification qui choisit le
 * sien au moment d'être programmée.
 */
const CHANNEL_VIBRATE = 'rest';
const CHANNEL_SILENT = 'rest-silent';

/**
 * Le canal du décompte en arrière-plan. Importance « par défaut » et non
 * « basse » : une notification basse est rangée parmi les silencieuses, que bien
 * des écrans de verrouillage masquent — or c'est là qu'on la cherche, entre deux
 * séries. Elle ne sonne pas pour autant : le canal n'a ni son ni vibration, et
 * la notification est postée silencieuse.
 */
const CHANNEL_COUNTDOWN = 'rest-countdown';

/** Ce qui distingue une notification de repos des autres. Il n'y en a pas d'autres, pour l'instant. */
const REST_NOTIFICATION_KIND = 'rest';

/** L'identifiant de toutes les fins de repos : la nouvelle remplace la précédente. */
const REST_NOTIFICATION_ID = 'rest-over';

/** Le repos en cours, tel que l'écran le peint. */
export interface RestState {
  /** Durée totale, ajustements compris. Sert la barre de progression, pas le calcul. */
  totalSeconds: number;
  /** L'échéance, en millisecondes epoch. La seule vérité du décompte. */
  endsAt: number;
  /** Secondes restantes, planchées à zéro. Zéro = repos terminé, la barre le dit. */
  remaining: number;
  /** L'exercice d'où vient ce repos. Affiché pour qu'on sache de quoi on se repose. */
  exerciseName: string | null;
}

let state: RestState | null = null;
let ticker: ReturnType<typeof setInterval> | null = null;
let appState: NativeEventSubscription | null = null;

const listeners = new Set<() => void>();

function publish(next: RestState | null): void {
  state = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

/** L'instantané du repos. `null` quand il n'y en a pas. */
export function getRest(): RestState | null {
  return state;
}

/**
 * Le repos en cours, en lecture vive.
 *
 * Le tick vit dans le magasin et non dans le hook : deux écrans montés en même
 * temps (la séance et sa feuille) partagent le même intervalle, et le décompte ne
 * se dédouble pas.
 */
export function useRestTimer(): RestState | null {
  return useSyncExternalStore(subscribe, getRest, getRest);
}

/**
 * Y a-t-il un repos, oui ou non — sans le décompte.
 *
 * **La différence avec `useRestTimer` est une histoire de batterie.** Le magasin
 * republie chaque seconde, et `useSyncExternalStore` re-rend son lecteur à chaque
 * publication dont l'instantané a changé. Un instantané booléen ne change qu'aux
 * **transitions** : le composant qui décide seulement de *monter* la barre de
 * repos ne se réveille donc que deux fois par série, au lieu de soixante fois par
 * minute. Le décompte, lui, se lit là où il se peint — dans `RestStrip`.
 *
 * Sans cette distinction, l'écran de séance entier se re-rendait à 1 Hz pendant
 * la moitié d'une séance d'une heure, écran allumé.
 *
 * Le magasin n'a rien de particulier à faire pour ça : il notifie comme toujours,
 * et c'est `useSyncExternalStore` qui compare l'instantané et ne re-rend que s'il
 * a bougé. Un booléen ne bouge pas soixante fois par minute.
 */
export function useRestActive(): boolean {
  return useSyncExternalStore(subscribe, isResting, isResting);
}

function isResting(): boolean {
  return state !== null;
}

/**
 * L'échéance du repos, sans le décompte. `null` quand il n'y en a pas.
 *
 * Pour qui doit réagir aux **changements** du repos (départ, ajustement, arrêt)
 * et non à chaque seconde : la montre reçoit une durée et décompte seule. Même
 * raison que `useRestActive`, l'instantané ne bouge qu'aux transitions.
 */
export function useRestEndsAt(): number | null {
  return useSyncExternalStore(subscribe, restEndsAt, restEndsAt);
}

function restEndsAt(): number | null {
  return state?.endsAt ?? null;
}

/**
 * Démarre le repos qui suit une série de cet exercice.
 *
 * **La ligne prescrite l'emporte sur le réglage.** `restSeconds` vient du
 * programme : le coach — ou soi-même au compositeur — a écrit 180 secondes sur du
 * lourd et 45 sur de l'accessoire, et une durée par défaut qui écraserait ça
 * viderait le champ de son sens. Le réglage ne sert que là où le programme se
 * tait, ce qui est le cas de la quasi-totalité des séances et de toutes les
 * séances libres.
 *
 * **Le démarrage automatique se débranche** (`autoRest`, basculé depuis la barre
 * basse). C'est la seule chose que le réglage coupe : un repos lancé à la main
 * part quand même, et celui qui court garde ses ajustements. La coupure est ici
 * plutôt que dans l'écran parce que « cocher démarre le repos » est une règle du
 * domaine, et que trois appelants la partagent.
 *
 * Rend `false` quand il n'y a rien à démarrer : un repos de zéro seconde est une
 * consigne d'enchaîner (superset), la respecter c'est ne pas afficher de barre.
 */
export function startRestAfterSet(exercise: SessionExercise): boolean {
  const preferences = getPreferences();

  if (!preferences.autoRest) {
    return false;
  }

  const prescribed = exercise.prescribed?.restSeconds ?? null;

  if (prescribed !== null && prescribed <= 0) {
    return false;
  }

  return startRest(prescribed ?? preferences.restSeconds, exercise.name);
}

/** Démarre un repos d'une durée donnée, en remplaçant celui qui court. */
export function startRest(seconds: number, exerciseName: string | null = null): boolean {
  const total = clamp(Math.round(seconds));

  if (total <= 0) {
    return false;
  }

  publish({
    totalSeconds: total,
    endsAt: Date.now() + total * 1_000,
    remaining: total,
    exerciseName,
  });

  startTicking();
  // La fin du repos précédent n'annonce plus rien, même app hors de l'écran.
  void dismissRestNotification();
  armRestNotification();

  return true;
}

/**
 * Allonge ou raccourcit le repos en cours, sans toucher au réglage par défaut.
 *
 * Deux choses distinctes : « ce repos-ci sera plus long » et « mes repos durent
 * 2 minutes ». Reporter l'ajustement d'une série sur le réglage ferait dériver le
 * défaut au fil d'une séance, sans que personne ne l'ait demandé — le réglage se
 * change dans les réglages (KL-35).
 *
 * Un ajustement qui passe sous le restant **termine** le repos, sans vibrer : on
 * regardait l'écran, on vient d'en décider, avertir n'apprendrait rien.
 */
export function adjustRest(deltaSeconds: number): boolean {
  if (state === null) {
    return false;
  }

  const remaining = remainingOf(state.endsAt) + deltaSeconds;

  if (remaining <= 0) {
    stopRest();

    return true;
  }

  const total = clamp(state.totalSeconds + deltaSeconds);

  publish({
    ...state,
    totalSeconds: total,
    endsAt: Date.now() + remaining * 1_000,
    remaining,
  });

  // Le tick a pu s'arrêter : « + 15 s » sur un repos **terminé** le relance, et
  // c'est le geste naturel quand on décide de souffler un peu plus.
  startTicking();
  armRestNotification();

  return true;
}

/** Termine le repos : « Passer », ou l'écran de séance qu'on quitte. Rien n'est averti. */
export function stopRest(): void {
  stopTicking();
  disarmRestNotification();
  void cancelRestNotification();
  void dismissRestNotification();
  hideRestCountdown();
  publish(null);
}

// --- Le tick -----------------------------------------------------------------

function startTicking(): void {
  if (ticker === null) {
    ticker = setInterval(tick, 1_000);
  }

  if (appState === null) {
    appState = AppState.addEventListener('change', (next) => {
      if (next === 'active') {
        // La barre reprend la main : le décompte du volet ferait doublon.
        hideRestCountdown();
        // Le retour au premier plan est le seul moment où l'écart peut être
        // grand : la boucle JS a été suspendue, le prochain tick naturel
        // afficherait une valeur périmée pendant une seconde entière.
        tick();
      } else if (next === 'background') {
        showCountdown();
      }
    });
  }
}

function stopTicking(): void {
  if (ticker !== null) {
    clearInterval(ticker);
    ticker = null;
  }

  appState?.remove();
  appState = null;
}

/**
 * Confie le décompte au volet, si un repos court encore.
 *
 * Le texte suit l'avertissement de fin : ce qui vient après le repos, pas
 * l'exercice d'où il vient (`upNext`, plus bas). Un repos déjà fini n'a rien à
 * décompter — l'avertissement a sonné, ou va sonner.
 */
function showCountdown(): void {
  if (state === null || remainingOf(state.endsAt) <= 0 || !getPreferences().notifications) {
    return;
  }

  showRestCountdown({
    endsAt: state.endsAt,
    title: 'Repos',
    body: upNext ? `À suivre : ${upNext}` : 'Plus rien à cocher',
    channelId: CHANNEL_COUNTDOWN,
  });
}

function tick(): void {
  if (state === null) {
    stopTicking();

    return;
  }

  const remaining = remainingOf(state.endsAt);

  if (remaining > 0) {
    if (remaining !== state.remaining) {
      publish({ ...state, remaining });
    }

    return;
  }

  // Fini. La barre reste, à zéro : elle disparaîtra au prochain repos ou d'un
  // appui. Un affichage qui s'évapore pile au moment où on rattrape le téléphone
  // laisserait douter de ce qui s'est passé.
  const late = Date.now() - state.endsAt;

  stopTicking();
  publish({ ...state, remaining: 0 });

  if (late <= VIBRATE_GRACE_MS && AppState.currentState === 'active') {
    buzz();
  }
}

function remainingOf(endsAt: number): number {
  return Math.max(0, Math.ceil((endsAt - Date.now()) / 1_000));
}

function clamp(seconds: number): number {
  return Math.min(REST_MAX, Math.max(REST_MIN, seconds));
}

/**
 * La vibration de fin de repos, si elle n'est pas désactivée.
 *
 * `Vibration` du cœur de React Native plutôt qu'`expo-haptics` : le haptique est
 * un retour tactile sous le doigt, calibré pour être discret. Ici le téléphone
 * est posé sur le banc ou dans une poche, et l'information doit traverser un
 * survêtement.
 */
function buzz(): void {
  if (getPreferences().vibrate) {
    Vibration.vibrate(VIBRATION_PATTERN);
  }
}

// --- La notification ---------------------------------------------------------

/**
 * Le numéro de la demande en cours : programmer ou annuler périme la précédente.
 *
 * Une programmation attend (la permission, le pont natif) et le repos peut être
 * ajusté ou passé entre-temps. Périmée, elle s'arrête avant de programmer.
 */
let epoch = 0;

/**
 * Programmations et annulations passent **une par une**, dans l'ordre demandé.
 *
 * Elles visent toutes le même identifiant : deux opérations croisées, et
 * l'annulation de l'ancienne échéance emporterait la nouvelle. En file, la
 * dernière demande a toujours le dernier mot.
 */
let queue: Promise<void> = Promise.resolve();

function enqueue(operation: () => Promise<void>): Promise<void> {
  // Une notification qu'on ne peut ni programmer ni annuler ne doit pas faire
  // échouer un repos, ni bloquer la file : le décompte à l'écran est la
  // fonction, l'avertissement est le confort.
  queue = queue.then(operation).catch(() => {});

  return queue;
}

let appReturn: NativeEventSubscription | null = null;
let permissionAsked = false;

/**
 * Ce que la séance attend après ce repos, tel que la notification l'annonce.
 *
 * **Ce n'est pas l'exercice d'où vient le repos.** Après la dernière série d'un
 * exercice, la suivante est celle de l'exercice d'après, et dans un superset
 * c'est l'autre membre. La notification disait « Série suivante : » suivi de
 * l'exercice qu'on venait de finir, ce qui était faux une fois sur deux.
 *
 * Ce module ne sait pas lire un déroulé, et ne doit pas l'apprendre : c'est
 * l'écran de séance qui connaît la cible (`nextTarget`) et la pousse ici à chaque
 * changement. Au moment de cocher, son déroulé décrit encore la séance **avant**
 * la série : la bonne cible n'arrive qu'au rendu suivant, d'où la reprogrammation
 * quand elle change pendant un repos.
 */
let upNext: string | null = null;

/** Publie la cible suivante. `null` quand il n'y a plus rien à cocher. */
export function setRestUpNext(label: string | null): void {
  if (label === upNext) {
    return;
  }

  upNext = label;

  if (state !== null && remainingOf(state.endsAt) > 0) {
    armRestNotification();
  }
}

/**
 * Coupe ou rétablit les notifications, repos en cours compris.
 *
 * Écrire la préférence ne suffit pas : l'alerte du repos qui court est déjà chez
 * Android, qui la sonnerait quand même. On l'annule donc en coupant, et on la
 * reprogramme en rétablissant.
 */
export function setNotifications(enabled: boolean): void {
  patchPreferences({ notifications: enabled });

  if (!enabled) {
    disarmRestNotification();
    void cancelRestNotification();
    void dismissRestNotification();
    hideRestCountdown();
  } else if (state !== null && remainingOf(state.endsAt) > 0) {
    armRestNotification();
  }
}

/**
 * Prépare les notifications de repos. À appeler **une fois**, au démarrage.
 *
 * Quatre choses, dans cet ordre : le gestionnaire global qui tait la bannière
 * quand l'app est au premier plan, l'écoute du retour dans l'app qui retire
 * l'alerte affichée, les canaux Android, et la purge de ce qui resterait
 * programmé ou affiché. Cette purge est ce qui rend « le repos ne se persiste pas »
 * cohérent : l'app relancée n'a plus de décompte à l'écran, une notification qui
 * sonnerait quand même annoncerait la fin de quelque chose d'invisible.
 */
export async function initRestNotifications(): Promise<void> {
  Notifications.setNotificationHandler({
    handleNotification: async (notification) => {
      const rest = notification.request.content.data?.kind === REST_NOTIFICATION_KIND;
      const foregrounded = AppState.currentState === 'active';
      // Une notification de repos reçue au premier plan est redondante : la barre
      // de repos est déjà à l'écran et la vibration part du tick.
      const show = !(rest && foregrounded);

      return {
        shouldShowBanner: show,
        shouldShowList: show,
        shouldPlaySound: show,
        shouldSetBadge: false,
      };
    },
  });

  // Distincte de l'écoute du tick, qui s'arrête avec le repos : l'alerte, elle,
  // n'existe qu'une fois le repos fini.
  appReturn?.remove();
  appReturn = AppState.addEventListener('change', (next) => {
    if (next === 'active') {
      void dismissRestNotification();
    }
  });

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_VIBRATE, {
      name: 'Fin de repos',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: VIBRATION_PATTERN,
      enableVibrate: true,
    });
    await Notifications.setNotificationChannelAsync(CHANNEL_SILENT, {
      name: 'Fin de repos (sans vibration)',
      importance: Notifications.AndroidImportance.HIGH,
      enableVibrate: false,
    });
    await Notifications.setNotificationChannelAsync(CHANNEL_COUNTDOWN, {
      name: 'Repos en cours',
      description: 'Le décompte du repos, quand l’app n’est plus à l’écran.',
      importance: Notifications.AndroidImportance.DEFAULT,
      sound: null,
      enableVibrate: false,
      showBadge: false,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    });
  }

  // Même logique que la purge ci-dessous : une app relancée n'a plus de repos,
  // un décompte resté dans le volet compterait vers rien.
  hideRestCountdown();

  // Tout, et pas seulement « la nôtre » : au démarrage il n'y a pas d'identifiant
  // en mémoire à annuler, et l'app ne programme rien d'autre que des fins de
  // repos (le décompte du volet n'est pas programmé, il est posté, et vient
  // d'être retiré). Le jour où elle en programmera, ce balai devra se
  // restreindre. Les alertes déjà affichées partent aussi, y compris celles
  // d'une version qui leur donnait un identifiant chacune.
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    await Notifications.dismissAllNotificationsAsync();
  } catch {
    // Rien à purger, ou permission refusée : dans les deux cas il n'y a rien à
    // faire, et le démarrage de l'app ne doit pas s'arrêter là-dessus.
  }
}

/**
 * Le délai avant qu'un changement d'échéance parte au système.
 *
 * « + 15 s » se tape en rafale : quatre appuis pour une minute de plus, c'est un
 * geste normal et c'étaient quatre annulations plus quatre programmations
 * d'alarme, chacune un aller-retour dans le pont natif puis un réveil planifié
 * chez `AlarmManager`. Une seule suffit — celle qui reste après le dernier appui.
 *
 * Une demi-seconde ne se voit nulle part sur une échéance qui se compte en
 * minutes, et l'affichage, lui, n'attend pas : la barre suit le doigt, c'est le
 * magasin qui la peint.
 */
const NOTIFICATION_DEBOUNCE_MS = 500;

let armed: ReturnType<typeof setTimeout> | null = null;

/**
 * Demande que l'avertissement soit (re)programmé sur l'échéance **courante**.
 *
 * Ne prend ni durée ni libellé : `state.endsAt` et `upNext` se lisent au moment
 * de programmer, ce qui est la seule façon d'être juste après une attente. Une
 * échéance déjà passée, ou un repos terminé entre-temps, ne programme rien.
 */
function armRestNotification(): void {
  disarmRestNotification();

  armed = setTimeout(() => {
    armed = null;

    // Lu ici et pas à l'appel, pour la même raison que le reste : une rafale de
    // « + 15 s » ne vaut qu'une lecture.
    if (getPreferences().notifications) {
      void scheduleRestNotification();
    }
  }, NOTIFICATION_DEBOUNCE_MS);
}

function disarmRestNotification(): void {
  if (armed !== null) {
    clearTimeout(armed);
    armed = null;
  }
}

/**
 * Programme l'avertissement de fin de repos, et annule le précédent.
 *
 * La permission se demande **ici**, à la première programmation, et une seule
 * fois : c'est le moment où elle sert, et le contexte est lisible sans écran
 * d'explication — on vient de cocher une série, l'app propose de prévenir quand
 * le repos est fini. Un refus ne casse rien : le décompte et la vibration au
 * premier plan ne demandent aucune permission.
 *
 * **L'heure n'est juste qu'avec une alarme exacte.** `expo-notifications` ne
 * programme une alarme exacte que si `canScheduleExactAlarms()` répond oui ;
 * sinon il retombe sur une alarme inexacte, qu'Android en Doze (écran éteint,
 * téléphone posé sur le banc) repousse de plusieurs minutes, voire au-delà de la
 * série suivante. Depuis Android 14 `SCHEDULE_EXACT_ALARM` n'est plus accordée
 * d'office : c'est `USE_EXACT_ALARM` (`app.json`) qui l'est, et que le Play Store
 * réserve aux minuteurs — ce qu'est ce repos, et l'app n'y est pas distribuée.
 */
function scheduleRestNotification(): Promise<void> {
  const mine = ++epoch;

  return enqueue(async () => {
    if (mine !== epoch) {
      return;
    }

    // L'ancienne échéance tombe d'abord : si la nouvelle ne peut pas se
    // programmer, mieux vaut se taire que sonner à la mauvaise heure. Un échec
    // ici n'empêche rien : programmer sous le même identifiant remplace.
    await Notifications.cancelScheduledNotificationAsync(REST_NOTIFICATION_ID).catch(() => {});

    if (!(await allowedToNotify()) || mine !== epoch) {
      return;
    }

    const seconds = state === null ? 0 : remainingOf(state.endsAt);

    if (seconds <= 0) {
      return;
    }

    await Notifications.scheduleNotificationAsync({
      identifier: REST_NOTIFICATION_ID,
      content: {
        title: 'Repos terminé',
        body: upNext ? `À suivre : ${upNext}` : 'Plus rien à cocher, la séance peut se clôturer.',
        data: { kind: REST_NOTIFICATION_KIND },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds,
        channelId: getPreferences().vibrate ? CHANNEL_VIBRATE : CHANNEL_SILENT,
      },
    });
  });
}

/** Annule l'avertissement **à venir**, programmation en vol comprise. */
function cancelRestNotification(): Promise<void> {
  epoch++;

  return enqueue(() => Notifications.cancelScheduledNotificationAsync(REST_NOTIFICATION_ID));
}

/**
 * Retire l'alerte **déjà affichée**. Sans effet s'il n'y en a pas.
 *
 * Annuler ne suffit pas : `cancelScheduledNotificationAsync` ne connaît que ce
 * qui n'a pas encore sonné. Hors de la file, parce que ça ne touche pas à ce qui
 * est programmé.
 */
async function dismissRestNotification(): Promise<void> {
  try {
    await Notifications.dismissNotificationAsync(REST_NOTIFICATION_ID);
  } catch {
    // Rien à retirer : il n'y a rien à faire.
  }
}

/**
 * La permission, demandée au plus une fois par lancement — et **relue** au plus
 * une fois aussi.
 *
 * `getPermissionsAsync()` est un aller-retour dans le pont natif, et il partait à
 * chaque programmation : une par série, une par ajustement, soit bien plus de
 * cent sur une séance d'une heure. Une permission accordée ne se retire pas toute
 * seule, elle se retire dans les réglages du système — donc en quittant l'app.
 *
 * Le cas du retrait en cours de route n'est pas oublié, il est **absorbé** :
 * `scheduleNotificationAsync` échouera, et `enqueue` dit déjà quoi faire —
 * l'avertissement est le confort, le décompte à l'écran est la fonction. Seul le
 * verdict **positif** se met en cache : un refus doit rester interrogeable, sans
 * quoi accorder la permission depuis les réglages système ne servirait à rien
 * jusqu'au prochain lancement.
 */
let permissionGranted = false;

async function allowedToNotify(): Promise<boolean> {
  if (permissionGranted) {
    return true;
  }

  try {
    const current = await Notifications.getPermissionsAsync();

    if (current.granted) {
      permissionGranted = true;

      return true;
    }

    if (permissionAsked || !current.canAskAgain) {
      return false;
    }

    permissionAsked = true;
    permissionGranted = (await Notifications.requestPermissionsAsync()).granted;

    return permissionGranted;
  } catch {
    return false;
  }
}
