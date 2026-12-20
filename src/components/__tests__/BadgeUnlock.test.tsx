/**
 * L'écran de déblocage (#145), vérifié au rendu : ce qu'il annonce, et le seul
 * geste qu'il offre. Le mouvement ne se teste pas ici, il se regarde.
 */

import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { BadgeUnlock } from '@/components';
import type { BadgeUnlock as Unlock } from '@/db';

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

const badge = (over: Partial<Unlock> = {}): Unlock => ({
  key: 'assidu',
  family: 'tier',
  name: 'Assidu',
  description: 'Séances',
  level: 3,
  levelLabel: 'Or · 100 séances',
  secret: false,
  awardedAt: '2026-12-20T18:00:00+00:00',
  svg: null,
  next: { level: 4, label: 'Légende · 250 séances', progress: 0.4 },
  ...over,
});

async function show(unlock: Unlock, onContinue = jest.fn()) {
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <BadgeUnlock badge={unlock} onContinue={onContinue} reduced />
    </SafeAreaProvider>,
  );

  return onContinue;
}

describe('BadgeUnlock', () => {
  it('annonce le badge, son niveau et le suivant', async () => {
    await show(badge());

    expect(screen.getByText('Nouveau badge')).toBeTruthy();
    expect(screen.getByLabelText('Assidu')).toBeTruthy();
    expect(screen.getByText('Niveau or · 100 séances')).toBeTruthy();
    expect(screen.getByText('Légende · 250 séances')).toBeTruthy();
  });

  it('dit qu’un secret vient d’être trouvé, et nomme la ligue d’un titre', async () => {
    await show(badge({ secret: true, family: 'event', next: null, levelLabel: null }));
    expect(screen.getByText('Secret découvert')).toBeTruthy();

    await show(badge({ family: 'title', league: 'Kadens Bêta', levelLabel: '140 kg', next: null }));
    expect(screen.getByText('Nouveau titre')).toBeTruthy();
    expect(screen.getByText('Kadens Bêta')).toBeTruthy();
  });

  it('passe à la suite sur « Continuer »', async () => {
    const onContinue = await show(badge());

    await fireEvent.press(screen.getByRole('button', { name: 'Continuer' }));

    expect(onContinue).toHaveBeenCalledTimes(1);
  });
});
