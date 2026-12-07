import { Figure, space, text, Text, themed, useColors, useStyles, View } from 'kadens-mobile';

const LEVELS = [1, 2, 3, 4, 5] as const;

const sheets = themed((c) => ({
  row: { flexDirection: 'row', gap: space[8] },
  line: { flexDirection: 'row', alignItems: 'center', gap: space[5] },
  body: { ...text.body, color: c.textSecondary },
  strong: { ...text.bodyStrong, color: c.text },
}));

export const CinqCrans = () => {
  const styles = useStyles(sheets);
  const colors = useColors();

  return (
    <View style={styles.row}>
      {LEVELS.map((level) => (
        <Figure key={level} level={level} width={42} color={colors.text} />
      ))}
    </View>
  );
};

export const DansUnResume = () => {
  const styles = useStyles(sheets);
  const colors = useColors();

  return (
    <View style={styles.line}>
      <Figure level={4} width={30} color={colors.text} />
      <Text style={styles.body}>
        Forme : <Text style={styles.strong}>En forme</Text> (4/5)
      </Text>
    </View>
  );
};
