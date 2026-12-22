/** L'annonce du KondenC (#142) : ce que le pull en garde, et quand elle se tait. */

import type { KondencInvite } from '@/db';
import { resetDatabase } from '@/test/database';
import { seedBootstrap } from '@/test/fixtures';
import { signIn } from '@/test/session';

import { kondencOn, kondencQuery } from '../kondenc';

const INVITE: KondencInvite = {
  year: 2026,
  ongoing: true,
  beta: true,
  until: '2027-01-31',
  url: 'https://kadens.test/kondenc',
};

function stored() {
  return kondencQuery().all()[0]?.kondenc ?? null;
}

beforeEach(async () => {
  resetDatabase();
  await signIn();
});

it('garde l’annonce, et l’efface quand le serveur n’en a plus', () => {
  seedBootstrap({ kondenc: INVITE });
  expect(stored()).toEqual(INVITE);

  seedBootstrap({ kondenc: null });
  expect(stored()).toBeNull();
});

it('ne touche à rien quand le serveur ne connaît pas la clé', () => {
  seedBootstrap({ kondenc: INVITE });
  seedBootstrap();

  expect(stored()).toEqual(INVITE);
});

it('se tait passé le dernier jour, même sans nouveau pull', () => {
  expect(kondencOn(INVITE, '2027-01-31')).toEqual(INVITE);
  expect(kondencOn(INVITE, '2027-02-01')).toBeNull();
  expect(kondencOn(null, '2026-12-20')).toBeNull();
});

it('n’ouvre qu’une adresse web', () => {
  expect(kondencOn({ ...INVITE, url: 'intent://kondenc' }, '2026-12-20')).toBeNull();
});
