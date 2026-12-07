import { Chip, Header, View } from 'kadens-mobile';

const noop = () => {};

export const PremierNiveau = () => (
  <View style={{ width: 390 }}>
    <Header eyebrow="30 derniers jours" title="Historique" />
  </View>
);

export const AvecRetour = () => (
  <View style={{ width: 390 }}>
    <Header eyebrow="Kadens Live" title="Appairage" onBack={noop} />
  </View>
);

export const SeanceCompacte = () => (
  <View style={{ width: 390 }}>
    <Header
      eyebrow="Lundi 7 décembre"
      title="Lower w/ renfo"
      titleRole="name"
      compact
      onBack={noop}
      right={<Chip label="En cours" tone="planned" dot />}
    />
  </View>
);
