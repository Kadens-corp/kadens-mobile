/**
 * Les quatre thèmes : deux papiers (clair, sombre) × deux palettes (Kadens,
 * Classique). La mise en page est la même partout ; seules les couleurs
 * changent.
 *
 * **Kadens** est la refonte en couleurs (#19), repeinte à celles que le lecteur
 * a choisies sur le site (`/profile/settings`, descendues par le bootstrap en
 * `activityColors`) :
 *
 * - les **activités** prennent la palette du lecteur, comme son calendrier web ;
 * - l'**accent** prend la couleur de la **muscu**, puisque c'est l'app de la
 *   salle. Il emporte toute sa gamme — bouton primaire et son survol, voile et
 *   couronne du record, carte musculaire, séries à l'échec et dégressives —,
 *   dérivée de la gamme rouge par `shiftLike()` : chaque dérivée garde vis-à-vis
 *   de la nouvelle couleur l'écart qu'elle avait vis-à-vis du rouge.
 *
 * **Classique** est l'app d'avant la refonte en couleurs : l'identité Presse
 * monochrome, encre et papier, et le rouge pour seul accent. Les aplats
 * d'activité y sont le **fond des blocs** (blanc de jour, gris foncé de nuit)
 * avec l'encre du texte dessus, les marques (rails, barres) sont à l'encre, la
 * série cochée s'y remplit d'encre et non de vert. L'activité se lit encore, par son icône et son nom, qui ne dépendent
 * pas de la couleur.
 *
 * ## Les tokens propres au mobile (`ThemeColors`)
 *
 * Un thème est un jeu généré (`tokens.ts`) plus ce que le serveur n'a pas à
 * connaître parce que le site n'en a pas l'usage : la série cochée, l'aplat
 * neutre, le filet sur un aplat, la pastille « Faite ». Ce sont les endroits où
 * Classique ne se déduit pas des seuls tokens d'activité. Ils se déclarent ici et nulle part ailleurs.
 *
 * ## Ce qui ne bouge pas, exprès
 *
 * L'**échec** reste rouge : `statusMissed` et `statusMissedText`. Ils partagent
 * la valeur de l'accent classique, pas son sens — un message d'erreur vert,
 * parce qu'on a choisi le vert pour sa muscu, se lirait comme une réussite. Les
 * neutres, le vert du statut « fait » et les groupes musculaires ne bougent pas
 * non plus.
 *
 * ## Le plancher AA, recalculé
 *
 * Le serveur garantit une seule chose d'une couleur choisie : du texte blanc s'y
 * lit à 4,5:1. C'est suffisant de jour pour l'aplat, et rien de plus. Le reste
 * se rattrape ici, couple par couple, en poussant la clarté (`pushUntil`) :
 * de nuit, l'accent doit encore se détacher de la page (3:1) sans perdre son
 * libellé blanc ; le rouge qui écrit doit tenir 4,5:1 sur chaque surface ; un
 * aplat d'activité de nuit est remonté en clarté (oklch L 0,72, la règle de
 * `tokens.css`) puis poussé jusqu'à porter l'encre. `contrast.test.ts` repasse
 * toute sa table sur les deux palettes et sur des thèmes Kadens tirés des
 * pastilles du site.
 */

import type { ActivityColors, ActivityType, PalettePreference } from '@/db';

import {
  contrast,
  fromOklch,
  isHex,
  mixHex,
  pushUntil,
  shiftLike,
  toOklch,
  withLightness,
} from './color';
import { dark, light, type ColorSet, type ColorToken, type ThemeName } from './tokens';

export type { ActivityColors };

/** La palette de l'app : celle de l'identité, ou celle du lecteur. */
export type PaletteName = PalettePreference;

/** Un thème résolu : ce que le fournisseur publie. */
/**
 * Un jeu complet : les tokens générés, et ceux que seul le mobile connaît.
 * C'est ce que reçoit une fabrique `themed()`.
 */
