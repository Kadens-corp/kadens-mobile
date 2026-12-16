/**
 * La peinture d'une activité (#19).
 *
 * `deep` n'est pas un token : c'est le `color-mix()` du web, calculé ici. La
 * table de `contrast.test.ts` ne nomme que des tokens, elle ne peut donc pas le
 * voir — d'où ce test, qui tient le même plancher sur la valeur calculée. Une
 * séance manquée de l'historique écrit son nom dessus.
 */

import { activityPaint, mix } from '@/components';
import { ACTIVITY_ORDER } from '@/session';
import { AA_TEXT, contrastRatio } from '@/test/contrast';
import { sampleThemes } from '@/test/themes';

describe.each(sampleThemes())('la peinture des activités — jeu « %s »', (_name, c) => {
  it.each(ACTIVITY_ORDER)('%s se lit sur son aplat et sur son aplat foncé', (activity) => {
    const paint = activityPaint(c, activity);

    expect(contrastRatio(paint.on, paint.fill)).toBeGreaterThanOrEqual(AA_TEXT);
    expect(contrastRatio(paint.on, paint.deep)).toBeGreaterThanOrEqual(AA_TEXT);
  });

  it("retombe sur l'aplat neutre sans activité", () => {
    const paint = activityPaint(c, null);

    expect(paint.fill).toBe(c.paintNeutral);
    expect(paint.on).toBe(c.onPaintNeutral);
  });
});

describe('mix', () => {
  it('pondère chaque canal', () => {
    expect(mix('#ffffff', '#000000', 0.5)).toBe('#808080');
  });

  it('rend la première couleur telle quelle si elle ne se lit pas', () => {
    expect(mix('rgba(0, 0, 0, 0.5)', '#000000', 0.5)).toBe('rgba(0, 0, 0, 0.5)');
  });
});
