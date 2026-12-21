import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BadgeArt, Button, EmptyState, Header, Sheet } from '@/components';
import type { BadgeCard, BadgeTitle } from '@/db';
import { useBadgeShelf } from '@/session';
import { space, text, themed, useStyles } from '@/theme';

/**
 * La vitrine des badges (#145), la même que l'onglet « Badges » du profil web :
 * titres de ses ligues, badges gagnés, cachets des secrets à trouver, puis les
 * badges publics à gagner, grisés. Chaque badge s'ouvre dans une feuille.
 *
 * Elle lit la copie que la synchro a gardée (`badge_shelf`) : elle s'affiche
 * hors ligne, telle que le serveur l'a rendue au dernier passage. L'app ne
 * calcule rien, pas même une progression.
 */
export default function BadgesScreen() {
  const styles = useStyles(sheets);
  const shelf = useBadgeShelf();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [open, setOpen] = useState<Detail | null>(null);
  const cell = Math.floor((width - space[8] * 2 - space[4] * 2) / 3);

  const content = () => {
    if (shelf === undefined) {
      return null;
    }

    if (shelf === null) {
      return (
        <EmptyState
          title="Pas encore de badges ici"
          hint="Ils arrivent à la prochaine synchronisation."
        />
      );
    }

    if (!shelf.enabled) {
      return (
        <EmptyState title="Les badges arrivent bientôt" hint="Le jeu n’est pas encore lancé." />
      );
    }

    const earned = shelf.earned ?? [];

    return (
      <>
        <Text style={styles.count}>
          {earned.length} gagné{earned.length > 1 ? 's' : ''} · {shelf.titlesHeld ?? 0} titre
          {(shelf.titlesHeld ?? 0) > 1 ? 's' : ''}
        </Text>

        {(shelf.leagues ?? []).map((league) => (
          <View key={league.name} style={styles.section}>
            <Text style={styles.eyebrow}>Titres · {league.name}</Text>
            {league.active ? (
              league.titles.map((title) => (
                <TitleRow key={title.key} title={title} league={league.name} onOpen={setOpen} />
              ))
            ) : (
              <Text style={styles.note}>
                Les titres se disputent à partir de trois membres dans la ligue.
              </Text>
            )}
            {league.former.map((former) => (
              <Text key={`${former.name}-${former.since}`} style={styles.former}>
                Ancien {former.name}, du {shortDate(former.since)} au {shortDate(former.until)} ·{' '}
                {former.value}
              </Text>
            ))}
          </View>
        ))}

        <View style={styles.section}>
          <Text style={styles.eyebrow}>Gagnés</Text>
          {earned.length === 0 && (
            <Text style={styles.note}>Aucun badge pour l’instant. Ta prochaine séance compte.</Text>
          )}
          <View style={styles.grid}>
            {earned.map((card) => (
              <Cell key={card.key} card={card} width={cell} onOpen={setOpen} />
            ))}
            {Array.from({ length: shelf.secretsLeft ?? 0 }, (_, i) => (
              <View key={`seal-${i}`} style={[styles.cell, { width: cell }]}>
                <BadgeArt svg={shelf.seal} width={cell} />
                <Text style={styles.cellName}>???</Text>
                <Text style={styles.cellMeta}>À découvrir</Text>
              </View>
            ))}
          </View>
        </View>

        {(shelf.locked ?? []).map((group) => (
          <View key={group.family} style={styles.section}>
            <Text style={styles.eyebrow}>À gagner · {group.family}</Text>
            <View style={styles.grid}>
              {group.badges.map((card) => (
                <Cell key={card.key} card={card} width={cell} onOpen={setOpen} />
              ))}
            </View>
          </View>
        ))}
      </>
    );
  };

  return (
    <View style={styles.screen}>
      <Header eyebrow="Profil" title="Badges" onBack={() => router.back()} />
      <ScrollView
        contentContainerStyle={[styles.page, { paddingBottom: space[8] + insets.bottom }]}
      >
        {__DEV__ && (
          <Button
            label="Tester tous les badges"
            variant="secondary"
            onPress={() => router.push('/dev-badges')}
          />
        )}
        {content()}
      </ScrollView>
      <DetailSheet detail={open} onClose={() => setOpen(null)} />
    </View>
  );
}