export type ThemeColors = ColorSet & {
  /**
   * La case d'une série cochée, pleine, sa coche en `onActivity` dessus. Le vert
   * du « fait » en Kadens ; l'encre en Classique, comme avant la refonte.
   */
  setChecked: string;
  /** La coche posée dans cette case. */
  onSetChecked: string;
  /**
   * L'aplat d'une séance dont on ne connaît pas l'activité — et en Classique,
   * de toutes : l'aplat encre en Kadens, le fond des blocs en Classique.
   */
  paintNeutral: string;
  /** Ce qui s'écrit sur l'aplat neutre. */
  onPaintNeutral: string;
  /** Son aplat foncé : une séance manquée, la zone d'icône d'une ligne compacte. */
  paintNeutralDeep: string;
  /** Un filet ou un contour posé sur un aplat, d'activité ou neutre. */
  paintLine: string;
  /** La pastille « Faite » sur un aplat : son fond, et l'encre qui y écrit. */
  doneBadge: string;
  onDoneBadge: string;
};

export type ThemeToken = keyof ThemeColors;

export type ResolvedTheme = {
  /** Le papier. C'est lui qui décide de la barre de statut et du fond de fenêtre. */
  name: ThemeName;
  palette: PaletteName;
  /** Identifie le jeu de couleurs : deux thèmes de même clé peignent pareil. */
  key: string;
  colors: ThemeColors;
};

/**
 * Les deux jeux générés. Ils portent la palette « Vif » et le rouge : c'est la
 * base de Kadens, et la gamme rouge de référence de la dérivation.
 */
const GENERATED: Record<ThemeName, ColorSet> = { light, dark };

/** Seuils WCAG. Mêmes valeurs que `@/test/contrast`, qui reste la mesure indépendante. */
const AA_TEXT = 4.5;
const AA_LARGE = 3;

/** La part de la couleur dans son voile clair : `ActivityPalette::TINT_RATIO` côté serveur. */
const TINT_RATIO = 0.12;

/** La clarté des aplats d'activité de nuit, la règle de `tokens.css` (primitives nuit). */
const NIGHT_ACTIVITY_LIGHTNESS = 0.72;

/** Le `color-mix(… 82%, shade)` de l'aplat foncé, dans `components/activity.tsx`. */
const DEEP_RATIO = 0.82;

/**
 * La palette « Vif » par défaut, lue dans le jeu clair généré plutôt que
 * recopiée : c'est la même que `ActivityPalette::DEFAULTS`, et une troisième
 * copie finirait par diverger.
 */
const ACTIVITY_TOKENS: Record<
  ActivityType,
  { fill: ColorToken; tint: ColorToken; text: ColorToken }
> = {
  gym: { fill: 'activityGym', tint: 'activityGymTint', text: 'activityGymText' },
  running: { fill: 'activityRun', tint: 'activityRunTint', text: 'activityRunText' },
  swimming: { fill: 'activitySwim', tint: 'activitySwimTint', text: 'activitySwimText' },
  cycling: { fill: 'activityBike', tint: 'activityBikeTint', text: 'activityBikeText' },
  mobility: {
    fill: 'activityMobility',
    tint: 'activityMobilityTint',
    text: 'activityMobilityText',
  },
  other: { fill: 'activityOther', tint: 'activityOtherTint', text: 'activityOtherText' },
};

const ACTIVITIES = Object.keys(ACTIVITY_TOKENS) as ActivityType[];

/**
 * La couleur retenue pour une activité : celle du lecteur si elle passe le
 * plancher du serveur (texte blanc à 4,5:1), le défaut sinon. Le serveur filtre
 * déjà ; on refiltre parce que la base locale peut porter une réponse d'un
 * serveur plus ancien, et qu'une couleur illisible ne doit s'afficher nulle part.
 */
export function activityColorOf(colors: ActivityColors | null, activity: ActivityType): string {
  const fallback = light[ACTIVITY_TOKENS[activity].fill];
  const chosen = colors?.[activity];

  return isHex(chosen) && contrast(chosen, '#ffffff') >= AA_TEXT ? chosen.toLowerCase() : fallback;
}

/* --------------------------------------------------------------------------
   L'accent
   -------------------------------------------------------------------------- */

/**
 * Les tokens qui portent l'accent : l'action primaire et l'intensité. Tout le
 * reste du jeu est recopié du classique.
 */
const ACCENT_TOKENS = [
  'primary',
  'primaryHover',
  'primaryBright',
  'primaryOnInk',
  'primaryTint',
  'primaryTrack',
  'primaryOnTint',
  'bodymap1',
  'bodymap2',
  'bodymap3',
  'setFailure',
  'setFailureTint',
  'setDropset',
] as const satisfies readonly ColorToken[];

/** Les surfaces sur lesquelles un accent écrit. */
const WRITING_SURFACES = ['bg', 'surface', 'surfaceRaised', 'surfaceSubtle'] as const;

