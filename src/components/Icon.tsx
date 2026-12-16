/**
 * Les icônes de l'app — jeu **Lucide**, figé en local (KL-37).
 *
 * Le dépôt web fige les siennes dans `assets/icons/lucide/` plutôt que de les
 * chercher sur le réseau, et pose la règle : toute nouvelle icône s'importe
 * localement (`php bin/console ux:icons:import lucide:<nom>`). Ce fichier est le
 * pendant natif de cette règle. Les tracés ci-dessous sont **recopiés tels
 * quels** depuis ces fichiers-là, clé comprise : un `git grep calendar-days`
 * dans les deux dépôts doit tomber sur le même dessin.
 *
 * Pourquoi des formes typées plutôt que des chaînes SVG : `react-native-svg` ne
 * sait pas parser un document, il rend des composants. Convertir les `rect` et
 * `circle` de Lucide en `d` de chemin les rendrait illisibles et non
 * comparables à la source — la seule chose qu'on ne peut pas se permettre pour
 * un fichier dont l'intérêt est justement d'être vérifiable ligne à ligne.
 *
 * Les attributs communs à tout Lucide (viewBox 24, trait de 2, bouts et
 * jointures ronds, aucun remplissage) sont portés une fois par `<Svg>`. Ne pas
 * les recopier par icône : c'est ce qui garantit qu'une icône ajoutée ressemble
 * aux autres.
 *
 * ## Une seule icône pleine : la couronne
 *
 * Le record se marque d'une couronne **remplie** (`SOLID`), pas d'un contour.
 * À 12 ou 18 points, le trait de 2 d'un contour bouche les pointes et la
 * couronne se lit comme une tache ; pleine, elle reste une couronne. C'est le
 * seul glyphe de l'app qui célèbre au lieu d'agir, et le seul à se peindre
 * plein. Le tracé, lui, reste celui de Lucide au caractère près : le web le
 * remplit de la même façon, en CSS (`.kd-icon--solid`), sans toucher au fichier
 * importé.
 */

import Svg, { Circle, Path, Rect } from 'react-native-svg';

/** Une primitive de dessin Lucide. Rien d'autre n'apparaît dans le jeu utilisé. */
type Shape =
  | { d: string }
  | { cx: number; cy: number; r: number }
  | { x: number; y: number; width: number; height: number; rx: number };

