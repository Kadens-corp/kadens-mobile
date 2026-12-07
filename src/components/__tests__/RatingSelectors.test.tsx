/**
 * Les échelles du ressenti, vérifiées au rendu : les bonhommes de la forme
 * (`FeelingSelector`), l'escalier de la difficulté (`EffortSelector`) et la barre
 * d'un exercice (`EffortBar`).
 *
 * Trois promesses à tenir pour la main qui les remplit en fin de séance : une
 * cible par cran ; le cran choisi se dit en toutes lettres, pas seulement en
 * couleur ; et TalkBack annonce chaque cran avec sa valeur, son maximum et son
 * libellé, en radio cochée ou non.
 */

import { fireEvent, render, screen } from '@testing-library/react-native';
import { State } from 'react-native-gesture-handler';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';

import { EffortBar, EffortSelector, FeelingSelector } from '@/components';
import { effortLabel, feelingLabel } from '@/session';

describe('FeelingSelector', () => {
  it('rend un bonhomme par cran et dit ce que vaut chacun', async () => {
    await render(
      <FeelingSelector
        testID="feeling"
        label="Comment tu t’es senti ?"
        value={null}
        onChange={jest.fn()}
        describe={feelingLabel}
        ends={['Très faible', 'Très en forme']}
      />,
    );

    for (let level = 1; level <= 5; level += 1) {
      expect(screen.getByTestId(`feeling-${level}`)).toBeTruthy();
    }
    expect(screen.getByLabelText('4 sur 5, En forme')).toBeTruthy();
    // Rien de choisi : les bornes tiennent la place du libellé.
    expect(screen.getByText('Très faible')).toBeTruthy();
    expect(screen.getByText('Très en forme')).toBeTruthy();
  });

  it('remonte le cran tapé et écrit celui qui est retenu', async () => {
    const onChange = jest.fn();
    await render(
      <FeelingSelector
        testID="feeling"
        label="Comment tu t’es senti ?"
        value={4}
        onChange={onChange}
        describe={feelingLabel}
      />,
    );

    expect(screen.getByText('4 · En forme')).toBeTruthy();
    expect(screen.getByTestId('feeling-4').props.accessibilityState).toEqual({ checked: true });
    expect(screen.getByTestId('feeling-2').props.accessibilityState).toEqual({ checked: false });

    await fireEvent.press(screen.getByTestId('feeling-1'));

    expect(onChange).toHaveBeenCalledWith(1);
  });
});

describe('EffortSelector', () => {
  it('rend dix marches, chacune annoncée avec son palier', async () => {
    await render(
      <EffortSelector
        testID="effort"
        label="À quel point c’était dur ?"
        value={null}
        onChange={jest.fn()}
        describe={effortLabel}
        ends={['Très léger', 'Maximal']}
      />,
    );

    for (let step = 1; step <= 10; step += 1) {
      expect(screen.getByTestId(`effort-${step}`)).toBeTruthy();
    }
    expect(screen.getByLabelText('7 sur 10, Difficile')).toBeTruthy();
    // Rien de choisi : un tiret à la place du chiffre, pas de palier.
    expect(screen.getByText('—')).toBeTruthy();
    expect(screen.queryByText('Difficile')).toBeNull();
  });

  it('écrit le chiffre et le palier retenus, et remonte la marche tapée', async () => {
    const onChange = jest.fn();
    await render(
      <EffortSelector
        testID="effort"
        label="À quel point c’était dur ?"
        value={7}
        onChange={onChange}
        describe={effortLabel}
        ends={['Très léger', 'Maximal']}
      />,
    );

    expect(screen.getByText('Difficile')).toBeTruthy();
    expect(screen.getByTestId('effort-7').props.accessibilityState).toEqual({ checked: true });
    expect(screen.getByTestId('effort-3').props.accessibilityState).toEqual({ checked: false });

    await fireEvent.press(screen.getByTestId('effort-9'));

    expect(onChange).toHaveBeenCalledWith(9);
  });
});

describe('EffortBar', () => {
  async function renderBar(value: number | null) {
    const onChange = jest.fn();
    await render(
      <EffortBar
        testID="bar"
        label="Cable crunch"
        value={value}
        onChange={onChange}
        describe={effortLabel}
      />,
    );

    return onChange;
  }

  it('part vide et pose la note d’un seul appui, bas de l’échelle compris', async () => {
    const onChange = await renderBar(null);

    expect(screen.getByText('—')).toBeTruthy();
    expect(screen.getByLabelText('Cable crunch, 4 sur 10, Modéré')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('bar-4'));

    expect(onChange).toHaveBeenCalledWith(4);
  });

  it('écrit la note retenue, et l’efface quand on la retape', async () => {
    const onChange = await renderBar(8);

    expect(screen.getByText('8/10')).toBeTruthy();
    expect(screen.getByTestId('bar-8').props.accessibilityState).toEqual({ checked: true });

    await fireEvent.press(screen.getByTestId('bar-8'));

    expect(onChange).toHaveBeenCalledWith(null);
  });

  it('suit le doigt qui glisse, et s’arrête aux bords', async () => {
    const onChange = await renderBar(5);

    await fireEvent(screen.getByTestId('bar-bar'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 320, height: 44 } },
    });
    fireGestureHandler(getByGestureTestId('bar-slide'), [
      { state: State.BEGAN, x: 150 },
      { state: State.ACTIVE, x: 150 },
      { state: State.ACTIVE, x: 200 },
      { state: State.ACTIVE, x: 400 },
      { state: State.ACTIVE, x: -20 },
      { state: State.END, x: -20 },
    ]);

    // 150 est dans le cran 5, déjà retenu : rien à dire.
    expect(onChange.mock.calls.map(([step]) => step)).toEqual([7, 10, 1]);
  });
});
