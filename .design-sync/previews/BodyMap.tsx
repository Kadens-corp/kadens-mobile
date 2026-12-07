import { BodyMap, View } from 'kadens-mobile';

export const JambesHomme = () => (
  <View style={{ width: 326 }}>
    <BodyMap
      silhouette="male"
      levels={
        new Map([
          ['quadriceps', 3],
          ['glutes', 2],
          ['hamstrings', 2],
          ['calves', 1],
        ])
      }
    />
  </View>
);

export const HautDuCorpsFemme = () => (
  <View style={{ width: 326 }}>
    <BodyMap
      silhouette="female"
      levels={
        new Map([
          ['back', 3],
          ['shoulders', 2],
          ['biceps', 2],
          ['chest', 1],
        ])
      }
    />
  </View>
);

export const AuRepos = () => (
  <View style={{ width: 326 }}>
    <BodyMap silhouette="male" levels={new Map()} height={180} />
  </View>
);
