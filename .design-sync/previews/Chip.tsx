import { Chip, space, View } from 'kadens-mobile';

const row = { flexDirection: 'row', flexWrap: 'wrap', gap: space[3], width: 326 } as const;

export const Statuts = () => (
  <View style={row}>
    <Chip label="Faite" tone="done" dot />
    <Chip label="Prévue" tone="planned" dot />
    <Chip label="Manquée" tone="missed" dot />
    <Chip label="À synchroniser" />
  </View>
);

export const Record = () => (
  <View style={row}>
    <Chip label="Record +2,5 kg" tone="accent" icon="crown" />
  </View>
);

export const RangDeCategorie = () => (
  <View style={row}>
    <Chip label="Bas du corps" rank={1} />
    <Chip label="Haut du corps" rank={2} />
    <Chip label="Tronc" rank={3} />
    <Chip label="Corps entier" rank={4} />
  </View>
);
