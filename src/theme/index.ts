/**
 * Point d'entrée du thème.
 *
 * Un composant importe **d'ici**, jamais de `tokens.ts` directement : ça laisse
 * la liberté d'ajouter une adaptation native (un helper, une valeur dérivée)
 * sans toucher au fichier généré. C'est cette liberté qui a permis d'y poser le
 * mode sombre sans réécrire le générateur des composants.
 *
 * Rappels qui tiennent tout le reste :
 * - jamais de couleur ni de police en dur, toujours un token (règle 1) ;
 * - le condensé capitales ne touche pas au contenu saisi (règle 4, cf.
 *   `typography.ts`) ;
 * - **quatre thèmes, une seule source**. Classique clair et sombre sont les
 *   deux jeux générés ; Kadens clair et sombre en dérivent, accent et activités
 *   repeints aux couleurs choisies sur le site (`palette.ts`).
 * - **deux jeux de couleurs générés, une seule source**. Le papier et la nuit sortent du
 *   même `tokens.css`, projeté par le serveur. Aucun composant n'importe `light`
 *   ni `dark` : il déclare ses styles avec `themed()` et les lit avec
 *   `useStyles()`, ce qui les rend justes dans les deux jeux sans y penser. Le
 *   pourquoi de cette API, et ce qu'elle coûte au rendu (rien), sont dans
 *   `theme.tsx`.
 */

export { fontStacks, radius, space, tracking } from './tokens';
export type { ColorSet, ColorToken, FontStack, SpaceToken, ThemeName, Weight } from './tokens';

/**
 * Les deux jeux bruts. **Réservés aux tests de contraste**, qui doivent parcourir
 * les palettes plutôt que d'en habiter une : un composant qui les importerait se
 * figerait dans un papier.
 */
export { palettes } from './tokens';

export {
  resolveTheme,
  setThemeChoice,
  setThemePreference,
  themed,
  ThemeProvider,
  useColors,
  usePalette,
  useStyles,
  useSystemBackground,
  useTheme,
  variants,
} from './theme';
export type { PalettePreference, Themed, ThemePreference } from './theme';

/**
 * Les quatre thèmes : la résolution d'un papier et d'une palette, et le calcul
 * de couleur qui fait les thèmes Kadens. `resolvePalette` est exportée pour les
 * tests de contraste, qui la parcourent comme `palettes`.
 */
export { activityColorOf, resolvePalette } from './palette';
export type {
  ActivityColors,
  PaletteName,
  ResolvedTheme,
  ThemeColors,
  ThemeToken,
} from './palette';
export { contrast, mixHex, shiftLike, toOklch } from './color';

export { layout } from './layout';

export { useEntrance, useReducedMotion } from './motion';

export { fontFamily, useKadensFonts } from './fonts';
export type { WeightOf } from './fonts';

export { letterSpacing, text } from './typography';
export type { TextRole } from './typography';
