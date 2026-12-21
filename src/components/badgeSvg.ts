/**
 * Les dessins des badges (#145) arrivent tels que le web les pose en ligne :
 * leurs textes empruntent les polices de l'app par `var(--font-*)`, passent en
 * capitales par `text-transform`, et quelques tampons se fondent au papier par
 * `mix-blend-mode`. `react-native-svg` ne lit aucun de ces styles CSS.
 *
 * Ce module traduit, une fois par dessin :
 * - la police et la graisse deviennent le nom d'une police chargée
 *   (`barlow-condensed-800`), en attribut `font-family` ;
 * - la taille et l'espacement deviennent des attributs, l'espacement en `em`
 *   converti en unités du dessin ;
 * - `text-transform: uppercase` met le texte lui-même en capitales (les
 *   entités `&amp;` restent intactes) ;
 * - le reste des styles (affichage, débordement, fondu) est retiré : il ne
 *   change rien au dessin sur un fond uni ;
 * - un `<svg>` imbriqué devient un `<g transform>` (cf. `flattenNestedSvg`) ;
 * - les filtres d'encre et de texture des tampons sont résolus à la main
 *   (cf. `resolveFilters`) ;
 * - le centrage d'un texte en arc remonte du `<textPath>` au `<text>`.
 *
 * Pur et sans React : testé seul.
 */

const FACES: Record<string, Record<number, string>> = {
  display: {
    500: 'barlow-condensed-500',
    600: 'barlow-condensed-600',
    700: 'barlow-condensed-700',
    800: 'barlow-condensed-800',
  },
  body: { 400: 'barlow-400', 500: 'barlow-500', 600: 'barlow-600', 700: 'barlow-700' },
  mono: { 400: 'ibm-plex-mono-400', 500: 'ibm-plex-mono-500', 600: 'ibm-plex-mono-600' },
};

const STACKS: Record<string, string> = {
  'var(--font-display)': 'display',
  'var(--font-mono)': 'mono',
  'var(--font-body)': 'body',
  'var(--font-sans)': 'body',
};

/** La police chargée la plus proche de la graisse demandée. */
export function fontFor(stack: string, weight: number): string {
  const faces = FACES[STACKS[stack] ?? 'body'];
  const available = Object.keys(faces).map(Number);
  const closest = available.reduce((best, w) =>
    Math.abs(w - weight) < Math.abs(best - weight) ? w : best,
  );

  return faces[closest];
}

function declarations(style: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const part of style.split(';')) {
    const at = part.indexOf(':');
    if (at > 0) {
      // La dernière déclaration gagne, comme en CSS.
      map.set(part.slice(0, at).trim().toLowerCase(), part.slice(at + 1).trim());
    }
  }

  return map;
}

function upper(content: string): string {
  return content.replace(
    />([^<]+)</g,
    (_, text: string) =>
      `>${text.replace(/&[a-z0-9#]+;|[^&]+/gi, (chunk) => (chunk.startsWith('&') && chunk.endsWith(';') ? chunk : chunk.toUpperCase()))}<`,
  );
}

function textAttributes(style: string): { attributes: string; uppercase: boolean } {
  const css = declarations(style);
  const size = parseFloat(css.get('font-size') ?? '16');
  const weight = parseInt(css.get('font-weight') ?? '400', 10);
  const parts: string[] = [];

  if (css.has('font-family')) {
    parts.push(`font-family="${fontFor(css.get('font-family') ?? '', weight)}"`);
  }
  if (css.has('font-size')) {
    parts.push(`font-size="${size}"`);
  }

  const spacing = css.get('letter-spacing');
  if (spacing !== undefined) {
    const value = spacing.endsWith('em') ? parseFloat(spacing) * size : parseFloat(spacing);
    if (Number.isFinite(value)) {
      parts.push(`letter-spacing="${Math.round(value * 100) / 100}"`);
    }
  }

  return { attributes: parts.join(' '), uppercase: css.get('text-transform') === 'uppercase' };
}

function attribute(tag: string, name: string): number | null {
  const match = new RegExp(`\\s${name}="([^"]*)"`).exec(tag);
  const value = match ? parseFloat(match[1]) : NaN;

  return Number.isFinite(value) ? value : null;
}

/**
 * Un `<svg>` imbriqué (l'icône posée au centre de certaines médailles) devient
 * un groupe déplacé et mis à l'échelle. `react-native-svg` en fait une vue
 * native à part sur Android : l'icône et tout ce qui la suit dans le dessin ne
 * se peignaient pas. Ces icônes débordent (`overflow="visible"`), le groupe ne
 * découpe donc rien de moins que l'original.
 */