const ICONS = {
  /** Aujourd'hui. La même que « Calendrier » dans la barre du web. */
  'calendar-days': [
    { d: 'M8 2v4m8-4v4' },
    { x: 3, y: 4, width: 18, height: 18, rx: 2 },
    { d: 'M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01' },
  ],
  /** Historique. */
  history: [
    { d: 'M3 12a9 9 0 1 0 9-9a9.75 9.75 0 0 0-6.74 2.74L3 8' },
    { d: 'M3 3v5h5m4-1v5l4 2' },
  ],
  /** Réglages. La même que « Paramètres » dans le menu de compte du web. */
  'settings-2': [{ d: 'M14 17H5M19 7h-9' }, { cx: 17, cy: 17, r: 3 }, { cx: 7, cy: 7, r: 3 }],
  /** Retour arrière. */
  'arrow-left': [{ d: 'm12 19l-7-7l7-7m7 7H5' }],
  /** Le repos automatique, actif. */
  timer: [{ d: 'M10 2h4m-2 12l3-3' }, { cx: 12, cy: 14, r: 8 }],
  /** Sortir de l'app : la page d'installation, ouverte dans le navigateur (KL-43). */
  'external-link': [
    { d: 'M15 3h6v6m-11 5L21 3m-3 10v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6' },
  ],
  /**
   * La poignée de déplacement d'un exercice, en mode rangement (KL-52). Le même
   * dessin que le compositeur web, qui l'emploie déjà au même endroit.
   */
  'grip-vertical': [
    { cx: 9, cy: 12, r: 1 },
    { cx: 9, cy: 5, r: 1 },
    { cx: 9, cy: 19, r: 1 },
    { cx: 15, cy: 12, r: 1 },
    { cx: 15, cy: 5, r: 1 },
    { cx: 15, cy: 19, r: 1 },
  ],
  /** Le repos automatique, débranché. Barrée, comme tous les `*-off` de Lucide. */
  'timer-off': [
    {
      d: 'M10 2h4m-9.4 9a8 8 0 0 0 1.7 8.7a8 8 0 0 0 8.7 1.7m-7.6-14a8 8 0 0 1 10.3 1a8 8 0 0 1 .9 10.2M2 2l20 20M12 12v-2',
    },
  ],
  /**
   * Le record battu : sur la série qui le porte, sur l'exercice, dans
   * l'historique et à la clôture. Peinte pleine (`SOLID`, voir l'en-tête).
   */
  crown: [
    {
      d: 'M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294zM5 21h14',
    },
  ],
  /** Voir le mouvement d'un exercice illustré : le même œil que la séance web. */
  eye: [
    {
      d: 'M2.062 12.348a1 1 0 0 1 0-.696a10.75 10.75 0 0 1 19.876 0a1 1 0 0 1 0 .696a10.75 10.75 0 0 1-19.876 0',
    },
    { cx: 12, cy: 12, r: 3 },
  ],
  /** Relancer le fondu des images d'un exercice. */
  play: [
    { d: 'M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z' },
  ],
  /** Mettre le fondu en pause, sur l'image affichée. */
  pause: [
    { x: 14, y: 3, width: 5, height: 18, rx: 1 },
    { x: 5, y: 3, width: 5, height: 18, rx: 1 },
  ],
  /** Coché : la séance faite, dans la liste et sur l'en-tête de clôture (#19). */
  check: [{ d: 'M20 6L9 17l-5-5' }],
  /** Tout resynchroniser, dans les réglages : la base repart du serveur. */
  'refresh-cw': [
    { d: 'M3 12a9 9 0 0 1 9-9a9.75 9.75 0 0 1 6.74 2.74L21 8' },
    { d: 'M21 3v5h-5m5 4a9 9 0 0 1-9 9a9.75 9.75 0 0 1-6.74-2.74L3 16' },
    { d: 'M8 16H3v5' },
  ],

  // --- Les activités (#19) ------------------------------------------------
  //
  // Le couple icône/activité est celui du macro web `activity.icon()`
  // (`templates/components/_activity.html.twig`), qui en est la source : une
  // activité se lit par son icône, toujours présente, avant sa couleur.

  /** Salle de sport. */
  dumbbell: [
    {
      d: 'M17.596 12.768a2 2 0 1 0 2.829-2.829l-1.768-1.767a2 2 0 0 0 2.828-2.829l-2.828-2.828a2 2 0 0 0-2.829 2.828l-1.767-1.768a2 2 0 1 0-2.829 2.829zM2.5 21.5l1.4-1.4M20.1 3.9l1.4-1.4M5.343 21.485a2 2 0 1 0 2.829-2.828l1.767 1.768a2 2 0 1 0 2.829-2.829l-6.364-6.364a2 2 0 1 0-2.829 2.829l1.768 1.767a2 2 0 0 0-2.828 2.829zM9.6 14.4l4.8-4.8',
    },
  ],
  /** Course à pied. */
  footprints: [
    {
      d: 'M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0m16 4v-2.38c0-2.12 1.03-3.12 1-5.62c-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0m-4-3h4M4 13h4',
    },
  ],
  /** Natation. */
  waves: [
    {
      d: 'M2 6c.6.5 1.2 1 2.5 1C7 7 7 5 9.5 5c2.6 0 2.4 2 5 2c2.5 0 2.5-2 5-2c1.3 0 1.9.5 2.5 1M2 12c.6.5 1.2 1 2.5 1c2.5 0 2.5-2 5-2c2.6 0 2.4 2 5 2c2.5 0 2.5-2 5-2c1.3 0 1.9.5 2.5 1M2 18c.6.5 1.2 1 2.5 1c2.5 0 2.5-2 5-2c2.6 0 2.4 2 5 2c2.5 0 2.5-2 5-2c1.3 0 1.9.5 2.5 1',
    },
  ],
  /** Cyclisme. */
  bike: [
    { cx: 18.5, cy: 17.5, r: 3.5 },
    { cx: 5.5, cy: 17.5, r: 3.5 },
    { cx: 15, cy: 5, r: 1 },
    { d: 'M12 17.5V14l-3-3l4-3l2 3h2' },
  ],
  /** Mobilité. */
  'person-standing': [{ cx: 12, cy: 5, r: 1 }, { d: 'm9 20l3-6l3 6M6 8l6 2l6-2m-6 2v4' }],
  /** Autre activité. */
  'circle-dot': [
    { cx: 12, cy: 12, r: 10 },
    { cx: 12, cy: 12, r: 1 },
  ],
} as const satisfies Record<string, readonly Shape[]>;

export type IconName = keyof typeof ICONS;

/**
 * Les icônes qui se remplissent de leur couleur au lieu de n'en tracer que le
 * contour. Une seule, et l'en-tête dit pourquoi : ne pas en ajouter une pour
 * « faire plus plein » — c'est le contraste plein / contour qui fait lire la
 * couronne comme une distinction.
 */
const SOLID: ReadonlySet<IconName> = new Set<IconName>(['crown']);

export type IconProps = {
  name: IconName;
  /** Côté du carré, en points. 19 dans la barre basse, comme le web. */
  size?: number;
  /**
   * Toujours un token (règle 1). Passé en `stroke` : les tracés Lucide sont des
   * traits, pas des aplats. Seules les icônes de `SOLID` le reçoivent aussi en
   * `fill`.
   */
  color: string;
};

export function Icon({ name, size = 20, color }: IconProps) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={SOLID.has(name) ? color : 'none'}
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      // L'icône ne dit jamais rien de plus que le libellé à côté d'elle : elle
      // sort de l'arbre d'accessibilité, sinon TalkBack lit deux fois la même
      // entrée de navigation.
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {ICONS[name].map((shape, index) => {
        if ('d' in shape) {
          return <Path key={index} d={shape.d} />;
        }

        if ('r' in shape) {
          return <Circle key={index} cx={shape.cx} cy={shape.cy} r={shape.r} />;
        }

        return (
          <Rect
            key={index}
            x={shape.x}
            y={shape.y}
            width={shape.width}
            height={shape.height}
            rx={shape.rx}
          />
        );
      })}
    </Svg>
  );
}
