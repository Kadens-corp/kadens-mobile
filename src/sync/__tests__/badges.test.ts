import { eq } from 'drizzle-orm';

import { badgeCelebration, badgeShelf, BADGE_SHELF_ID, db, type BadgeUnlock } from '@/db';
import { markUnlocksShown } from '@/session';
import { callsTo, stubFetch } from '@/test/http';

import { resetDatabase } from '@/test/database';
import { signIn } from '@/test/session';

import { queueUnlocks, refreshBadgeShelf } from '../badges';
import { pushPending } from '../push';
import { enqueueSchedulePut } from '../queue';
import { scheduledWorkout as scheduledWorkoutPayload, seedBootstrap } from '@/test/fixtures';

const unlock = (key: string, level: number): BadgeUnlock => ({
  key,
  family: 'tier',
  name: key,
  description: 'Séances',
  level,
  levelLabel: null,
  secret: false,
  awardedAt: '2026-12-20T18:00:00+00:00',
  svg: null,
  next: null,
});

beforeEach(async () => {
  resetDatabase();
  await signIn();
});

describe('la file des déblocages', () => {
  it('ne garde qu’une ligne par badge et par niveau, même rejouée', () => {
    queueUnlocks([unlock('assidu', 1)]);
    queueUnlocks([unlock('assidu', 1), unlock('assidu', 2)]);

    expect(db.select().from(badgeCelebration).all()).toHaveLength(2);
  });

  it('joue le plus haut niveau et emporte les autres avec lui', () => {
    queueUnlocks([unlock('assidu', 1), unlock('assidu', 2)]);
    const top = db.select().from(badgeCelebration).where(eq(badgeCelebration.level, 2)).get();

    markUnlocksShown([top!.id]);

    const pending = db
      .select()
      .from(badgeCelebration)
      .all()
      .filter((row) => row.shownAt === null);
    expect(pending).toHaveLength(0);
  });
});

describe('la réponse du PUT', () => {
  it('range les badges gagnés pour l’écran de déblocage', async () => {
    const uuid = '01890000-0000-7000-8000-0000000000b1';
    seedBootstrap({ schedule: [scheduledWorkoutPayload(uuid)] });
    enqueueSchedulePut(uuid);
    stubFetch({
      [`PUT /api/schedule/${uuid}`]: () => ({
        status: 200,
        body: { ...scheduledWorkoutPayload(uuid), badges: [unlock('assidu', 1)] },
      }),
    });

    await pushPending();

    const rows = db.select().from(badgeCelebration).all();
    expect(rows.map((row) => row.badgeKey)).toEqual(['assidu']);
  });
});

describe('la vitrine', () => {
  it('renvoie son empreinte et garde sa copie sur un 304', async () => {
    stubFetch({
      'GET /api/badges': () => ({
        status: 200,
        body: { enabled: true, earned: [] },
        headers: { ETag: '"v1"' },
      }),
    });
    await refreshBadgeShelf();

    stubFetch({ 'GET /api/badges': () => ({ status: 304 }) });
    await refreshBadgeShelf();

    const row = db.select().from(badgeShelf).where(eq(badgeShelf.id, BADGE_SHELF_ID)).get();
    expect(row?.etag).toBe('"v1"');
    expect(row?.payload.enabled).toBe(true);
  });

  it('ne fait jamais échouer la synchro', async () => {
    stubFetch({ 'GET /api/badges': () => ({ status: 500 }) });

    await expect(refreshBadgeShelf()).resolves.toBeUndefined();
    expect(callsTo('GET', '/api/badges')).toHaveLength(1);
  });
});
