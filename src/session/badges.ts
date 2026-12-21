import { asc, eq, inArray, isNull } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useMemo } from 'react';

import {
  BADGE_SHELF_ID,
  badgeCelebration,
  badgeShelf,
  db,
  nowIso,
  type BadgeShelf,
  type BadgeUnlock,
} from '@/db';

/**
 * Les badges (#145), côté domaine : ce que l'écran de déblocage doit jouer, et
 * la vitrine telle que la dernière synchro l'a laissée.
 *
 * Rien ici ne parle au serveur : la file est remplie par la synchro (`@/sync`,
 * réponse du `PUT`), et le serveur a déjà marqué ces badges célébrés en les
 * rendant. Les avoir joués est un fait purement local.
 */

export interface PendingUnlock {
  id: number;
  badge: BadgeUnlock;
}

/**
 * Les déblocages pas encore joués, dans l'ordre d'arrivée. Un palier qui a
 * sauté deux niveaux dans la même réponse n'est joué qu'au plus haut : le
 * serveur n'en rend déjà qu'un, ceci couvre deux réponses qui se suivent avant
 * que l'écran ait pu s'ouvrir.
 */
export function usePendingUnlocks(): PendingUnlock[] {
  const { data } = useLiveQuery(
    db
      .select({ id: badgeCelebration.id, payload: badgeCelebration.payload })
      .from(badgeCelebration)
      .where(isNull(badgeCelebration.shownAt))
      .orderBy(asc(badgeCelebration.id)),
  );

  return useMemo(
    () => highestPerBadge(data.map((row) => ({ id: row.id, badge: row.payload }))),
    [data],
  );
}

export function highestPerBadge(unlocks: PendingUnlock[]): PendingUnlock[] {
  const top = new Map<string, PendingUnlock>();

  for (const unlock of unlocks) {
    const known = top.get(unlock.badge.key);
    if (known === undefined || unlock.badge.level > known.badge.level) {
      top.set(unlock.badge.key, unlock);
    }
  }

  return unlocks.filter((unlock) => top.get(unlock.badge.key) === unlock);
}

/**
 * Joués : ils ne reviennent plus. Les autres niveaux du même badge partent avec
 * le plus haut, qui seul a été montré.
 */
export function markUnlocksShown(ids: number[]): void {
  if (ids.length === 0) {
    return;
  }

  db.transaction((tx) => {
    const keys = tx
      .select({ key: badgeCelebration.badgeKey })
      .from(badgeCelebration)
      .where(inArray(badgeCelebration.id, ids))
      .all()
      .map((row) => row.key);

    if (keys.length === 0) {
      return;
    }

    tx.update(badgeCelebration)
      .set({ shownAt: nowIso() })
      .where(inArray(badgeCelebration.badgeKey, keys))
      .run();
  });
}

/**
 * La vitrine de la dernière synchro : `undefined` le temps de la première
 * lecture, `null` tant qu'aucune synchro ne l'a apportée. Les confondre faisait
 * passer l'écran par « Pas encore de badges ici » à chaque ouverture.
 */
export function useBadgeShelf(): BadgeShelf | null | undefined {
  const { data, updatedAt } = useLiveQuery(
    db
      .select({ payload: badgeShelf.payload })
      .from(badgeShelf)
      .where(eq(badgeShelf.id, BADGE_SHELF_ID)),
  );

  return updatedAt === undefined ? undefined : (data[0]?.payload ?? null);
}
