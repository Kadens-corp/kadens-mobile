/**
 * Configuration issue de l'environnement de build.
 *
 * `EXPO_PUBLIC_API_URL` n'est qu'un **défaut de développement** : en usage réel
 * c'est le QR d'appairage qui porte l'URL du serveur et la configure au passage
 * (KL-48), et la valeur retenue vivra dans la base locale (KL-24). Rien de
 * secret ne passe par ici : une variable `EXPO_PUBLIC_*` est inlinée dans le
 * bundle, donc lisible dans l'APK.
 *
 * L'accès à `process.env.EXPO_PUBLIC_API_URL` doit rester écrit en toutes
 * lettres : Expo remplace l'expression au build, un accès dynamique rendrait
 * `undefined`.
 */
export const API_URL: string | undefined = process.env.EXPO_PUBLIC_API_URL;

/**
 * Le lien montre parle au **simulateur** Connect IQ du Mac au lieu de la vraie
 * montre (`docs/feature-garmin-link.md`). Développement seulement : il faut en
 * plus `adb forward tcp:7381 tcp:7381` et le simulateur lancé. Écrit en toutes
 * lettres pour la même raison que `API_URL`.
 */
export const GARMIN_SIMULATOR: boolean = process.env.EXPO_PUBLIC_GARMIN_SIMULATOR === '1';
