import { Button, space, View } from 'kadens-mobile';

const noop = () => {};

export const Variantes = () => (
  <View style={{ gap: space[4], width: 326 }}>
    <Button label="Scanner le QR" onPress={noop} block />
    <Button label="Saisir le code" variant="secondary" onPress={noop} block />
    <Button label="Email et mot de passe" variant="ghost" onPress={noop} />
  </View>
);

export const Tailles = () => (
  <View style={{ gap: space[4], width: 326 }}>
    <Button label="Valider la série" size="lg" onPress={noop} block />
    <Button label="Reprendre" size="md" onPress={noop} />
    <Button
      label="− 15 s"
      accessibilityLabel="Retirer 15 secondes"
      size="sm"
      variant="secondary"
      onPress={noop}
    />
  </View>
);

export const Desactive = () => (
  <View style={{ gap: space[4], width: 326 }}>
    <Button label="Se connecter" disabled block />
    <Button label="Rétablir le prévu" variant="secondary" disabled block />
  </View>
);
