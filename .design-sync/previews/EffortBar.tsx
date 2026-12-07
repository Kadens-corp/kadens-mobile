import { EffortBar, space, View } from 'kadens-mobile';
import { useState } from 'react';

const describe = (value: number) => {
  if (value === 1) return 'Très léger';
  if (value <= 3) return 'Léger';
  if (value <= 6) return 'Modéré';
  if (value <= 8) return 'Difficile';
  return value === 9 ? 'Très difficile' : 'Maximal';
};

export const ParExercice = () => {
  const [squat, setSquat] = useState<number | null>(8);
  const [fentes, setFentes] = useState<number | null>(5);
  const [mollets, setMollets] = useState<number | null>(null);

  return (
    <View style={{ gap: space[8], width: 358 }}>
      <EffortBar label="Squat barre" value={squat} onChange={setSquat} describe={describe} />
      <EffortBar label="Fentes bulgares" value={fentes} onChange={setFentes} describe={describe} />
      <EffortBar label="Mollets debout" value={mollets} onChange={setMollets} describe={describe} />
    </View>
  );
};
