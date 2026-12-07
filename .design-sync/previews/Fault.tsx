import { Fault, View } from 'kadens-mobile';

const noop = () => {};
const screen = { width: 390, height: 560 } as const;

export const EcranDePanne = () => (
  <View style={screen}>
    <Fault
      title="L’app s’est arrêtée là"
      body="Rien n’est perdu : tout ce qui a été coché est écrit sur cet appareil, et repartira au serveur à la prochaine synchronisation."
      action={{ label: 'Réessayer', onPress: noop }}
      secondary={{ label: 'Revenir à l’accueil', onPress: noop }}
    />
  </View>
);

export const SansIssue = () => (
  <View style={screen}>
    <Fault
      title="Base locale indisponible"
      body="Les migrations n’ont pas pu s’appliquer. Rien n’a été perdu : le réalisé déjà consigné reste dans le fichier."
      detail="no such column: preference.theme"
    />
  </View>
);
