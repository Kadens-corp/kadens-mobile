# Notes de synchro Claude Design

Lire avant toute resynchro. La cible est dans `artifact.json`.

## Le montage

- **Deux dépôts.** Les composants viennent d'ici ; du dépôt web voisin viennent `tokens.css`, `base.css`, `components.css`, les SVG figés, le logo 48 px, `docs/design-system.md` et `docs/logos.md`, copiés au build depuis `../kadens` (autre chemin : `--web=<chemin>`). Le build échoue s'il ne les trouve pas.
- **L'app n'a pas de build de librairie.** `build/build.mjs` fabrique `dist/design-system/` (ignoré par git) : JS par esbuild + react-native-web, types par `tsc`, polices, CSS. Ce dossier a son propre `package.json` nommé `kadens-mobile` : le convertisseur s'y arrête et ne ramasse ni `docs/` ni `src/`.
- **esbuild vient de `.ds-sync/node_modules`** : installer les dépendances de la synchro avant `buildCmd`.
- **Bouchons** : `@/db` (SQLite) devient `<html data-theme>`, `expo-font` devient du CSS (son code web importe `node:async_hooks`), `react-native-reanimated` devient vide (facultatif pour Gesture Handler, 650 Ko). Un composant de `src/components` qui utiliserait Reanimated demanderait de retirer ce dernier.
- **Polices déclarées deux fois** : `barlow-600` (ce que demandent les composants) et `Barlow` 600 (ce que demande `tokens.css`).
- **Le site n'est pas réécrit en React.** Son CSS part tel quel (commentaires retirés) et ses motifs se montrent en HTML dans `previews/Site.tsx`, recopié des templates Twig. `Site` (`build/site.tsx`) remplace `body` et porte, sous `.kd-site`, les règles d'`app.css`. `SiteIcon` remplace `ux_icon()`.
- **Doit tourner sous React 18 et 19.** L'app est en 19, et l'artifact embarque le 19 pour ses aperçus, mais le canevas de Claude Design fournit le 18. `build.mjs` réécrit `use()` et `<Context value>` de `theme.tsx` dans leur forme d'avant. Un composant qui utiliserait une autre API de React 19 casserait sur le canevas sans que les aperçus le montrent. Vérifié à la première synchro : les 23 aperçus rendent sous React 18.3.1.
- **Navigateur** : Google Chrome installé, par `DS_CHROMIUM_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"`.

## Écarts corrigés ou assumés

- `NumberStepper` : un `<input>` réserve une vingtaine de caractères et poussait l'unité sous le bouton « + ». Corrigé par `field-sizing: content` dans `build.mjs`. Un navigateur sans `field-sizing` montre l'unité, mais décentrée.
- `EmptyState` avec action : le bouton est à gauche sous un texte centré. C'est le rendu de l'app (`alignSelf: 'flex-start'` de `Button`), pas un défaut de la synchro.
- `EffortBar` : dans un navigateur, la barre suit le glissement, puis le relâchement déclenche aussi l'appui de la case de départ et la valeur y revient. Sur Android, Gesture Handler annule cet appui. Même résultat avec ou sans Reanimated. Laissé tel quel.
- `ExerciseFrames` et `MessageSheet` : images neutres dessinées dans l'aperçu, les vraies sont des URL signées.
- `dtsPropsFor` : l'extraction perd `null` (`EffortBar`, `EffortSelector`, `FeelingSelector`, `MessageSheet`, `UpdateBanner`), `onChangeText` sur `Field`, et laisse `TargetArea` non défini (`BodyMap`, `MuscleMap`).
- `docsMap` ne sert qu'à ranger les composants par groupe (`groups/*.md`). Un groupe dont le nom commence par un accent perd sa première lettre dans les chemins.
- Un aperçu ne définit pas de composant local : le README publié ne reprend que le corps de chaque export, et montrerait un nom qui n'existe pas.

## Avertissements connus

- `[RENDER_THIN]` sur `Sheet` et `MessageSheet` : `Modal` rend hors de la carte, hauteur mesurée nulle.
- `[RENDER_THIN]` sur `BodyMap` : du SVG sans texte.
- esbuild `direct-eval` : dépendance d'Expo, jamais appelée ici.

## Risques à la resynchro

- Le groupe d'images « Logos » (les SVG de `../kadens/docs/logos/`) a été ajouté à la main dans l'artifact, le build ne le produit pas. Si une resynchro le retire, le remettre ; les tracés restent dans `guidelines/logos.md`.
- `previews/Site.tsx` est une copie du balisage Twig : un template qui change ne la met pas à jour. Les règles de `body` et `a` d'`app.css` sont recopiées dans `build.mjs`.
- La synchro lit `../kadens` sur la branche en cours (première synchro : `preprod`), pas la production.
- `dtsPropsFor` est écrit à la main : à relire si les props des composants listés ci-dessus ou l'enum `TargetArea` changent.
- Un nouveau composant exporté par `src/components` arrive sans aperçu ni groupe : ajouter `previews/<Nom>.tsx` et une ligne dans `docsMap`.
- Un composant qui importe un nouveau module natif peut casser le bundle web : ajouter un bouchon dans `build.mjs`.
- Les libellés d'effort et de forme sont recopiés dans les aperçus depuis `src/session/rating.ts`.
- Rien n'a été comparé à un vrai téléphone : la référence est react-native-web dans Chrome. États pressés et glissements non capturés.
- Le mode sombre a été vérifié sur `Card` seulement.