/** Un nom de badge tient sur une ligne : trop long pour sa place, il rapetisse. */
const oneLine = { numberOfLines: 1, adjustsFontSizeToFit: true } as const;

type Detail =
  { kind: 'card'; card: BadgeCard } | { kind: 'title'; title: BadgeTitle; league: string };

function Cell({
  card,
  width,
  onOpen,
}: {
  card: BadgeCard;
  width: number;
  onOpen: (d: Detail) => void;
}) {
  const styles = useStyles(sheets);

  return (
    <Pressable
      onPress={() => onOpen({ kind: 'card', card })}
      accessibilityRole="button"
      accessibilityLabel={`${card.name}, ${card.earned ? card.label : `à gagner, ${card.label}`}`}
      style={({ pressed }) => [styles.cell, { width }, pressed && styles.pressed]}
    >
      <BadgeArt svg={card.svg} width={width} locked={!card.earned} />
      <Text style={[styles.cellName, !card.earned && styles.locked]} {...oneLine}>
        {card.name}
      </Text>
      <Text style={styles.cellMeta}>{card.label}</Text>
      {!card.earned && card.progress !== null && (
        <View style={styles.miniTrack}>
          <View style={[styles.miniBar, { width: `${Math.round(card.progress.ratio * 100)}%` }]} />
        </View>
      )}
    </Pressable>
  );
}

function TitleRow({
  title,
  league,
  onOpen,
}: {
  title: BadgeTitle;
  league: string;
  onOpen: (d: Detail) => void;
}) {
  const styles = useStyles(sheets);
  const mine = title.state === 'mine';
  const meta = mine
    ? `Le tien · ${title.value}`
    : title.state === 'beat'
      ? `À battre · ${title.value} · ${title.holder}`
      : `Libre · ${title.description}`;

  return (
    <Pressable
      onPress={() => onOpen({ kind: 'title', title, league })}
      accessibilityRole="button"
      accessibilityLabel={`${title.name}, ${meta}`}
      style={({ pressed }) => [styles.titleRow, pressed && styles.pressed]}
    >
      <BadgeArt svg={title.svg} width={44} locked={!mine} />
      <View style={styles.titleText}>
        <Text style={[styles.titleName, !mine && styles.locked]} {...oneLine}>
          {title.name}
        </Text>
        <Text style={styles.cellMeta}>{meta}</Text>
      </View>
    </Pressable>
  );
}

