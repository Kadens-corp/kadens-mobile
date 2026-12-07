/**
 * Le site web, pour le bundle publié : ses vraies feuilles de style, et les deux
 * seules choses qu'elles ne portent pas.
 *
 * Aucun composant du site n'est réécrit ici. Le site est du HTML avec des classes
 * `.kd-*` : c'est ainsi qu'une maquette doit l'écrire, pour repartir en Twig.
 */

import type { ReactNode } from 'react';

/** Les SVG figés du site, injectés au build : `lucide:dumbbell` -> son tracé. */
declare const __SITE_ICONS__: Record<string, { viewBox: string; body: string }>;

/** Le logo du site en 48 px, en `data:`. */
declare const __SITE_LOGO__: string;

export type SiteProps = {
  /** Le contenu de `<body>` : `<header className="kd-header">`, `<main className="kd-page">`… */
  children?: ReactNode;
};

/**
 * Le `<body>` du site : fond papier, encre, Barlow, liens rouges. Toute page ou
 * tout fragment du site va dedans. Ne contient jamais un composant mobile.
 */
export function Site({ children }: SiteProps) {
  return <div className="kd-site">{children}</div>;
}

export type SiteIconProps = {
  /** Le nom passé à `ux_icon()` dans Twig : `lucide:dumbbell`, `kadens:feeling-4`. */
  name: string;
  className?: string;
};

/** Le pendant de `ux_icon()` : le SVG figé du site, à la taille et à la couleur du texte. */
export function SiteIcon({ name, className }: SiteIconProps) {
  const icon = __SITE_ICONS__[name];

  if (!icon) {
    return null;
  }

  return (
    <svg
      viewBox={icon.viewBox}
      width="1em"
      height="1em"
      fill="currentColor"
      aria-hidden="true"
      className={className}
      dangerouslySetInnerHTML={{ __html: icon.body }}
    />
  );
}

/** Tous les noms que `SiteIcon` connaît. */
export const siteIconNames: string[] = Object.keys(__SITE_ICONS__);

/** Le logo du site, pour `<img src={siteLogo}>` dans `.kd-brand`. */
export const siteLogo: string = __SITE_LOGO__;
