/**
 * L'annonce du KondenC, le récap annuel (#142), en tête d'« Aujourd'hui ».
 *
 * Le récap se lit sur le site : la bannière est tout ce que l'app en montre, et
 * l'icône dit qu'on en sort. Même aplat encre et même tampon « Bêta » que sur
 * l'accueil du site.
 */

import { Pressable, Text, View } from 'react-native';

import type { KondencInvite } from '@/db';
import { layout, space, text, themed, useColors, useStyles } from '@/theme';

import { Icon } from './Icon';

export type KondencBannerProps = {
  invite: KondencInvite;
  onPress: () => void;
  testID?: string;
};

export function KondencBanner({ invite, onPress, testID }: KondencBannerProps) {
  const styles = useStyles(sheets);
  const colors = useColors();
  const detail = invite.ongoing ? 'Ton année, condensée.' : 'Ton année est complète.';

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="link"
      accessibilityLabel={`KondenC ${invite.year}${invite.beta ? ', version bêta' : ''}. ${detail} Ouvrir sur le site.`}
      style={({ pressed }) => [styles.banner, pressed && styles.pressed]}
      testID={testID}
    >
      <View style={styles.copy}>
        <Text style={styles.title}>{`KondenC ${invite.year}`}</Text>
        <Text style={styles.detail}>{detail}</Text>
      </View>
      {invite.beta ? (
        <View style={styles.stamp}>
          <Text style={styles.stampLabel}>Bêta</Text>
        </View>
      ) : null}
      <Icon name="external-link" size={18} color={colors.onInk} />
    </Pressable>
  );
}

const sheets = themed((c) => ({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[6],
    minHeight: layout.touchTarget,
    paddingVertical: space[6],
    paddingHorizontal: space[8],
    backgroundColor: c.surfaceInk,
  },
  pressed: { backgroundColor: c.surfaceInkHover },
  copy: { flex: 1, gap: space[1] },
  title: { ...text.pageTitle, color: c.onInk },
  detail: { ...text.captionStrong, color: c.onInk },
  stamp: {
    paddingVertical: space[1],
    paddingHorizontal: space[3],
    borderWidth: 2,
    borderColor: c.onInk,
    transform: [{ rotate: '-6deg' }],
  },
  stampLabel: { ...text.action, color: c.onInk },
}));
