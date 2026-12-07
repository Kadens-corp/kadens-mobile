import { MessageSheet } from 'kadens-mobile';

const noop = () => {};

// Une image neutre : dans l'app, c'est un GIF envoyé par le serveur.
const MEDIA = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240"><rect width="320" height="240" fill="#e2e2de"/><path d="M0 240 110 96l62 80 44-52 104 116z" fill="#c9c9c2"/><circle cx="244" cy="66" r="24" fill="#f7f7f5"/></svg>',
)}`;

export const AvecImage = () => (
  <MessageSheet
    visible
    mediaUrl={MEDIA}
    body="Joyeux anniversaire ! Aujourd’hui, la séance est facultative. Le gâteau, non."
    onClose={noop}
  />
);

export const TexteSeul = () => (
  <MessageSheet
    visible
    mediaUrl={null}
    body="Bonnes fêtes. Repose-toi bien, on reprend en janvier."
    onClose={noop}
  />
);
