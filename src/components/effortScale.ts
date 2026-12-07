/**
 * L'échelle d'effort 1-10, telle que les deux sélecteurs la peignent :
 * l'escalier de la séance (`EffortSelector`) et la barre d'un exercice
 * (`EffortBar`). Un 8 doit avoir le même rouge dans les deux.
 *
 * ## La couleur des marches est dérivée, pas inventée
 *
 * La rampe va de `primaryTrack` à `primary` sur les sept premières marches, puis
 * de `primary` à `primaryOnTint` sur les trois dernières. Ce sont trois tokens,
 * interpolés ; aucune teinte n'est écrite ici. En sombre, `primaryOnTint` est
 * plus **clair** que `primary` : l'échelle monte alors vers le clair au lieu de
 * foncer, et c'est voulu — sur un fond nuit, c'est le clair qui pèse.
 */

import { variants, type ColorSet } from '@/theme';

export const EFFORT_MAX = 10;
export const EFFORT_STEPS = Array.from({ length: EFFORT_MAX }, (_, i) => i + 1);

/** Interpole deux couleurs `#rrggbb`. `t` va de 0 (tout `from`) à 1 (tout `to`). */
function mix(from: string, to: string, t: number): string {
  const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const a = channels(from);
  const b = channels(to);

  return `#${a
    .map((value, i) =>
      Math.round(value + ((b[i] ?? value) - value) * t)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

/** La couleur de la marche `step`, dans un jeu de couleurs. */
function heat(c: ColorSet, step: number): string {
  return step <= 7
    ? mix(c.primaryTrack, c.primary, (step - 1) / 6)
    : mix(c.primary, c.primaryOnTint, (step - 7) / 3);
}

/**
 * Les dix marches allumées, construites une fois par jeu au chargement — jamais
 * au rendu, comme toutes les feuilles de l'app.
 */
export const EFFORT_LIT = variants((c) =>
  EFFORT_STEPS.map((step) => ({ backgroundColor: heat(c, step), borderColor: heat(c, step) })),
);

/** Le cran sous une abscisse, ramené dans l'échelle : glisser au-delà du bord s'arrête au bord. */
export function effortAt(x: number, width: number): number | null {
  if (width <= 0) {
    return null;
  }

  return Math.min(EFFORT_MAX, Math.max(1, Math.floor((x / width) * EFFORT_MAX) + 1));
}
