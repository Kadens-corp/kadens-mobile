/**
 * Le calcul de couleur dont les thèmes « Kadens » ont besoin, et rien d'autre.
 *
 * Jusqu'ici l'app ne calculait aucune couleur à l'exécution : elle posait des
 * tokens, et la suite de contraste vérifiait les couples posés. Les thèmes
 * Kadens changent la donne, parce que leur accent est une couleur **choisie sur
 * le site**, que personne n'a pu mesurer d'avance. Il faut donc, sur le
 * téléphone, en tirer une gamme (survol, voile, rouge qui écrit…) et s'assurer
 * que chaque couple tient son plancher AA.
 *
 * Deux outils, et ils vont ensemble :
 *
 * - **OKLCH** pour dériver. C'est un espace perceptuellement uniforme : décaler
 *   la clarté d'une couleur y garde sa teinte, là où un mélange sRGB vers le
 *   blanc ou le noir la délave ou la fait virer. C'est ce qui rend la gamme
 *   « harmonieuse » au sens strict : chaque dérivée est la même couleur, plus
 *   ou moins claire.
 * - **Le contraste WCAG** pour garder. Une dérivée qui manque son seuil est
 *   éclaircie ou assombrie, toujours en OKLCH, jusqu'à le tenir.
 *
 * Formules : Björn Ottosson (OKLab, 2020) et WCAG 2.1 §1.4.3. Ce module est pur
 * et ne lit que des `#rrggbb`.
 */

export type Oklch = { l: number; c: number; h: number };

const HEX = /^#[0-9a-f]{6}$/i;

export function isHex(value: unknown): value is string {
  return typeof value === 'string' && HEX.test(value);
}

function toLinear(channel: number): number {
  const c = channel / 255;

  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function fromLinear(value: number): number {
  const c = value <= 0.0031308 ? value * 12.92 : 1.055 * Math.pow(value, 1 / 2.4) - 0.055;

  return Math.round(Math.min(1, Math.max(0, c)) * 255);
}

function rgbOf(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);

  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function hexOf(rgb: readonly number[]): string {
  return `#${rgb.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
}

/** Luminance relative WCAG d'un `#rrggbb`. */
export function luminance(hex: string): number {
  const [r, g, b] = rgbOf(hex).map(toLinear);

  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Rapport de contraste WCAG, de 1 à 21, dans un sens comme dans l'autre. */
export function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);

  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

export function toOklch(hex: string): Oklch {
  const [r, g, b] = rgbOf(hex).map(toLinear);

  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);

  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;

  const h = (Math.atan2(B, A) * 180) / Math.PI;

  return { l: L, c: Math.hypot(A, B), h: h < 0 ? h + 360 : h };
}

/** sRGB linéaire d'une couleur OKLCH, éventuellement hors gamut. */
function linearOf({ l, c, h }: Oklch): [number, number, number] {
  const A = c * Math.cos((h * Math.PI) / 180);
  const B = c * Math.sin((h * Math.PI) / 180);

  const l3 = Math.pow(l + 0.3963377774 * A + 0.2158037573 * B, 3);
  const m3 = Math.pow(l - 0.1055613458 * A - 0.0638541728 * B, 3);
  const s3 = Math.pow(l - 0.0894841775 * A - 1.291485548 * B, 3);

  return [
    4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3,
    -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3,
    -0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3,
  ];
}

function inGamut(color: Oklch): boolean {
  return linearOf(color).every((channel) => channel >= -1e-4 && channel <= 1 + 1e-4);
}

/**
 * Le `#rrggbb` d'une couleur OKLCH.
 *
 * Hors gamut, c'est la **chroma** qui cède, jamais la clarté ni la teinte : la
 * clarté porte le contraste qu'on vient de régler, la teinte porte l'identité.
 * Une couleur trop saturée pour l'écran ressort un peu plus sage, pas plus
 * claire ni d'une autre couleur.
 */
export function fromOklch(color: Oklch): string {
  const target = { ...color, l: Math.min(1, Math.max(0, color.l)) };

  if (!inGamut(target)) {
    let low = 0;
    let high = target.c;

    for (let step = 0; step < 24; step++) {
      const mid = (low + high) / 2;

      if (inGamut({ ...target, c: mid })) {
        low = mid;
      } else {
        high = mid;
      }
    }

    target.c = low;
  }

  return hexOf(linearOf(target).map(fromLinear));
}

/**
 * `color` placée par rapport à `base` comme `model` l'est par rapport à `reference`.
 *
 * C'est la dérivation des thèmes Kadens. La gamme classique est faite à la main
 * autour du rouge (`primary` → `primaryHover`, `primaryTint`…) ; on mesure
 * l'écart de chaque dérivée à son rouge, et on applique le même écart à la
 * couleur choisie. Corollaire voulu : avec le rouge classique en entrée, on
 * retrouve la gamme classique.
 *
 * La clarté se reporte en **proportion** de la course qui reste (vers le blanc
 * si la dérivée est plus claire, vers le noir sinon) plutôt qu'en écart brut :
 * un voile à 95 % de clarté reste un voile, même tiré d'une couleur déjà claire,
 * au lieu de déborder au-delà du blanc.
 */
export function shiftLike(base: string, reference: string, model: string): string {
  const b = toOklch(base);
  const r = toOklch(reference);
  const m = toOklch(model);

  const l =
    m.l >= r.l
      ? b.l + ((1 - b.l) * (m.l - r.l)) / Math.max(1e-6, 1 - r.l)
      : (b.l * m.l) / Math.max(1e-6, r.l);

  // Une référence presque grise ne dit rien d'une proportion de chroma.
  const c = r.c > 0.02 ? (b.c * m.c) / r.c : b.c;

  return fromOklch({ l, c, h: b.h + (m.h - r.h) });
}

/** La même couleur, à une autre clarté. */
export function withLightness(hex: string, l: number): string {
  return fromOklch({ ...toOklch(hex), l });
}

/**
 * Éclaircit ou assombrit `hex` jusqu'à ce que `holds` soit vrai.
 *
 * Le sens est donné, pas deviné : c'est l'appelant qui sait si la couleur doit
 * s'éloigner d'un fond sombre ou d'un fond clair. La recherche avance par pas
 * de clarté OKLCH ; elle s'arrête au blanc ou au noir, et rend alors la couleur
 * la plus poussée — la suite de contraste dira si une entrée y échoue encore.
 */
export function pushUntil(
  hex: string,
  direction: 'lighter' | 'darker',
  holds: (candidate: string) => boolean,
): string {
  if (holds(hex)) {
    return hex;
  }

  const start = toOklch(hex);
  const step = direction === 'lighter' ? 0.005 : -0.005;
  let candidate = hex;

  for (let l = start.l + step; l >= 0 && l <= 1; l += step) {
    candidate = fromOklch({ ...start, l });

    if (holds(candidate)) {
      return candidate;
    }
  }

  return direction === 'lighter' ? fromOklch({ ...start, l: 1 }) : fromOklch({ ...start, l: 0 });
}

/** Mélange deux `#rrggbb` en sRGB : `ratio` de la première. Le `color-mix()` du web. */
export function mixHex(first: string, second: string, ratio: number): string {
  const a = rgbOf(first);
  const b = rgbOf(second);

  return hexOf(a.map((value, index) => Math.round(value * ratio + b[index] * (1 - ratio))));
}
