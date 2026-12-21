/**
 * L'écran de déblocage (#145), vérifié au rendu : ce qu'il annonce, et le seul
 * geste qu'il offre. Le mouvement ne se teste pas ici, il se regarde.
 */

import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { Dimensions, StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { BadgeUnlock } from '@/components';
import type { BadgeUnlock as Unlock } from '@/db';

import { fitNameSize, NAME_SIZE } from '../badgeName';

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

  it('ramène un nom trop large à la taille où il tient sur une ligne', async () => {
    await show(badge({ name: 'Club des 100' }));
    const width = 900;

    await fireEvent(
      screen.getByTestId('badge-name-probe', { includeHiddenElements: true }),
      'layout',
      {
        nativeEvent: { layout: { x: 0, y: 0, width, height: 60 } },
      },
    );

    const row = screen.getByLabelText('Club des 100');
    const { fontSize } = StyleSheet.flatten(within(row).getByText('L').props.style);
    const { width: screenWidth } = Dimensions.get('window');
    expect(StyleSheet.flatten(row.props.style).flexWrap).toBe('nowrap');
    expect((width * fontSize) / NAME_SIZE).toBeLessThanOrEqual(screenWidth - 116);
  });

  it('lance le son 0,8 s avant l’impact, là où le fichier l’attend', async () => {
    jest.useFakeTimers();

    try {
      const onSound = jest.fn();
      const onImpact = jest.fn();
      const scene = await render(
        <SafeAreaProvider initialMetrics={metrics}>
          <BadgeUnlock
            badge={badge()}
            onContinue={jest.fn()}
            onSound={onSound}
            onImpact={onImpact}
          />
        </SafeAreaProvider>,
      );

      await act(async () => jest.advanceTimersByTime(400));
      expect(onSound).toHaveBeenCalledTimes(1);
      expect(onImpact).not.toHaveBeenCalled();

      await act(async () => jest.advanceTimersByTime(800));
      expect(onSound).toHaveBeenCalledTimes(1);
      expect(onImpact).toHaveBeenCalledTimes(1);

      await scene.unmount();
    } finally {
      jest.useRealTimers();
    }
  });

  it('passe à la suite sur « Continuer »', async () => {
    const onContinue = await show(badge());

    await fireEvent.press(screen.getByRole('button', { name: 'Continuer' }));

    expect(onContinue).toHaveBeenCalledTimes(1);
  });
});

describe('fitNameSize', () => {
  it('garde la pleine taille quand le nom tient', () => {
    expect(fitNameSize({ available: 244, letters: 4, measured: 100, pixel: 0.5 })).toBe(NAME_SIZE);
  });

  // Du plus court au plus long que la base accepte (80 caractères), lettres larges comprises.
  it.each([12, 19, 27, 80])('tient sur une ligne avec %i lettres', (letters) => {
    for (const available of [204, 244, 296]) {
      const measured = letters * NAME_SIZE * 0.7;
      const size = fitNameSize({ available, letters, measured, pixel: 1 / 3 });

      expect((measured * size) / NAME_SIZE + letters / 3).toBeLessThanOrEqual(available);
    }
  });
});