function DetailSheet({ detail, onClose }: { detail: Detail | null; onClose: () => void }) {
  const styles = useStyles(sheets);

  if (detail === null) {
    return <Sheet visible={false} onClose={onClose} />;
  }

  if (detail.kind === 'title') {
    const { title, league } = detail;
    const line =
      title.state === 'mine'
        ? `À toi depuis le ${longDate(title.since)}, avec ${title.value}.`
        : title.state === 'beat'
          ? `Détenu par ${title.holder} depuis le ${longDate(title.since)}, avec ${title.value}. Fais mieux pour le prendre.`
          : 'Personne ne le détient encore : le premier qui s’y met le prend.';

    return (
      <Sheet visible onClose={onClose} title={title.name} titleOneLine>
        <View style={styles.detail}>
          <BadgeArt svg={title.svg} width={180} locked={title.state !== 'mine'} />
          <Text style={styles.eyebrow}>Titre · {league}</Text>
          <Text style={styles.description}>{title.description}</Text>
          <Text style={styles.note}>{line}</Text>
        </View>
      </Sheet>
    );
  }

  const { card } = detail;

  return (
    <Sheet visible onClose={onClose} title={card.name} titleOneLine>
      <View style={styles.detail}>
        <BadgeArt svg={card.svg} width={180} locked={!card.earned} />
        <Text style={styles.eyebrow}>{card.earned ? 'Gagné' : 'À gagner'}</Text>
        <Text style={styles.description}>{card.description}</Text>
        {card.date !== null && card.levels.length === 0 && (
          <Text style={styles.note}>Gagné le {longDate(card.date)}</Text>
        )}
        {card.levels.length > 0 && (
          <View style={styles.levels}>
            {card.levels.map((level) => (
              <View key={level.label} style={styles.levelRow}>
                <Text style={[styles.levelLabel, level.date === null && styles.locked]}>
                  {level.label}
                </Text>
                <Text style={styles.levelLabel}>
                  {level.date === null ? '—' : shortDate(level.date, true)}
                </Text>
              </View>
            ))}
          </View>
        )}
        {card.progress !== null && (
          <View style={styles.gauge}>
            <View style={styles.gaugeLabels}>
              <Text style={styles.cellMeta}>{card.progress.current}</Text>
              <Text style={styles.cellMeta}>{card.progress.next}</Text>
            </View>
            <View style={styles.track}>
              <View style={[styles.bar, { width: `${Math.round(card.progress.ratio * 100)}%` }]} />
            </View>
          </View>
        )}
      </View>
    </Sheet>
  );
}

/** « 03/09 », ou « 03/09/2026 » : la date d'un gain, lue à l'heure locale. */
function shortDate(iso: string | null, year = false): string {
  if (iso === null) {
    return '';
  }
  const d = new Date(iso);
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');

  return year ? `${day}/${month}/${d.getFullYear()}` : `${day}/${month}`;
}

function longDate(iso: string | null): string {
  return iso === null
    ? ''
    : new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}

const sheets = themed((c) => ({
  screen: { flex: 1, backgroundColor: c.bg },
  page: { padding: space[8], gap: space[8] },
  count: { ...text.eyebrow, color: c.text },
  section: { gap: space[4] },
  eyebrow: { ...text.eyebrow, color: c.text },
  note: { ...text.caption, color: c.textSecondary },
  former: { ...text.eyebrow, color: c.textSecondary },
  grid: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: space[4] },
  cell: { alignItems: 'center' as const, gap: space[1] },
  pressed: { opacity: 0.7 },
  cellName: {
    ...text.action,
    color: c.text,
    alignSelf: 'stretch' as const,
    textAlign: 'center' as const,
  },
  cellMeta: { ...text.eyebrow, color: c.textSecondary, textAlign: 'center' as const },
  locked: { color: c.textSecondary },
  miniTrack: { width: '70%' as const, height: 3, backgroundColor: c.track, marginTop: space[1] },
  miniBar: { height: 3, backgroundColor: c.text },
  titleRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space[6],
    paddingVertical: space[3],
    borderBottomWidth: 1,
    borderBottomColor: c.border,
  },
  titleText: { flex: 1, gap: space[1] },
  titleName: { ...text.sectionTitle, color: c.text },
  detail: { alignItems: 'center' as const, gap: space[4], paddingBottom: space[6] },
  description: { ...text.body, color: c.text, textAlign: 'center' as const },
  levels: { alignSelf: 'stretch' as const },
  levelRow: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    paddingVertical: space[3],
    borderBottomWidth: 1,
    borderBottomColor: c.border,
  },
  levelLabel: { ...text.eyebrow, color: c.text },
  gauge: { alignSelf: 'stretch' as const, gap: space[2] },
  gaugeLabels: { flexDirection: 'row' as const, justifyContent: 'space-between' as const },
  track: { height: 8, backgroundColor: c.track },
  bar: { height: 8, backgroundColor: c.text },
}));
