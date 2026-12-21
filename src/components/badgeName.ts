/** La taille du nom sur le ruban, quand la place ne manque pas. */
export const NAME_SIZE = 52;

/**
 * La taille à laquelle un nom de badge tient sur **une seule ligne** du ruban
 * (#145). Elle vient de la largeur mesurée à `NAME_SIZE` : le catalogue
 * s'agrandit sans toucher à l'app, aucun nombre de lettres ne la prédit.
 *
 * `pixel` est un pixel physique : Android arrondit la largeur de chaque lettre
 * au pixel supérieur, on réserve donc un pixel par lettre.
 */
export function fitNameSize({
  available,
  letters,
  measured,
  pixel,
}: {
  available: number;
  letters: number;
  /** Largeur du nom à `NAME_SIZE`, `null` tant que la mesure n'est pas faite. */
  measured: number | null;
  pixel: number;
}): number {
  // Avant la mesure (le temps d'une image) : une estimation large par lettre.
  const natural = measured || letters * NAME_SIZE * 0.55;

  if (natural <= available) {
    return NAME_SIZE;
  }

  const size = (NAME_SIZE * (available - letters * pixel)) / natural;

  return Math.max(1, Math.floor(size * 10) / 10);
}
