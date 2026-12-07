/**
 * Entrée du bundle publié vers Claude Design (cf. `.design-sync/NOTES.md`).
 *
 * Elle ne définit aucun composant : elle réexporte ceux de l'app, le thème, et
 * les primitives avec lesquelles les écrans de l'app sont composés. Rien ici
 * n'est importé par l'app.
 */

import { setThemePreference } from '@/theme';

export * from '@/components';

export {
  fontFamily,
  layout,
  letterSpacing,
  radius,
  setThemePreference,
  space,
  text,
  themed,
  ThemeProvider,
  useColors,
  useStyles,
  useTheme,
  variants,
} from '@/theme';
export type { ColorSet, SpaceToken, TextRole, Themed, ThemeName, ThemePreference } from '@/theme';

// Les écrans de l'app sont faits de ces primitives : les exposer permet à une
// maquette de s'écrire avec le même code.
export { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
export { SafeAreaProvider } from 'react-native-safe-area-context';

export { Site, SiteIcon, siteIconNames, siteLogo } from './site';
export type { SiteIconProps, SiteProps } from './site';

// `tokens.css` bascule sur `[data-theme]`, les composants sur la préférence de
// thème. On suit l'attribut, pour que les deux changent ensemble.
if (typeof document !== 'undefined') {
  const root = document.documentElement;
  const follow = () => setThemePreference(root.dataset.theme === 'dark' ? 'dark' : 'light');

  new MutationObserver(follow).observe(root, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });
}
