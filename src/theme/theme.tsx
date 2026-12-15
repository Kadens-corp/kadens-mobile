/**
 * Le thème : deux papiers, deux palettes, rien de calculé au rendu.
 *
 * L'identité Presse a longtemps tenu en un seul jeu de valeurs — « papier et
 * encre », et c'était écrit ici même. Elle en a deux depuis qu'un écran de séance
 * reste allumé une heure dans une salle mal éclairée. Ce qui n'a pas changé, en
 * revanche, c'est **d'où ils viennent** : `assets/styles/tokens.css` côté
 * serveur, projeté par `app:tokens:export`, traduit par `npm run sync:tokens`.
 * Une valeur écrite à la main ici serait une troisième identité.
 *
 * ## Deux fois au chargement, zéro fois au rendu
 *
 * C'est la contrainte qui a dessiné toute l'API. `themed()` appelle sa fabrique
 * **deux fois, à l'import du module**, et rend deux `StyleSheet.create` figés ;
 * `useStyles()` n'est qu'une lecture de contexte suivie d'un accès de propriété.
 *
 * L'alternative évidente — `useMemo(() => StyleSheet.create({…}), [colors])` —
 * aurait reconstruit une feuille par composant à chaque changement de thème,
 * ce qui est rare, mais surtout aurait mis une allocation sur le chemin de rendu
 * d'un écran de 3 400 lignes dont on vient justement de retirer un re-rendu par
 * seconde. Le mode sombre ne doit pas rendre à la batterie ce que le minuteur de
 * repos lui a laissé.
 *
 * Corollaire à ne pas oublier en écrivant une fabrique : elle est appelée
 * **deux fois**, donc elle ne doit avoir aucun effet de bord — pas de `Date.now()`,
 * pas d'aléatoire, rien qui compte les appels.
 *
 * ## Deux fabriques, parce qu'il y a deux natures
 *
 * `themed()` passe par `StyleSheet.create` : c'est pour des styles. `variants()`
 * ne le fait pas : c'est pour les tables de peaux (`SKINS`, `TONES`, les pastilles
 * de type de série), qui sont des tables de chaînes lues en prop, pas des styles.
 * Un `StyleSheet.create` sur `{ bg, border, label }` ne veut rien dire.
 *
 * Les deux rendent la même paire, donc `useStyles()` lit les deux.
 *
 * ## Ce que le fournisseur publie : un thème résolu
 *
 * `ThemeProvider` croise trois entrées — le papier (`preference.theme`), la
 * palette (`preference.palette`, Classique ou Kadens) et le schéma du système —,
 * plus les couleurs du compte pour la palette Kadens, et ne publie que le
 * résultat : un `ResolvedTheme` (`palette.ts`), qui porte son papier, son jeu
 * de couleurs et une clé. Sans lui, chaque composant referait le croisement, et
 * la règle de repli comme le contournement de migration se retrouveraient
 * recopiés vingt-cinq fois. L'objet est mémoïsé par clé : son identité ne change
 * que si les couleurs changent, c'est ce qui borne les re-rendus de l'app.
 *
 * ## Pas de clignotement au lancement, et c'est une décision de lecture
 *
 * La préférence se lit **synchroniquement** (`getPreferences()`), pas par
 * `usePreferences()`. Ce dernier est une requête vive : son premier rendu retombe
 * sur les défauts, donc sur `'system'`, indiscernable d'un vrai choix « système ».
 * Chez quelqu'un qui a forcé le clair sur un téléphone en sombre, ça ferait un
 * flash à **chaque** montage, pas seulement au lancement.
 *
 * C'est la différence avec `useReducedMotion()`, qui a le droit de se corriger au
 * premier rendu : une animation de trop se pardonne, un écran qui change de
 * couleur sous les yeux non.
 *
 * ## Pourquoi ce module lit la base, alors que le reste du thème est inerte
 *
 * `@/theme` ne dépendait de rien. Il dépend maintenant de `@/db`, le temps de
 * deux appels : lire et écrire la préférence. C'est assumé — le thème **est** un
 * réglage persisté, au même titre que la silhouette, et le déporter dans
 * `@/session` mettrait le fournisseur de l'app dans le module qui sait ce qu'est
 * une série. Ce qui reste vrai : rien ici ne parle au réseau, et le type de la
 * colonne se déclare dans `@/db`, pas ici.
 */