function flattenNestedSvg(svg: string): string {
  const rootEnd = svg.indexOf('>') + 1;
  const close = svg.lastIndexOf('</svg>');
  if (rootEnd === 0 || close < rootEnd) {
    return svg;
  }

  const inner = svg
    .slice(rootEnd, close)
    .replace(/<svg\b([^>]*)>([\s\S]*?)<\/svg>/g, (_, tag: string, content: string) => {
      const x = attribute(tag, 'x') ?? 0;
      const y = attribute(tag, 'y') ?? 0;
      const box = /\sviewBox="([^"]*)"/
        .exec(tag)?.[1]
        .trim()
        .split(/[\s,]+/)
        .map(Number);
      const width = attribute(tag, 'width');
      const height = attribute(tag, 'height');
      const steps = [`translate(${x} ${y})`];

      if (box?.length === 4 && box.every(Number.isFinite) && box[2] > 0 && box[3] > 0) {
        steps.push(`scale(${(width ?? box[2]) / box[2]} ${(height ?? box[3]) / box[3]})`);
        if (box[0] !== 0 || box[1] !== 0) {
          steps.push(`translate(${-box[0]} ${-box[1]})`);
        }
      }

      return `<g transform="${steps.join(' ')}">${content}</g>`;
    });

  return svg.slice(0, rootEnd) + inner + svg.slice(close);
}

interface Ink {
  color: string;
  slope: number;
  intercept: number;
  /** La région du filtre, en unités du dessin : celle du masque et de l'aplat. */
  region: string;
}

/** Luminance d'une couleur `#rgb` ou `#rrggbb`, dans l'espace sRGB du filtre. */
function luminance(color: string): number | null {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color.trim())?.[1];
  if (hex === undefined) {
    return null;
  }

  const full = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex;
  const [r, g, b] = [0, 2, 4].map((at) => parseInt(full.slice(at, at + 2), 16) / 255);

  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * L'encre que le filtre laisse à une couleur, en gris : blanc, elle couvre ;
 * noir, elle est découpée. C'est la luminance que lit le masque.
 */
function coverage(color: string, ink: Ink): string {
  const light = luminance(color);
  if (light === null) {
    return color;
  }

  const alpha = Math.min(1, Math.max(0, ink.slope * light + ink.intercept));
  const level = Math.round(alpha * 255)
    .toString(16)
    .padStart(2, '0');

  return `#${level}${level}${level}`;
}

function toCoverage(markup: string, ink: Ink): string {
  return markup.replace(
    /\b(fill|stroke)="([^"]*)"/g,
    (_, name: string, color: string) => `${name}="${coverage(color, ink)}"`,
  );
}

/** Où se ferme l'élément `tag` ouvert juste avant `from`. */
function closingOf(svg: string, tag: string, from: number): number {
  const tags = new RegExp(`<(/?)${tag}\\b[^>]*?(/?)>`, 'g');
  tags.lastIndex = from;
  let depth = 1;
  for (let t = tags.exec(svg); t !== null; t = tags.exec(svg)) {
    if (t[2] === '/') {
      continue;
    }
    depth += t[1] === '/' ? -1 : 1;
    if (depth === 0) {
      return t.index;
    }
  }

  return svg.length;
}

/**
 * Les tampons d'exploit et quelques secrets passent par deux filtres SVG, que
 * `react-native-svg` ne peint pas : l'élément filtré disparaissait en entier.
 *
 * - **L'encre** (`feFlood` + `feFuncA`) repeint le pictogramme, dessiné clair,
 *   dans la couleur du tampon : l'opacité suit la luminance de chaque couleur,
 *   et un détail sombre posé sur du clair se **découpe** (le « 100 » du disque).
 *   Le groupe devient donc un masque de luminance sur un aplat d'encre ; le
 *   rendre transparent ne suffit pas, le clair dessous resterait plein.
 * - **La texture** (`feTurbulence`, `feDisplacementMap`) use les bords : on la
 *   retire, le tampon reste lisible, simplement plus net.
 */
