/**
 * Le lien avec la montre Garmin : la face JS de `modules/garmin-link`.
 *
 * Le module natif est **facultatif** (`requireOptionalNativeModule`), comme
 * `countdown.ts` : il n'existe ni sous Jest, ni dans le rendu web, ni dans un
 * dev client compilé avant lui. Dans les trois cas l'écran de séance tourne
 * exactement comme avant, sans montre.
 *
 * Ce fichier ne décide rien : `watch.ts` tient le protocole (quoi envoyer,
 * quand cocher). Ici on démarre, on envoie, on écoute.
 */

import { requireOptionalNativeModule } from 'expo';

/** Ce que rend `addListener` : de quoi se désabonner. */
interface Subscription {
  remove(): void;
}

/** Ce que la montre envoie, tel que reçu. Validé par `watch.ts`, pas ici. */
export type WatchInbound = Record<string, unknown>;

/**
 * L'état du lien. `unavailable` porte la raison du SDK dans `detail`
 * (`GCM_NOT_INSTALLED` : pas d'appli Garmin Connect) ; `connected` et
 * `disconnected` portent le nom de la montre.
 */
export interface WatchStatus {
  state: 'unavailable' | 'no-device' | 'connected' | 'disconnected';
  detail: string | null;
}

interface GarminLinkModule {
  start(appId: string, simulator: boolean): void;
  stop(): void;
  send(message: Record<string, string | number | null>): boolean;
  addListener(event: 'message', listener: (message: WatchInbound) => void): Subscription;
  addListener(event: 'status', listener: (status: WatchStatus) => void): Subscription;
}

const native = requireOptionalNativeModule<GarminLinkModule>('GarminLink');

/** Le module natif est-il là ? Sinon, rien de ce fichier ne fait quoi que ce soit. */
export function hasGarminLink(): boolean {
  return native !== null;
}

/**
 * Démarre le lien. `simulator` le fait parler au simulateur Connect IQ du Mac
 * (par `adb forward tcp:7381 tcp:7381`) au lieu de la vraie montre.
 */
export function startGarminLink(appId: string, simulator: boolean): void {
  try {
    native?.start(appId, simulator);
  } catch {
    // Pas de montre, c'est tout : la séance continue sans.
  }
}

export function stopGarminLink(): void {
  try {
    native?.stop();
  } catch {
    // Contexte natif parti : il n'y a plus rien à arrêter.
  }
}

/** Envoie un message à la montre. Rend `false` s'il n'est pas parti. */
export function sendToWatch(message: Record<string, string | number | null>): boolean {
  try {
    return native?.send(message) ?? false;
  } catch {
    return false;
  }
}

/** Écoute la montre. Rend de quoi se désabonner ; sans module, ne fait rien. */
export function onWatchMessage(listener: (message: WatchInbound) => void): () => void {
  const subscription = native?.addListener('message', listener);

  return () => subscription?.remove();
}

export function onWatchStatus(listener: (status: WatchStatus) => void): () => void {
  const subscription = native?.addListener('status', listener);

  return () => subscription?.remove();
}
