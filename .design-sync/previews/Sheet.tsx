import {
  Button,
  NumberStepper,
  Sheet,
  space,
  text,
  Text,
  themed,
  useStyles,
  View,
} from 'kadens-mobile';
import { useState } from 'react';

const noop = () => {};

const sheets = themed((c) => ({
  body: { ...text.body, color: c.text },
  actions: { gap: space[3] },
}));

export const CorrigerUneSerie = () => {
  const styles = useStyles(sheets);
  const [reps, setReps] = useState(8);
  const [weight, setWeight] = useState(82.5);

  return (
    <Sheet
      visible
      onClose={noop}
      title="Série 03 · à faire"
      footer={
        <View style={styles.actions}>
          <Button label="Valider" onPress={noop} block />
          <Button label="Rétablir le prévu" variant="ghost" onPress={noop} block />
        </View>
      }
    >
      <NumberStepper
        label="Répétitions"
        value={reps}
        onChange={setReps}
        step={1}
        max={200}
        unit="reps"
      />
      <NumberStepper label="Charge" value={weight} onChange={setWeight} max={1000} unit="kg" />
    </Sheet>
  );
};

export const LectureSeule = () => {
  const styles = useStyles(sheets);

  return (
    <Sheet visible onClose={noop} title="Consigne du plan">
      <Text style={styles.body}>
        Semaine de charge : garde deux répétitions en réserve sur le squat, et coupe les fentes si
        le genou tire.
      </Text>
    </Sheet>
  );
};
