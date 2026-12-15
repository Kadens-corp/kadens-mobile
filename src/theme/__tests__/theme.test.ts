/**
 * Le croisement préférence × système, et la parité des deux jeux.
 *
 * `resolveTheme` est pure, donc vérifiable sans rendu — c'est la raison pour
 * laquelle elle est exportée séparément du fournisseur. Ce qu'elle protège est
 * une règle courte mais facile à retourner par mégarde : la préférence gagne
 * toujours, sauf quand elle dit « système », et une absence de réponse du
 * système retombe sur le papier.
 */

import { contrast, palettes, resolvePalette, resolveTheme, toOklch } from '@/theme';

describe('resolveTheme', () => {
  it('laisse la préférence gagner, quoi que dise le téléphone', () => {
    expect(resolveTheme('light', 'dark')).toBe('light');
    expect(resolveTheme('dark', 'light')).toBe('dark');
    expect(resolveTheme('light', null)).toBe('light');
    expect(resolveTheme('dark', null)).toBe('dark');
  });

  it('suit le téléphone quand on le lui demande', () => {
    expect(resolveTheme('system', 'dark')).toBe('dark');
    expect(resolveTheme('system', 'light')).toBe('light');
  });

  it('retombe sur le papier quand le système ne se prononce pas', () => {
    // `null` et « unspecified » disent la même chose : personne n'a répondu.
    // L'identité Presse est du papier, c'est elle le défaut.
    expect(resolveTheme('system', null)).toBe('light');
    expect(resolveTheme('system', undefined)).toBe('light');
  });
});

describe('les deux palettes', () => {
  it('portent exactement les mêmes tokens', () => {
    // Le serveur l'assère, le générateur le revérifie, et ceci le constate une
    // troisième fois — parce que le fichier est généré et qu'une édition à la
    // main resterait sinon invisible jusqu'à une couleur transparente en salle.
    expect(Object.keys(palettes.dark)).toEqual(Object.keys(palettes.light));
  });

  it('ne disent pas la même chose', () => {
    const same = Object.keys(palettes.light).filter(
      (token) =>
        palettes.light[token as keyof typeof palettes.light] ===
        palettes.dark[token as keyof typeof palettes.dark],
    );

    // Une poignée de tokens **doit** rester identique : le rouge veut dire la
    // même chose sur les deux papiers. Mais pas la majorité — deux jeux
    // identiques signifieraient que le bloc sombre n'a pas été régénéré.
    expect(same.length).toBeLessThan(Object.keys(palettes.light).length / 2);
    expect(palettes.dark.primary).toBe(palettes.light.primary);
    expect(palettes.dark.bg).not.toBe(palettes.light.bg);
  });
});

describe('les quatre thèmes', () => {
  const modes = ['light', 'dark'] as const;

  it.each(modes)("Classique %s est l'app d'avant la refonte : encre, papier et rouge", (mode) => {
    const classic = resolvePalette(mode, 'classic', { gym: '#3b7a2c' }).colors;
    const generated = palettes[mode];

    // Les couleurs du compte n'y entrent pas, et l'accent reste le rouge.
    expect(classic.primary).toBe(generated.primary);
    expect(classic.primaryOnTint).toBe(generated.primaryOnTint);
    // Chaque activité est sur le fond des blocs, l'encre du texte dessus et
    // pour marquer ; la série cochée est à l'encre.
    for (const token of ['activityGym', 'activityRun', 'activitySwim'] as const) {
      expect(classic[token]).toBe(generated.surfaceRaised);
    }
    expect(classic.onActivity).toBe(generated.text);
    expect(classic.activityGymText).toBe(generated.text);
    expect(classic.paintNeutral).toBe(generated.surfaceRaised);
    expect(classic.setChecked).toBe(generated.text);
  });

  it.each(modes)('Kadens %s coche les séries en vert', (mode) => {
    expect(resolvePalette(mode, 'kadens', null).colors.setChecked).toBe(palettes[mode].statusDone);
  });

  it.each(modes)('Kadens %s, nourri du rouge classique, retrouve la gamme classique', (mode) => {
    // Le corollaire de `shiftLike` : la dérivation reporte l'écart de chaque
    // token à son rouge. Rouge en entrée, rouge en sortie — sinon la gamme
    // Kadens serait une autre identité, pas la même repeinte.
    const kadens = resolvePalette(mode, 'kadens', { gym: palettes.light.primary }).colors;
    const accent = [
      'primary',
      'primaryHover',
      'primaryTint',
      'primaryTrack',
      'primaryOnTint',
      'primaryOnInk',
      'bodymap1',
      'bodymap3',
      'setFailure',
    ] as const;

    for (const token of accent) {
      expect([token, kadens[token]]).toEqual([token, palettes[mode][token]]);
    }
  });

  it.each(modes)(
    "Kadens %s prend la couleur de la muscu pour accent, d'une même teinte",
    (mode) => {
      const green = '#3b7a2c';
      const colors = resolvePalette(mode, 'kadens', { gym: green }).colors;

      // La gamme garde la teinte choisie : à quelques degrés près (le gamut peut
      // faire céder la chroma, jamais la teinte).
      for (const token of ['primary', 'primaryHover', 'primaryOnTint'] as const) {
        expect(Math.abs(toOklch(colors[token]).h - toOklch(green).h)).toBeLessThan(6);
      }
    },
  );

  it.each(modes)("Kadens %s garde l'échec en rouge, quel que soit l'accent", (mode) => {
    const colors = resolvePalette(mode, 'kadens', { gym: '#3b7a2c' }).colors;

    expect(colors.statusMissed).toBe(palettes[mode].statusMissed);
    expect(colors.statusMissedText).toBe(palettes[mode].statusMissedText);
    // Et rien de ce qui ne porte pas l'accent ou une activité ne bouge.
    expect(colors.bg).toBe(palettes[mode].bg);
    expect(colors.text).toBe(palettes[mode].text);
    expect(colors.statusDone).toBe(palettes[mode].statusDone);
  });

  it('écarte une couleur que du texte blanc ne lirait pas, comme le serveur', () => {
    const pale = resolvePalette('light', 'kadens', { gym: '#f5d76e', running: 'rouge' }).colors;
    const fallback = resolvePalette('light', 'kadens', null).colors;

    expect(pale).toEqual(fallback);
    expect(pale.primary).toBe(palettes.light.activityGym);
  });

  it("de nuit, remonte un accent trop sombre jusqu'à ce qu'il se voie sur la page", () => {
    const ink = resolvePalette('dark', 'kadens', { gym: '#0b0b0b' }).colors;

    expect(contrast(ink.primary, ink.bg)).toBeGreaterThanOrEqual(3);
    expect(contrast(ink.onPrimary, ink.primary)).toBeGreaterThanOrEqual(4.5);
  });

  it("rend le même objet pour les mêmes couleurs : c'est la valeur du contexte", () => {
    const first = resolvePalette('dark', 'kadens', { gym: '#006bbb' });

    expect(resolvePalette('dark', 'kadens', { gym: '#006BBB' })).toBe(first);
    expect(resolvePalette('dark', 'kadens', { gym: '#007979' })).not.toBe(first);
  });
});
