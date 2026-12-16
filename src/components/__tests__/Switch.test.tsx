/**
 * L'interrupteur des réglages, vérifié au rendu.
 *
 * Trois choses s'y jouent et ne se voient pas à l'œil : TalkBack doit entendre
 * un interrupteur et son état (pas un bouton dont l'état serait caché dans le
 * libellé), toute la ligne doit répondre au doigt, et elle doit tenir le
 * plancher tactile alors que le curseur dessiné fait 26 points.
 */

import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { Switch } from '@/components';
import { layout } from '@/theme';

describe('Switch', () => {
  it('s’annonce comme un interrupteur, avec son état', async () => {
    const view = await render(
      <Switch label="Vibration" value={false} onValueChange={() => {}} testID="vibrate" />,
    );

    const row = screen.getByTestId('vibrate');

    expect(row.props.accessibilityRole).toBe('switch');
    expect(row.props.accessibilityLabel).toBe('Vibration');
    expect(row.props.accessibilityState).toEqual({ checked: false });

    await view.rerender(
      <Switch label="Vibration" value onValueChange={() => {}} testID="vibrate" />,
    );

    expect(screen.getByTestId('vibrate').props.accessibilityState).toEqual({ checked: true });
  });

  it('bascule vers l’état inverse quand on touche la ligne', async () => {
    const onValueChange = jest.fn();

    await render(<Switch label="Vibration" value onValueChange={onValueChange} testID="vibrate" />);
    await fireEvent.press(screen.getByTestId('vibrate'));

    expect(onValueChange).toHaveBeenCalledWith(false);
  });

  it('tient le plancher tactile sur toute la ligne', async () => {
    await render(
      <Switch label="Vibration" value={false} onValueChange={() => {}} testID="vibrate" />,
    );

    const style = StyleSheet.flatten(screen.getByTestId('vibrate').props.style);

    expect(style.minHeight).toBeGreaterThanOrEqual(layout.touchTarget);
  });
});