function resolveFilters(svg: string): string {
  const inks = new Map<string, Ink>();
  const source = svg.replace(
    /<filter\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/filter>/g,
    (whole, id: string, body: string) => {
      const floods = [...body.matchAll(/flood-color="([^"]+)"/g)].map((m) => m[1]);
      const funcA = /<feFuncA\b[^>]*>/.exec(body)?.[0];
      if (funcA !== undefined && floods.length > 0) {
        const tag = whole.slice(0, whole.indexOf('>') + 1);
        inks.set(id, {
          color: floods[floods.length - 1],
          slope: attribute(funcA, 'slope') ?? 1,
          intercept: attribute(funcA, 'intercept') ?? 0,
          region:
            `x="${attribute(tag, 'x') ?? 0}" y="${attribute(tag, 'y') ?? 0}" ` +
            `width="${attribute(tag, 'width') ?? 200}" height="${attribute(tag, 'height') ?? 250}"`,
        });
      }

      return '';
    },
  );

  const filtered = /<([a-zA-Z][\w-]*)\b([^>]*?)\sfilter="url\(#([^)]+)\)"([^>]*)>/g;
  let out = '';
  let copied = 0;
  for (let match = filtered.exec(source); match !== null; match = filtered.exec(source)) {
    const [whole, tag, before, id, after] = match;
    const open = `<${tag}${before}${after}>`;
    const ink = inks.get(id);
    out += source.slice(copied, match.index);
    copied = match.index + whole.length;

    if (ink === undefined || after.trimEnd().endsWith('/')) {
      out += open;
      continue;
    }

    // Une forme sans remplissage déclaré reste noire : le masque la découpe,
    // comme le filtre.
    const end = closingOf(source, tag, copied);
    out +=
      `${toCoverage(open, ink)}<mask id="${id}-ink" maskUnits="userSpaceOnUse" ${ink.region}>` +
      `${toCoverage(source.slice(copied, end), ink)}</mask>` +
      `<rect ${ink.region} fill="${ink.color}" mask="url(#${id}-ink)"/>`;
    copied = end;
    filtered.lastIndex = end;
  }

  return out + source.slice(copied);
}

/** Le dessin, lisible par `react-native-svg`. */
export function prepareBadgeSvg(svg: string): string {
  const texts = flattenNestedSvg(resolveFilters(svg)).replace(
    /<text\b([^>]*?)\sstyle="([^"]*)"([^>]*)>([\s\S]*?)<\/text>/g,
    (_, before: string, style: string, after: string, content: string) => {
      const { attributes, uppercase } = textAttributes(style);
      const body = uppercase ? upper(`>${content}<`).slice(1, -1) : content;

      return `<text${before} ${attributes}${after}>${body}</text>`;
    },
  );

  // Les autres styles ne disent rien que `react-native-svg` sache rendre.
  return (
    texts
      .replace(/\sstyle="[^"]*"/g, '')
      // Le centrage d'un texte en arc ne se lit que sur `<text>` : posé sur
      // `<textPath>`, il est ignoré et le texte part du milieu de l'arc.
      .replace(
        /<text\b([^>]*)>(\s*<textPath\b[^>]*?)\stext-anchor="([^"]*)"/g,
        '<text$1 text-anchor="$3">$2',
      )
  );
}

/** Le contour cousu, le même sur tous les écussons d'événement (cadre 200 × 250). */
export const SEAM_POINTS = '100,48 169.3,88 169.3,168 100,208 30.7,168 30.7,88';

/** Six côtés de 80 unités. */
export const SEAM_LENGTH = 480;

/**
 * Sort la couture du dessin pour la coudre à l'écran : le dessin sans elle, et
 * sa couleur. `null` si l'écusson n'en a pas.
 */
export function splitSeam(svg: string): { svg: string; color: string } | null {
  for (const [tag] of svg.matchAll(/<polygon\b[^>]*?(?:\/>|>\s*<\/polygon>)/g)) {
    const color = /\sstroke="([^"]+)"/.exec(tag)?.[1];
    if (
      tag.includes(`points="${SEAM_POINTS}"`) &&
      tag.includes('stroke-dasharray=') &&
      color !== undefined
    ) {
      return { svg: svg.replace(tag, ''), color };
    }
  }

  return null;
}

const CRACK = '108,0 92,75 112,112 88,155 106,195 96,250';

/** La moitié d'un cachet de cire, découpée le long de la cassure. */
export function halfOfSeal(svg: string, side: 'left' | 'right'): string {
  const start = svg.indexOf('>') + 1;
  const end = svg.lastIndexOf('</svg>');
  if (start === 0 || end < start) {
    return svg;
  }

  const edge = side === 'left' ? -20 : 220;

  return (
    `${svg.slice(0, start)}<defs><clipPath id="half">` +
    `<polygon points="${edge},0 ${CRACK} ${edge},250"/></clipPath></defs>` +
    `<g clip-path="url(#half)">${svg.slice(start, end)}</g>${svg.slice(end)}`
  );
}
