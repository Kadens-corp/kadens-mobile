/**
 * L'annonce du KondenC (#142) telle que le téléphone peut la montrer.
 *
 * Le serveur a déjà décidé de qui la voit. Ce module ne retire que ce qu'il ne
 * peut pas savoir : le dernier pull peut dater d'avant la fermeture de la page.
 */

import { eq } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { db, SYNC_STATE_ID, syncState, type KondencInvite } from '@/db';

/** Une seule colonne, plutôt que la ligne que chaque push republie. */
export function kondencQuery() {
  return db
    .select({ kondenc: syncState.kondenc })
    .from(syncState)
    .where(eq(syncState.id, SYNC_STATE_ID))
    .limit(1);
}

/** L'annonce à montrer ce jour-là, ou `null`. Une adresse qui n'est pas du web ne s'ouvre pas. */
export function kondencOn(
  invite: KondencInvite | null | undefined,
  today: string,
): KondencInvite | null {
  return invite && today <= invite.until && /^https?:\/\//.test(invite.url) ? invite : null;
}

export function useKondencInvite(today: string): KondencInvite | null {
  const { data } = useLiveQuery(kondencQuery());

  return kondencOn(data[0]?.kondenc, today);
}
