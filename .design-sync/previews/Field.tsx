import { Field, View } from 'kadens-mobile';
import { useState } from 'react';

export const Vide = () => {
  const [email, setEmail] = useState('');

  return (
    <View style={{ width: 326 }}>
      <Field
        label="Email"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        placeholder="toi@exemple.fr"
      />
    </View>
  );
};

export const AvecAide = () => {
  const [setup, setSetup] = useState('Dossier : 5, jambe : 1');

  return (
    <View style={{ width: 326 }}>
      <Field
        label="Réglages de la machine"
        value={setup}
        onChangeText={setSetup}
        hint="Retrouvés à chaque séance, sous le nom de l’exercice."
      />
    </View>
  );
};

export const EnErreur = () => {
  const [code, setCode] = useState('K7XQ');

  return (
    <View style={{ width: 326 }}>
      <Field
        label="Code"
        value={code}
        onChangeText={setCode}
        autoCapitalize="characters"
        error="Le code compte huit caractères."
      />
    </View>
  );
};

export const Multiligne = () => {
  const [notes, setNotes] = useState('Bonne séance, genou droit un peu raide sur les fentes.');

  return (
    <View style={{ width: 326 }}>
      <Field label="Note de séance" value={notes} onChangeText={setNotes} multiline />
    </View>
  );
};
