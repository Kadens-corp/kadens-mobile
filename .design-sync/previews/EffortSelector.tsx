import { EffortSelector, View } from 'kadens-mobile';
import { useState } from 'react';

const describe = (value: number) => {
  if (value === 1) return 'Très léger';
  if (value <= 3) return 'Léger';
  if (value <= 6) return 'Modéré';
  if (value <= 8) return 'Difficile';
  return value === 9 ? 'Très difficile' : 'Maximal';
};

export const Difficile = () => {
  const [effort, setEffort] = useState<number | null>(7);

  return (
    <View style={{ width: 358 }}>
      <EffortSelector
        label="À quel point c’était dur ?"
        value={effort}
        onChange={setEffort}
        describe={describe}
        ends={['Très léger', 'Maximal']}
      />
    </View>
  );
};

export const Maximal = () => {
  const [effort, setEffort] = useState<number | null>(10);

  return (
    <View style={{ width: 358 }}>
      <EffortSelector
        label="À quel point c’était dur ?"
        value={effort}
        onChange={setEffort}
        describe={describe}
        ends={['Très léger', 'Maximal']}
      />
    </View>
  );
};

export const NonRenseigne = () => {
  const [effort, setEffort] = useState<number | null>(null);

  return (
    <View style={{ width: 358 }}>
      <EffortSelector
        label="À quel point c’était dur ?"
        value={effort}
        onChange={setEffort}
        describe={describe}
        ends={['Très léger', 'Maximal']}
      />
    </View>
  );
};
