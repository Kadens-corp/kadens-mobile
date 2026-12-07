import { FilterChip, space, View } from 'kadens-mobile';
import { useState } from 'react';

const row = { flexDirection: 'row', flexWrap: 'wrap', gap: space[3], width: 326 } as const;

export const ChoixDuTheme = () => {
  const [theme, setTheme] = useState('Système');

  return (
    <View style={row}>
      {['Système', 'Clair', 'Sombre'].map((label) => (
        <FilterChip
          key={label}
          label={label}
          selected={theme === label}
          onPress={() => setTheme(label)}
        />
      ))}
    </View>
  );
};

export const FiltreParActivite = () => {
  const [activity, setActivity] = useState('Salle de sport');

  return (
    <View style={row}>
      {['Toutes', 'Salle de sport', 'Course à pied', 'Natation', 'Mobilité'].map((label) => (
        <FilterChip
          key={label}
          label={label}
          selected={activity === label}
          onPress={() => setActivity(label)}
        />
      ))}
    </View>
  );
};
