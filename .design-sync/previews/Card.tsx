import { Button, Card, Chip, space, text, Text, themed, useStyles, View } from 'kadens-mobile';

const noop = () => {};

const sheets = themed((c) => ({
  page: { width: 358, padding: space[6], backgroundColor: c.bg },
  stack: { gap: space[4] },
  name: { ...text.name, color: c.text },
  caption: { ...text.caption, color: c.textSecondary },
}));

export const SeanceDuJour = () => {
  const styles = useStyles(sheets);

  return (
    <View style={styles.page}>
      <Card title="Séance en cours" right={<Chip label="Lundi" tone="planned" dot />}>
        <View style={styles.stack}>
          <Text style={styles.name}>Lower w/ renfo</Text>
          <Text style={styles.caption}>Commencée aujourd’hui, jamais clôturée.</Text>
          <Button label="Reprendre" onPress={noop} block />
        </View>
      </Card>
    </View>
  );
};

export const SeanceFaite = () => {
  const styles = useStyles(sheets);

  return (
    <View style={styles.page}>
      <Card title="Jeudi 3 décembre" right={<Chip label="Faite" tone="done" dot />}>
        <View style={styles.stack}>
          <Text style={styles.name}>Upper A</Text>
          <Text style={styles.caption}>18 séries consignées</Text>
          <Button label="Voir la séance" variant="ghost" onPress={noop} />
        </View>
      </Card>
    </View>
  );
};

export const SansEnTete = () => {
  const styles = useStyles(sheets);

  return (
    <View style={styles.page}>
      <Card>
        <Text style={styles.caption}>
          Aucune série consignée sur la période : les muscles se lisent sur le réalisé.
        </Text>
      </Card>
    </View>
  );
};