function accentSet(mode: ThemeName, base: ColorSet, accent: string): Partial<ColorSet> {
  const classic = GENERATED[mode];
  const red = classic.primary;
  const night = mode === 'dark';
  // S'éloigner du papier : vers le clair la nuit, vers le sombre le jour.
  const away = night ? 'lighter' : 'darker';
  const toward = night ? 'darker' : 'lighter';
  const holdsOn = (color: string, backgrounds: readonly string[], floor: number) =>
    backgrounds.every((background) => contrast(color, background) >= floor);

  // L'aplat : un libellé blanc dessus, et de nuit, se détacher de la page. Le
  // serveur ne garantit que le premier ; la plage qui tient les deux existe
  // toujours (luminance ~0,14 à 0,18), on y amène la couleur par le haut.
  let primary = accent;
  if (night) {
    primary = pushUntil(primary, 'lighter', (c) =>
      holdsOn(c, [base.bg, base.surface, base.surfaceRaised], AA_LARGE),
    );
  }
  primary = pushUntil(primary, 'darker', (c) => contrast(base.onPrimary, c) >= AA_TEXT);

  // La gamme se tire de l'aplat **ajusté** : de nuit, un accent presque noir
  // remonté en gris donnerait sinon un survol et un voile plus sombres que la
  // page.
  const derive = (token: ColorToken) => shiftLike(primary, red, classic[token]);

  let primaryHover = pushUntil(
    derive('primaryHover'),
    'darker',
    (c) => contrast(base.onPrimary, c) >= AA_TEXT,
  );
  // Un accent déjà très sombre n'a plus de quoi foncer : le bouton pressé ne se
  // verrait pas. Il s'éclaircit alors, sans perdre son libellé blanc.
  if (contrast(primaryHover, primary) < 1.15) {
    const { l } = toOklch(primary);
    primaryHover = pushUntil(
      withLightness(primary, l + 0.08),
      'darker',
      (c) => contrast(base.onPrimary, c) >= AA_TEXT,
    );
  }

  // Le voile doit porter l'encre et l'encre secondaire en corps courant.
  const primaryTint = pushUntil(derive('primaryTint'), toward, (c) =>
    holdsOn(c, [base.text, base.textSecondary], AA_TEXT),
  );

  // Le rouge qui écrit : sur chaque surface, et sur son propre voile.
  const writingOn = [...WRITING_SURFACES.map((token) => base[token]), primaryTint];
  const primaryOnTint = pushUntil(derive('primaryOnTint'), away, (c) =>
    holdsOn(c, writingOn, AA_TEXT),
  );

  // Sur l'aplat encre, qui est sombre le jour et clair la nuit.
  const primaryOnInk = pushUntil(derive('primaryOnInk'), night ? 'darker' : 'lighter', (c) =>
    holdsOn(c, [base.surfaceInk], AA_TEXT),
  );

  const derived: Record<string, string> = {
    primary,
    primaryHover,
    primaryBright: derive('primaryBright'),
    primaryOnInk,
    primaryTint,
    primaryTrack: derive('primaryTrack'),
    primaryOnTint,
  };

  const out: Partial<Record<ColorToken, string>> = {};

  for (const token of ACCENT_TOKENS) {
    if (token in derived) {
      out[token] = derived[token];
      continue;
    }

    // Un token qui reprend la valeur d'un autre dans le jeu classique (le
    // palier 1 de la carte = le voile, la série à l'échec = l'aplat) la reprend
    // ici aussi, garde de contraste comprise. Les autres se dérivent.
    const twin = Object.keys(derived).find(
      (name) => classic[name as ColorToken] === classic[token],
    );
    out[token] = twin === undefined ? derive(token) : derived[twin];
  }

  return out;
}

/* --------------------------------------------------------------------------
   Les activités
   -------------------------------------------------------------------------- */

