import { OfflineBanner, View } from 'kadens-mobile';

export const HorsReseau = () => (
  <View style={{ width: 390 }}>
    <OfflineBanner disconnected pending={2} />
  </View>
);

export const ServeurInjoignable = () => (
  <View style={{ width: 390 }}>
    <OfflineBanner disconnected={false} pending={0} />
  </View>
);
