import { ExerciseFrames, View } from 'kadens-mobile';

// Des images neutres : dans l'app, ce sont les photos de départ et d'arrivée du
// mouvement, servies par le serveur.
const frame = (label: string, y: number) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320"><rect width="320" height="320" fill="#ecece8"/><path d="M40 ${y}h240" stroke="#0b0b0b" stroke-width="6"/><path d="M64 ${y - 36}v72M256 ${y - 36}v72" stroke="#0b0b0b" stroke-width="14"/><text x="160" y="296" font-family="sans-serif" font-size="16" text-anchor="middle" fill="#5c5c56">${label}</text></svg>`,
  )}`;

export const DeuxEtapes = () => (
  <View style={{ width: 300 }}>
    <ExerciseFrames
      name="Développé couché"
      images={[frame('Départ', 110), frame('Arrivée', 190)]}
    />
  </View>
);

export const ImageUnique = () => (
  <View style={{ width: 300 }}>
    <ExerciseFrames name="Squat barre" images={[frame('Position basse', 190)]} />
  </View>
);
