import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import getDevServer from 'react-native/Libraries/Core/Devtools/getDevServer';

import { BadgeArt, BadgeUnlock, Button, EmptyState, FilterChip, Header } from '@/components';
import type { BadgeUnlock as Unlock } from '@/db';
import { badgeCue, useBadgeFeedback } from '@/session';
import { space, text, themed, useStyles } from '@/theme';

const FILTERS = [
  { key: 'all', label: 'Tous', keep: () => true },
  { key: 'tier', label: 'Paliers', keep: (b: Unlock) => b.family === 'tier' },
  { key: 'feat', label: 'Exploits', keep: (b: Unlock) => b.family === 'feat' },
  { key: 'event', label: 'Événements', keep: (b: Unlock) => b.family === 'event' },
  { key: 'title', label: 'Titres', keep: (b: Unlock) => b.family === 'title' },
  { key: 'secret', label: 'Secrets', keep: (b: Unlock) => b.secret },
];

/**
 * **Développement seulement** : tous les badges du catalogue, rejoués à la
 * demande par le vrai écran de déblocage. La racine ne déclare la route que
 * sous `__DEV__`.
 *
 * Rien n'est gagné ni écrit : les badges viennent de Metro
 * (`tools/dev-badges.js`), restent en mémoire, et ne passent ni par la file de
 * célébration ni par le serveur. Toucher un badge lance la suite depuis lui.
 */
export default function DevBadgesScreen() {
  const styles = useStyles(sheets);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [badges, setBadges] = useState<Unlock[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState('all');
  const [animated, setAnimated] = useState(true);
  const [index, setIndex] = useState<number | null>(null);
  // Le badge touché ouvre la série : c'est lui qui joue la signature.
  const [start, setStart] = useState(0);
  const cell = Math.floor((width - space[8] * 2 - space[4] * 2) / 3);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        const response = await fetch(`${getDevServer().url}_kadens/badges`);
        if (!response.ok) {
          throw new Error(`Metro répond ${response.status}`);
        }
        const all = (await response.json()) as Unlock[];
        if (!cancelled) {
          setBadges(all);
        }
      } catch (reason) {
        if (!cancelled) {
          setError(String(reason));
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const shown = useMemo(() => {
    const keep = FILTERS.find((f) => f.key === filter)?.keep ?? (() => true);

    return (badges ?? []).filter(keep);
  }, [badges, filter]);

  const current = index === null ? undefined : shown[index];
  const stop = () => setIndex(null);
  const playFrom = (at: number) => {
    setStart(at);
    setIndex(at);
  };

  return (
    <View style={styles.screen}>
      <Header eyebrow="Développement" title="Test des badges" onBack={() => router.back()} />
      <FlatList
        data={shown}
        numColumns={3}
        keyExtractor={(badge) => `${badge.key}-${badge.level}`}
        columnWrapperStyle={styles.row}
        contentContainerStyle={[styles.page, { paddingBottom: space[8] + insets.bottom }]}
        initialNumToRender={12}
        windowSize={5}
        ListHeaderComponent={
          <View style={styles.head}>
            <View style={styles.filters}>
              {FILTERS.map((f) => (
                <FilterChip
                  key={f.key}
                  label={f.label}
                  selected={f.key === filter}
                  onPress={() => setFilter(f.key)}
                />
              ))}
            </View>
            <FilterChip
              label={animated ? 'Avec animation' : 'Sans animation (état final)'}
              selected={animated}
              onPress={() => setAnimated(!animated)}
            />
            <Button
              label={`Tout jouer (${shown.length})`}
              block
              disabled={shown.length === 0}
              onPress={() => playFrom(0)}
            />
          </View>
        }
        ListEmptyComponent={
          error !== null ? (
            <EmptyState
              title="Catalogue introuvable"
              hint={`Relance Metro, et vérifie que le dépôt kadens est à côté. ${error}`}
            />
          ) : null
        }
        renderItem={({ item, index: at }) => (
          <Pressable
            onPress={() => playFrom(at)}
            accessibilityRole="button"
            accessibilityLabel={`${item.name}, ${item.levelLabel ?? item.description}`}
            style={({ pressed }) => [styles.cell, { width: cell }, pressed && styles.pressed]}
          >
            <BadgeArt svg={item.svg} width={cell} />
            <Text style={styles.name} numberOfLines={1} adjustsFontSizeToFit>
              {item.name}
            </Text>
            <Text style={styles.meta}>
              {item.svg === null ? 'Dessin manquant' : (item.levelLabel ?? item.description)}
            </Text>
          </Pressable>
        )}
      />

      {current !== undefined && index !== null && (
        <Modal
          visible
          statusBarTranslucent
          navigationBarTranslucent
          animationType="fade"
          onRequestClose={stop}
        >
          <Scene
            key={`${current.key}-${current.level}`}
            badge={current}
            reduced={!animated}
            first={index === start}
            remaining={shown.length - 1 - index}
            onContinue={() => setIndex(index + 1 < shown.length ? index + 1 : null)}
          />
          <Pressable
            onPress={stop}
            accessibilityRole="button"
            accessibilityLabel="Arrêter"
            style={[styles.stop, { top: insets.top }]}
          >
            <Text style={styles.stopLabel}>
              {index + 1}/{shown.length} ✕
            </Text>
          </Pressable>
        </Modal>
      )}
    </View>
  );
}

/** Un badge et son lecteur, remontés ensemble, comme dans la vraie célébration. */
function Scene({
  first,
  remaining,
  ...scene
}: {
  badge: Unlock;
  reduced: boolean;
  first: boolean;
  remaining: number;
  onContinue: () => void;
}) {
  const [cue] = useState(() => badgeCue({ first, remaining }));
  const feedback = useBadgeFeedback(cue);

  return <BadgeUnlock {...scene} {...feedback} />;
}

const sheets = themed((c) => ({
  screen: { flex: 1, backgroundColor: c.bg },
  page: { padding: space[8], gap: space[6] },
  head: { gap: space[4] },
  filters: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: space[2] },
  row: { gap: space[4] },
  cell: { alignItems: 'center' as const, gap: space[1] },
  pressed: { opacity: 0.7 },
  name: {
    ...text.action,
    color: c.text,
    alignSelf: 'stretch' as const,
    textAlign: 'center' as const,
  },
  meta: { ...text.eyebrow, color: c.textSecondary, textAlign: 'center' as const },
  stop: { position: 'absolute' as const, right: 0, padding: space[5] },
  stopLabel: { ...text.eyebrow, color: c.badgeCream },
}));
