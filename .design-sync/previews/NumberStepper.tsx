import { NumberStepper, space, View } from 'kadens-mobile';
import { useState } from 'react';

export const SaisieDUneSerie = () => {
  const [reps, setReps] = useState(8);
  const [weight, setWeight] = useState(82.5);

  return (
    <View style={{ gap: space[6], width: 326 }}>
      <NumberStepper
        label="Répétitions"
        value={reps}
        onChange={setReps}
        step={1}
        max={200}
        unit="reps"
      />
      <NumberStepper label="Charge" value={weight} onChange={setWeight} max={1000} unit="kg" />
    </View>
  );
};

export const ALaBorne = () => {
  const [weight, setWeight] = useState(0);

  return (
    <View style={{ width: 326 }}>
      <NumberStepper label="Charge" value={weight} onChange={setWeight} min={0} unit="kg" />
    </View>
  );
};

export const Desactive = () => (
  <View style={{ width: 326 }}>
    <NumberStepper
      label="Durée par défaut"
      value={90}
      onChange={() => {}}
      step={15}
      unit="s"
      disabled
    />
  </View>
);