function activitySet(
  mode: ThemeName,
  base: ColorSet,
  colors: ActivityColors | null,
): Partial<ColorSet> {
  const out: Partial<Record<ColorToken, string>> = {};

  for (const activity of ACTIVITIES) {
    const tokens = ACTIVITY_TOKENS[activity];
    const chosen = activityColorOf(colors, activity);

    // La couleur par défaut garde ses tokens au pixel près, y compris de nuit,
    // où ils ont été réglés à la main.
    if (chosen === light[tokens.fill]) {
      continue;
    }

    if (mode === 'light') {
      out[tokens.fill] = chosen;
      out[tokens.text] = chosen;
      out[tokens.tint] = mixHex(chosen, '#ffffff', TINT_RATIO);
      continue;
    }

    // Nuit : même teinte, remontée en clarté, puis poussée jusqu'à porter
    // l'encre sur l'aplat **et** sur son aplat foncé, et à écrire sur la surface.
    const source = toOklch(chosen);
    const fill = pushUntil(
      fromOklch({ ...source, l: Math.max(source.l, NIGHT_ACTIVITY_LIGHTNESS) }),
      'lighter',
      (c) =>
        contrast(base.onActivity, c) >= AA_TEXT &&
        contrast(base.onActivity, mixHex(c, base.shade, DEEP_RATIO)) >= AA_TEXT &&
        contrast(c, base.surfaceRaised) >= AA_TEXT,
    );

    out[tokens.fill] = fill;
    out[tokens.text] = fill;
    out[tokens.tint] = shiftLike(fill, dark[tokens.fill], dark[tokens.tint]);
  }

  return out;
}

/**
 * Classique : chaque activité sur le **fond des blocs** (blanc de jour, gris
 * foncé de nuit), comme une séance dont on ne connaît pas l'activité. Ce qui y
 * écrit, et ce qui marque à sa teinte (`-Text` : un rail, une barre, un trait de
 * la bande des jours), passe à l'encre du texte. Le voile est le gris appuyé,
 * sous une barre à l'encre : la jauge d'avant la refonte.
 */
function monochrome(base: ColorSet): Partial<ColorSet> {
  const out: Partial<Record<ColorToken, string>> = {};

  for (const activity of ACTIVITIES) {
    const tokens = ACTIVITY_TOKENS[activity];
    out[tokens.fill] = base.surfaceRaised;
    out[tokens.tint] = base.fill;
    out[tokens.text] = base.text;
  }

  return out;
}

/* --------------------------------------------------------------------------
   La résolution, mémoïsée
   -------------------------------------------------------------------------- */

const cache = new Map<string, ResolvedTheme>();

/** La clé d'un thème classique : `themed()` la reconnaît et sert ses feuilles figées. */
export function classicKey(mode: ThemeName): string {
  return `classic-${mode}`;
}

/**
 * Le thème d'un papier, d'une palette et des couleurs du lecteur.
 *
 * **Mémoïsé par clé**, et ce n'est pas une optimisation de détail : l'objet rendu
 * est la valeur du contexte de thème, donc son identité décide si l'app entière
 * se re-rend. Deux appels pour les mêmes couleurs rendent le même objet.
 */
export function resolvePalette(
  mode: ThemeName,
  palette: PaletteName,
  activityColors: ActivityColors | null,
): ResolvedTheme {
  const key =
    palette === 'classic'
      ? classicKey(mode)
      : `kadens-${mode}-${ACTIVITIES.map((a) => activityColorOf(activityColors, a)).join('')}`;

  const known = cache.get(key);
  if (known !== undefined) {
    return known;
  }

  const base = GENERATED[mode];
  const colors: ThemeColors =
    palette === 'classic'
      ? {
          ...base,
          ...monochrome(base),
          // L'aplat est le fond d'un bloc : ce qui y écrit est l'encre du texte.
          onActivity: base.text,
          onActivityMuted: base.textSecondary,
          setChecked: base.text,
          onSetChecked: base.onInk,
          paintNeutral: base.surfaceRaised,
          onPaintNeutral: base.text,
          paintNeutralDeep: base.fill,
          paintLine: base.borderStrong,
          // Le vert du « fait » sur du blanc ne tiendrait pas en pastille : elle
          // se remplit de vert, et l'encre inverse y écrit.
          doneBadge: base.statusDone,
          onDoneBadge: base.onInk,
        }
      : {
          ...base,
          ...activitySet(mode, base, activityColors),
          ...accentSet(mode, base, activityColorOf(activityColors, 'gym')),
          setChecked: base.statusDone,
          onSetChecked: base.onActivity,
          paintNeutral: base.surfaceInk,
          onPaintNeutral: base.onInk,
          paintNeutralDeep: base.surfaceInk,
          paintLine: base.borderOnInkStrong,
          doneBadge: base.onActivity,
          onDoneBadge: base.statusDone,
        };

  const theme: ResolvedTheme = { name: mode, palette, key, colors };
  cache.set(key, theme);

  return theme;
}
