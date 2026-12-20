import { eq } from 'drizzle-orm';

import { badgeShelf as fetchBadgeShelf, type BadgeUnlockPayload } from '@/api';
import { BADGE_SHELF_ID, badgeCelebration, badgeShelf, db, nowIso } from '@/db';

/**
 * Les badges (#145), là où l'API et la base se rencontrent.
 *
 * **Le serveur décide, seul.** L'app ne recalcule aucune règle : elle range ce
 * qu'on lui dit avoir gagné et le célèbre, et elle garde une copie de la vitrine
 * pour la montrer hors ligne.
 *
 * - Les badges gagnés arrivent dans la réponse du `PUT /api/schedule/{uuid}`
 *   (`push.ts`) : ils vont dans `badge_celebration`, la file que lit l'écran de
 *   déblocage. Hors ligne, rien n'arrive, et c'est la synchro suivante qui les
 *   apporte : le déblocage se joue à ce moment-là.
 * - La vitrine (`GET /api/badges`) se relit à la fin d'un cycle réussi, avec son
 *   `ETag` : un `304` ne coûte rien et ne change rien.
 */

/**
 * Range les badges gagnés pour l'écran de déblocage. Une ligne par badge et par
 * niveau : une réponse rejouée retombe sur la même, sans refaire la fête.
 */
export function queueUnlocks(badges: BadgeUnlockPayload[]): void {
  if (badges.length === 0) {
    return;
  }

  const receivedAt = nowIso();

  db.transaction((tx) => {
    for (const badge of badges) {
      tx.insert(badgeCelebration)
        .values({ badgeKey: badge.key, level: badge.level, payload: badge, receivedAt })
        .onConflictDoNothing()
        .run();
    }
  });
}

/**
 * Relit la vitrine si elle a changé. Ne lève jamais : un badge n'a pas à faire
 * échouer une synchro, la copie locale reste valable jusqu'à la suivante.
 */
export async function refreshBadgeShelf(): Promise<void> {
  try {
    const current = db.select().from(badgeShelf).where(eq(badgeShelf.id, BADGE_SHELF_ID)).get();
    const fresh = await fetchBadgeShelf(current?.etag ?? null);

    if (fresh === null) {
      return;
    }

    const row = { etag: fresh.etag, payload: fresh.shelf, fetchedAt: nowIso() };

    db.insert(badgeShelf)
      .values({ id: BADGE_SHELF_ID, ...row })
      .onConflictDoUpdate({ target: badgeShelf.id, set: row })
      .run();
  } catch {
    // Volontairement silencieux : voir l'en-tête.
  }
}
