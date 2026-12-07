import { UpdateBanner, View } from 'kadens-mobile';

export const VersionConnue = () => (
  <View style={{ width: 390 }}>
    <UpdateBanner versionName="1.6.0" onPress={() => {}} />
  </View>
);

export const VersionInconnue = () => (
  <View style={{ width: 390 }}>
    <UpdateBanner versionName={null} onPress={() => {}} />
  </View>
);
