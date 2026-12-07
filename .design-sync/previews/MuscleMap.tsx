import { Card, MuscleMap, View } from 'kadens-mobile';

const LABELS: Record<string, string> = {
  quadriceps: 'Quadriceps',
  glutes: 'Fessiers',
  hamstrings: 'Ischio-jambiers',
  calves: 'Mollets',
};

export const SeptDerniersJours = () => (
  <View style={{ width: 358 }}>
    <Card title="7 derniers jours">
      <MuscleMap
        silhouette="male"
        height={200}
        labelOf={(area) => LABELS[area] ?? area}
        load={{
          areas: [
            { area: 'quadriceps', sets: 12, percent: 40, level: 3 },
            { area: 'glutes', sets: 8, percent: 27, level: 2 },
            { area: 'hamstrings', sets: 7, percent: 23, level: 2 },
            { area: 'calves', sets: 3, percent: 10, level: 1 },
          ],
          fullBody: 2,
          unmapped: 1,
        }}
      />
    </Card>
  </View>
);
