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
 *   change rien au dessin sur un fond uni.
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

/** Le dessin, lisible par `react-native-svg`. */
export function prepareBadgeSvg(svg: string): string {
  const texts = svg.replace(
    /<text\b([^>]*?)\sstyle="([^"]*)"([^>]*)>([\s\S]*?)<\/text>/g,
    (_, before: string, style: string, after: string, content: string) => {
      const { attributes, uppercase } = textAttributes(style);
      const body = uppercase ? upper(`>${content}<`).slice(1, -1) : content;

      return `<text${before} ${attributes}${after}>${body}</text>`;
    },
  );

  // Les autres styles ne disent rien que `react-native-svg` sache rendre.
  return texts.replace(/\sstyle="[^"]*"/g, '');
}
