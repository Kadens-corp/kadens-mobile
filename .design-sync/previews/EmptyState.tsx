import { Card, EmptyState, View } from 'kadens-mobile';

const noop = () => {};

export const ListeVide = () => (
  <View style={{ width: 358 }}>
    <EmptyState
      title="Rien derrière toi"
      hint="Une séance apparaît ici une fois clôturée, ou une fois marquée faite depuis le site."
    />
  </View>
);

export const AvecAction = () => (
  <View style={{ width: 358 }}>
    <EmptyState
      title="Séance introuvable"
      hint="Elle a pu être supprimée depuis le web, ou sortir de la fenêtre synchronisée."
      action={{ label: 'Retour', onPress: noop }}
    />
  </View>
);

export const CompactDansUneCarte = () => (
  <View style={{ width: 358 }}>
    <Card title="Records battus">
      <EmptyState compact title="Aucun record" hint="Ils s’afficheront ici à la clôture." />
    </Card>
  </View>
);
