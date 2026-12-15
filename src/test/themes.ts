/**
 * Les jeux de couleurs que les suites de contraste parcourent.
 *
 * Les deux jeux générés (`palettes`) ne suffisent plus : Classique les repeint
 * en monochrome, et les thèmes « Kadens »
 * se calculent à l'exécution à partir de couleurs choisies sur le site, et c'est
 * précisément là qu'un couple peut tomber sous AA sans que personne l'ait vu.
 * On les éprouve donc sur un échantillon qui couvre ce que le site laisse
 * choisir :
 *
 * - les **huit pastilles** des réglages web (`ActivityPalette::SWATCHES`),
 *   prises comme couleur de la muscu, donc comme accent — l'encre `#0b0b0b`
 *   et le gris compris, les deux cas où « dériver une teinte » ne veut rien dire ;
 * - des couleurs **libres** au bord du plancher serveur (texte blanc à peine à
 *   4,5:1, un bleu pur, un jaune foncé), là où la dérivation a le moins de marge ;
 * - une palette d'activités **entièrement** personnalisée, pour les aplats de
 *   nuit dérivés.
 */

import type { ActivityColors } from '@/db';
import { resolvePalette, type ThemeColors } from '@/theme';

/** `ActivityPalette::SWATCHES`, côté serveur. */
export const SITE_SWATCHES = [
  '#bd1f44',
  '#aa5300',
  '#006bbb',
  '#7945ab',
  '#007979',
  '#5c5c56',
  '#3b7a2c',
  '#0b0b0b',
] as const;

/** Libres, et à la limite de ce que le serveur accepte. */
const EDGE_COLORS = ['#767676', '#0000ff', '#8a6d00', '#b0008e', '#d8261e'] as const;

/** Chaque activité dans une autre pastille que la sienne. */
const SHUFFLED: ActivityColors = {
  gym: '#3b7a2c',
  running: '#7945ab',
  swimming: '#aa5300',
  cycling: '#007979',
  mobility: '#bd1f44',
  other: '#006bbb',
};

export function sampleThemes(): [string, ThemeColors][] {
  const kadens: [string, ThemeColors][] = [];

  for (const mode of ['light', 'dark'] as const) {
    for (const gym of [...SITE_SWATCHES, ...EDGE_COLORS]) {
      kadens.push([`Kadens ${mode}, muscu ${gym}`, resolvePalette(mode, 'kadens', { gym }).colors]);
    }

    kadens.push([
      `Kadens ${mode}, palette mélangée`,
      resolvePalette(mode, 'kadens', SHUFFLED).colors,
    ]);
    kadens.push([
      `Kadens ${mode}, sans palette reçue`,
      resolvePalette(mode, 'kadens', null).colors,
    ]);
  }

  const classic: [string, ThemeColors][] = (['light', 'dark'] as const).map((mode) => [
    `Classique ${mode}`,
    resolvePalette(mode, 'classic', { gym: '#3b7a2c' }).colors,
  ]);

  return [...classic, ...kadens];
}
