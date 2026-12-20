import { useMemo } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { prepareBadgeSvg } from './badgeSvg';

/** Tous les dessins de badges partagent le même cadre, 200 × 250. */
export const BADGE_RATIO = 250 / 200;

export interface BadgeArtProps {
  /** Le SVG tel que le serveur le rend, `null` si le dessin manque. */
  svg: string | null | undefined;
  width: number;
  /** Pas encore gagné : le dessin en gris, comme sur le web. */
  locked?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Le dessin d'un badge (#145). Traduit une fois par dessin (`prepareBadgeSvg`),
 * jamais par rendu. Un dessin absent laisse sa place vide, à la bonne taille :
 * une grille ne se décale pas pour un fichier manquant.
 */
export function BadgeArt({ svg, width, locked = false, style }: BadgeArtProps) {
  const xml = useMemo(() => (svg ? prepareBadgeSvg(svg) : null), [svg]);
  const height = width * BADGE_RATIO;

  return (
    <View
      style={[{ width, height }, locked && { opacity: 0.45, filter: [{ grayscale: 1 }] }, style]}
      importantForAccessibility="no-hide-descendants"
    >
      {xml !== null && <SvgXml xml={xml} width={width} height={height} />}
    </View>
  );
}
