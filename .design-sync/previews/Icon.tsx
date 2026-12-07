import { Icon, space, text, Text, themed, useColors, useStyles, View } from 'kadens-mobile';

const NAMES = [
  'calendar-days',
  'history',
  'settings-2',
  'arrow-left',
  'timer',
  'timer-off',
  'external-link',
  'grip-vertical',
  'crown',
  'eye',
  'play',
  'pause',
] as const;

const sheets = themed((c) => ({
  grid: { flexDirection: 'row', flexWrap: 'wrap', width: 360 },
  cell: { width: 120, alignItems: 'center', gap: space[3], paddingVertical: space[5] },
  name: { ...text.caption, color: c.textSecondary },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[6] },
}));

export const Jeu = () => {
  const styles = useStyles(sheets);
  const colors = useColors();

  return (
    <View style={styles.grid}>
      {NAMES.map((name) => (
        <View key={name} style={styles.cell}>
          <Icon name={name} size={24} color={colors.text} />
          <Text style={styles.name}>{name}</Text>
        </View>
      ))}
    </View>
  );
};

export const TaillesEtEncres = () => {
  const styles = useStyles(sheets);
  const colors = useColors();

  return (
    <View style={styles.row}>
      <Icon name="timer" size={18} color={colors.textSecondary} />
      <Icon name="timer" size={24} color={colors.text} />
      <Icon name="timer" size={40} color={colors.text} />
      <Icon name="crown" size={40} color={colors.primaryOnTint} />
    </View>
  );
};