import { createContext, use, useEffect, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import {
  StyleSheet,
  useColorScheme,
  type ColorSchemeName,
  type ImageStyle,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import {
  getActivityColors,
  getPreferences,
  onSyncStateChange,
  patchPreferences,
  type ActivityColors,
  type PalettePreference,
  type ThemePreference,
} from '@/db';

import { classicKey, resolvePalette, type ResolvedTheme, type ThemeColors } from './palette';
import type { ThemeName } from './tokens';

export type { PalettePreference, ThemePreference };

/**
 * Une valeur déclinée par thème.
 *
 * `light` et `dark` sont les deux jeux **Classique**, figés au chargement comme
 * avant : ils ne dépendent de rien que de la feuille générée, et ne coûtent
 * qu'un accès de propriété. Un thème Kadens, lui, dépend de couleurs choisies sur le
 * site, inconnues au chargement : sa feuille se construit **à sa première
 * lecture**, une fois par jeu de couleurs, et se garde. Rien ne se reconstruit
 * au rendu suivant — la contrainte « zéro fois au rendu » tient, elle commence
 * simplement après la première frame du thème au lieu de l'import.
 */
export type Themed<T> = {
  light: T;
  dark: T;
  /** La valeur d'un thème résolu. Ce que `useStyles()` appelle. */
  resolve(theme: ResolvedTheme): T;
};

function pair<T>(build: (c: ThemeColors) => T): Themed<T> {
  const fixed = {
    light: build(resolvePalette('light', 'classic', null).colors),
    dark: build(resolvePalette('dark', 'classic', null).colors),
  };
  const built = new Map<string, T>();

  return {
    ...fixed,
    resolve(theme) {
      if (theme.key === classicKey(theme.name)) {
        return fixed[theme.name];
      }

      let value = built.get(theme.key);
      if (value === undefined) {
        value = build(theme.colors);
        built.set(theme.key, value);
      }

      return value;
    },
  };
}

type NamedStyles = Record<string, ViewStyle | TextStyle | ImageStyle>;

/**
 * Une feuille de styles par jeu, figée au chargement du module.
 *
 * S'écrit exactement là où vivait le `StyleSheet.create` d'avant — en bas de
 * fichier — et se lit par `useStyles()` dans chaque composant qui s'en sert.
 */
export function themed<T extends NamedStyles>(build: (c: ThemeColors) => T): Themed<T> {
  return pair((c) => StyleSheet.create(build(c)));
}

/**
 * Le pendant de `themed()` pour ce qui n'est pas un style : une table de peaux,
 * une table de teintes, tout ce qui se lit en prop plutôt qu'en `style`.
 */
export function variants<T>(build: (c: ThemeColors) => T): Themed<T> {
  return pair(build);
}

const ThemeContext = createContext<ResolvedTheme>(resolvePalette('light', 'classic', null));

/** Le papier en vigueur, par son nom : ce qui décide de la barre de statut. */
export function useTheme(): ThemeName {
  return use(ThemeContext).name;
}

/**
 * La palette en vigueur. Pour ce qui n'existe que dans l'une des deux — la
 * bande de la deuxième activité, qui ne dit rien quand toutes les activités
 * sont à l'encre.
 */
export function usePalette(): PalettePreference {
  return use(ThemeContext).palette;
}

/** La valeur du thème en vigueur. Un accès de propriété, ou une lecture de cache. */
export function useStyles<T>(themedValue: Themed<T>): T {
  return themedValue.resolve(use(ThemeContext));
}

/** Le jeu de couleurs en vigueur, pour ce qui se lit en JSX — une prop, un `fill`. */
export function useColors(): ThemeColors {
  return use(ThemeContext).colors;
}

/**
 * Ce que la préférence donne, croisé avec ce que le système dit.
 *
 * Trois façons de ne rien dire, et elles se valent : « unspecified », `null`,
 * `undefined`. Le hook n'en rend qu'une aujourd'hui, mais `Appearance` en donne
 * les trois selon le chemin — et `app.json` peut bâillonner le système
 * entièrement. L'identité est du papier : c'est elle, le défaut.
 *
 * Pure et exportée pour être éprouvée sans rendu.
 */
export function resolveTheme(
  preference: ThemePreference,
  system: ColorSchemeName | null | undefined,
): ThemeName {
  if (preference !== 'system') {
    return preference;
  }

  // `ColorSchemeName` porte une troisième valeur, « unspecified », qui veut dire
  // la même chose qu'une absence : le système ne se prononce pas.
  return system === 'dark' || system === 'light' ? system : 'light';
}

/* --------------------------------------------------------------------------
   Le magasin de la préférence

   Un magasin de module plutôt qu'un état d'écran, pour la raison donnée en tête
   de fichier : la lecture doit être synchrone au tout premier rendu. Même patron
   que `session/rest.ts`.
   -------------------------------------------------------------------------- */

/** Ce que le magasin tient : les deux réglages, et les couleurs du compte. */
type ThemeSnapshot = {
  theme: ThemePreference;
  palette: PalettePreference;
  activityColors: ActivityColors | null;
};

let snapshot: ThemeSnapshot | null = null;
const listeners = new Set<() => void>();

function readSnapshot(): ThemeSnapshot {
  if (snapshot === null) {
    try {
      const { theme, palette } = getPreferences();
      snapshot = { theme, palette, activityColors: getActivityColors() };
    } catch {
      // Le fournisseur est monté **au-dessus** du garde de migrations : sur une
      // base qui n'a pas encore migré, les colonnes n'existent pas. On retombe
      // sur le téléphone et l'identité — le seul écran concerné est celui qui
      // annonce la panne, et il n'y a pas de réglage à respecter quand il n'y a
      // pas de réglages.
      snapshot = { theme: 'system', palette: 'kadens', activityColors: null };
    }
  }

  return snapshot;
}

function publish(next: ThemeSnapshot): void {
  snapshot = next;
  listeners.forEach((listener) => listener());
}

/**
 * Relit les couleurs du compte quand `sync_state` bouge.
 *
 * Un seul abonnement à la base, posé au premier abonné et retiré au dernier.
 * Le snapshot ne change d'identité que si la palette a vraiment changé : un pull
 * réécrit `sync_state` à chaque cycle, et chaque écriture re-rendrait sinon
 * toute l'app pour rien.
 */
let unwatch: (() => void) | null = null;

function refreshActivityColors(): void {
  const current = readSnapshot();
  let next: ActivityColors | null;

  try {
    next = getActivityColors();
  } catch {
    return;
  }

  if (JSON.stringify(next) !== JSON.stringify(current.activityColors)) {
    publish({ ...current, activityColors: next });
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  unwatch ??= onSyncStateChange(refreshActivityColors);

  return () => {
    listeners.delete(listener);

    if (listeners.size === 0) {
      unwatch?.();
      unwatch = null;
    }
  };
}

/**
 * Change le papier, et le dit.
 *
 * Passe **ici** et non par `patchPreferences` directement : le magasin doit être
 * notifié, sans quoi l'app garderait son papier jusqu'au prochain lancement.
 */
export function setThemePreference(next: ThemePreference): void {
  patchPreferences({ theme: next });
  publish({ ...readSnapshot(), theme: next });
}

/**
 * Choisit l'un des quatre thèmes des réglages : une palette et un papier, en un
 * seul geste (une seule notification, donc un seul re-rendu de l'app).
 */
export function setThemeChoice(palette: PalettePreference, theme: ThemePreference): void {
  patchPreferences({ palette, theme });
  publish({ ...readSnapshot(), palette, theme });
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const stored = useSyncExternalStore(subscribe, readSnapshot, readSnapshot);
  const system = useColorScheme();
  const theme = resolvePalette(
    resolveTheme(stored.theme, system),
    stored.palette,
    stored.activityColors,
  );

  return <ThemeContext value={theme}>{children}</ThemeContext>;
}

/**
 * Peint le fond de **fenêtre**, sous la vue React.
 *
 * Ce que ça règle se voit une frame à la fois : la trame avant le premier rendu,
 * une rotation, un débordement de défilement. Sans ça, une app sombre laisse
 * apparaître une gouttière blanche à ces moments-là — le système ne devine pas
 * la couleur d'un arbre qu'il ne rend pas.
 *
 * Un hook et non un appel au montage : le fond suit la bascule de thème.
 */
export function useSystemBackground(): void {
  const colors = useColors();
  const [ui, setUi] = useState<typeof import('expo-system-ui') | null>(null);

  useEffect(() => {
    // Chargé à la demande : le module est une dépendance transitive d'Expo, et
    // rien d'autre dans l'app ne l'importe.
    void import('expo-system-ui').then(setUi);
  }, []);

  useEffect(() => {
    void ui?.setBackgroundColorAsync(colors.bg);
  }, [ui, colors.bg]);
}
