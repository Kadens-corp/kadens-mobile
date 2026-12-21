/** L'adresse de Metro, que React Native n'expose pas dans ses types (écran `dev-badges`). */
declare module 'react-native/Libraries/Core/Devtools/getDevServer' {
  export default function getDevServer(): { url: string; bundleLoadedFromServer: boolean };
}
