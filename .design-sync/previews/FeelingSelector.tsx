import { FeelingSelector, View } from 'kadens-mobile';
import { useState } from 'react';

const LABELS = ['Très faible', 'Faible', 'Normal', 'En forme', 'Très en forme'];

export const Choisi = () => {
  const [feeling, setFeeling] = useState<number | null>(4);

  return (
    <View style={{ width: 358 }}>
      <FeelingSelector
        label="Comment tu t’es senti ?"
        value={feeling}
        onChange={setFeeling}
        describe={(value) => LABELS[value - 1] ?? null}
        ends={['Très faible', 'Très en forme']}
      />
    </View>
  );
};

export const NonRenseigne = () => {
  const [feeling, setFeeling] = useState<number | null>(null);

  return (
    <View style={{ width: 358 }}>
      <FeelingSelector
        label="Comment tu t’es senti ?"
        value={feeling}
        onChange={setFeeling}
        describe={(value) => LABELS[value - 1] ?? null}
        ends={['Très faible', 'Très en forme']}
      />
    </View>
  );
};
