# Lien Garmin : valider une série depuis la montre

Cadrage du lien entre une montre Garmin (Vivoactive 5) et Kadens Mobile : un
appui sur le bouton de la montre valide la série en cours, exactement comme le
bouton principal du `SessionDock`.

Statut : **en cours**. Jalons 1 à 3 (module natif, appli montre minimale dans
`kadens-watch/`, branchement sur l'écran de séance) validés le 23 décembre 2026
sur une vraie Vivoactive 5, avec un APK release : cible affichée, série cochée
depuis la montre, appui en double refusé, reprise après relance de l'appli
montre, repos (jalon 4), activité Garmin (jalon 5), pages et correction des reps.
La Forerunner 165 compile, mais n'a pas encore été essayée en vrai.

---

## 1. La décision : la montre parle au téléphone, jamais au serveur

```
Montre (appli Connect IQ)
   ⇅ Bluetooth, relayé par l'appli Garmin Connect
Kadens Mobile (module natif modules/garmin-link)
   ⇅ synchro existante, inchangée (push puis pull)
Symfony
```

L'idée d'origine faisait appeler l'API Symfony par la montre
(`Communications.makeWebRequest`), l'app mobile relisant ensuite par polling.
Elle est **écartée**, pour trois raisons qui tiennent à Kadens :

1. **Le téléphone fait autorité sur le réalisé** (`kadens/docs/api-mobile.md`
   §4.1). `PUT /api/schedule/{uuid}` envoie le document complet et **écrase** le
   `log` serveur. Une série écrite côté serveur par la montre serait effacée au
   push suivant du téléphone. Deux écrivains du réalisé, c'est la règle même que
   l'API interdit.
2. **Hors ligne est l'état nominal.** Une salle en sous-sol n'a pas de réseau.
   La montre passerait par internet au seul endroit où l'app est pensée pour
   s'en passer. Le Bluetooth montre ↔ téléphone, lui, ne dépend d'aucun réseau.
3. **Rien à ajouter côté serveur.** Pas d'endpoint `/api/live/*`, pas de token
   montre, pas d'appairage : la montre ne parle qu'au téléphone, déjà
   authentifié. La synchro ne voit qu'une série cochée de plus.

Corollaire : le lien n'existe **que pendant une séance ouverte sur le
téléphone**. La montre est une télécommande de l'écran de séance, pas un second
journal.

---

## 2. Ce que fait chaque côté

### 2.1 Le téléphone (source de vérité)

- Il **pousse la cible** à la montre : celle du dock, `nextTarget()`
  (`src/session/program.ts`), avec les valeurs que la ligne affiche
  (prescrit, ou valeur portée par `withPlannedOverrides` si elle a été corrigée).
  Charge utile minimale :

  ```json
  {
    "t": "target",
    "key": "e412/p3",
    "name": "Développé couché",
    "set": "A1 · Série 3",
    "detail": "8 reps × 82,5 kg",
    "reps": 8
  }
  ```

  `key` identifie la ligne (`lineKey`), ou l'exercice pour un cardio qui se
  coche entier. Les textes partent **formatés**, comme le dock les écrit : la
  montre ne connaît ni les unités ni la virgule décimale. Sans cible (tout est
  coché), il envoie `{ "t": "done" }`.

- Il renvoie la cible **à chaque changement** : série cochée, ligne corrigée,
  réorganisation (KL-52), exercice ajouté. Et à la demande de la montre (`hello`).
- Il **reçoit la validation** et passe par le **même chemin** que le dock :
  `onValidate(target)` dans `src/app/session/[uuid]/index.tsx`, c'est-à-dire
  `checkSet()` (écriture + mutation en file dans la même transaction), puis
  `consumeDraft`, `dropOverride` et `startRestAfterSet`. Aucune logique métier
  dans le module natif ni dans la montre.
- Il pousse le repos : `{ "t": "rest", "left": 90000, "total": 90000 }`, en
  millisecondes, pour que la montre affiche le décompte et vibre à la fin. Une
  **durée restante**, pas une échéance : les deux horloges n'ont pas à
  s'accorder, et un instant epoch en millisecondes déborde l'entier 32 bits de
  Monkey C. Envoyé aux seules transitions (départ, ajustement, arrêt) et au
  `hello` ; `left` à 0 veut dire « plus de repos » et n'entraîne aucune
  vibration.

### 2.2 La montre (télécommande)

- Affiche la cible reçue : nom, série, reps × charge.
- Trois pages, au glissement vertical (HAUT et BAS sur la Forerunner) : la série
  ou le repos, les reps, le cœur (fréquence, zone du profil, moyenne, calories).
- Page des reps : « - » et « + » au doigt corrigent la série **à venir**. La
  montre envoie `{ "t": "reps", "key": "e412/p3", "reps": 7 }`, une valeur absolue
  pour qu'un message perdu ou doublé ne décale rien ; le téléphone en fait une
  correction posée d'avance (`withPlannedOverrides`), donc rien en base avant la
  coche. `validate` porte aussi `reps` tant que le téléphone ne l'a pas repris.
  `reps` vaut `null` dans la cible quand la série ne se compte pas en reps : la
  page se saute.
- Bouton haut (`KEY_ENTER`) : envoie `{ "t": "validate", "key": "e412/p3",
"seq": 17 }`.
- Affiche le repos (décompte, anneau, série suivante), vibre à l'échéance et
  allume l'écran. Le bouton haut valide aussi pendant le repos, comme la barre
  basse du téléphone.
- Enregistre une activité Garmin (`ActivityRecording.createSession`,
  `SPORT_TRAINING` / `SUB_SPORT_STRENGTH_TRAINING`), à la place de l'activité
  « Musculation » de la montre : durée, fréquence cardiaque, et un `addLap()` par
  série cochée. Elle démarre seule au premier
  `{ "t": "session", "title": "Haut du corps", "sets": 4 }` du téléphone (titre
  coupé à 15 caractères, la limite conseillée par Garmin ; `sets` compte les
  séries cochées, d'où qu'elles l'aient été). Le bouton bas ouvre « Reprendre,
  Enregistrer, Supprimer ». Appli fermée autrement : l'activité est enregistrée.
  Garmin Connect la passe à Strava si les comptes sont liés. Limite : une appli
  Connect IQ ne peut pas écrire les séries et répétitions natives de Garmin. Cette
  activité ne revient **pas** dans Kadens par ce lien (l'import cardio passe par
  Intervals.icu, `kadens/docs/feature-activity-import.md`).

---

## 3. Invariants

- **Une validation ne vaut que pour la cible annoncée.** Le téléphone ne coche
  que si `key` est encore la cible courante. Sinon il ignore et renvoie la cible
  à jour. C'est ce qui empêche un double appui, ou un appui parti pendant qu'on
  cochait au doigt, de valider la série d'après.
- **Idempotence par `seq`.** La montre numérote ses envois. Le téléphone garde le
  dernier `seq` traité et ignore un renvoi déjà vu. La montre repart de 1 à
  chaque lancement et commence par `{ "t": "hello" }`, qui remet ce compteur à
  zéro (et fait renvoyer la cible).
- **Accusé obligatoire.** Le téléphone répond `{ "t": "ack", "seq": 17 }` suivi de
  la nouvelle cible. Sans accusé sous ~3 s, la montre l'affiche (« non transmis »)
  et ne coche rien d'elle-même. Elle ne tient **aucune file hors ligne** : une
  série non accusée se valide sur le téléphone, la montre ne rejoue pas une
  validation des minutes plus tard sur une cible qui a bougé.
- **Le module est facultatif.** `requireOptionalNativeModule`, comme
  `src/session/countdown.ts` : absent sous Jest, sur le web ou dans un dev client
  compilé avant lui, l'app fonctionne exactement comme aujourd'hui.
- **Rien ne sort du téléphone vers le serveur** par ce chemin. La synchro reste
  `syncNow()`, déclenchée comme aujourd'hui.

---

## 4. Le module natif `modules/garmin-link`

Même forme que `modules/rest-countdown` : module Expo local en Kotlin,
autolinké, Android seul.

```
modules/garmin-link/
  expo-module.config.json      { "platforms": ["android"], ... GarminLinkModule }
  android/build.gradle         dépendance Connect IQ Mobile SDK Android
  android/src/main/java/fr/antoninpamart/kadens/garminlink/GarminLinkModule.kt
src/session/garmin.ts          face JS, requireOptionalNativeModule('GarminLink')
```

API JS envisagée :

```ts
interface GarminLinkModule {
  start(): boolean; // initialise le SDK, cherche la montre appairée
  stop(): void;
  send(message: Record<string, unknown>): boolean;
  // événements : 'message' (validate, hello), 'status' (connectée, absente, appli montre absente)
}
```

Branchement : l'écran de séance s'abonne à `message` tant qu'il est monté et
qu'une séance tourne, et appelle `onValidate(upNext)` après le contrôle de `key`.
Un hook dédié (`useGarminLink(upNext, rest, onValidate)`) garde l'écran lisible.

À vérifier en le faisant :

- ~~l'emplacement du SDK~~ : Maven Central,
  `com.garmin.connectiq:ciq-companion-app-sdk:2.4.0@aar`. Licence : Garmin
  Connect IQ SDK License Agreement ;
- ~~les permissions Bluetooth~~ : **aucune**. Le SDK ne fait pas de Bluetooth,
  il se lie à l'appli Garmin Connect. Le `<queries>` qu'Android 11+ exige pour
  la voir est déjà dans le manifeste du SDK, fusionné au build : pas de plugin ;
- ~~le build release~~ : R8 renommait les classes du SDK, Parcelable échangés
  avec Garmin Connect, et la 1.7.0 quittait à l'ouverture d'une séance. Les
  règles keep vivent dans `modules/garmin-link/android/consumer-rules.pro`.
  **Tester sur un APK release** (`assembleRelease`) avant de publier : le
  debug ne minifie pas et ne verra jamais ce genre de bug ;
- la réception quand l'app est en arrière-plan. L'écran de séance garde déjà
  l'écran allumé (`useKeepScreenAwake`), mais un message reçu alors que le JS
  est suspendu est perdu : d'où l'accusé obligatoire côté montre.

Ajouter ou modifier ce module demande une **recompilation** du dev client
(`npm run android`), pas un simple rechargement.

---

## 5. L'appli montre (Connect IQ)

Projet séparé (dépôt ou dossier à décider), Monkey C.

1. Compte développeur Garmin, Connect IQ SDK Manager, profil `vivoactive5`,
   extension VS Code Monkey C, clé développeur.
2. Projet de type **Watch App** (un data field ne reçoit pas les boutons).
3. `manifest.xml` : permissions `Communications`, `Fit`, `Sensor`.
4. Échange avec le téléphone : `Communications.registerForPhoneAppMessages` pour
   recevoir, `Communications.transmit` pour envoyer.
5. Installation : compiler le `.prg` pour `vivoactive5` et le copier en USB dans
   `GARMIN/Apps` (sur Mac, avec OpenMTP : débrancher le téléphone, OpenMTP
   n'accepte qu'un appareil MTP à la fois), ou publier en bêta privée sur le Connect IQ Store.

Contraintes de la Vivoactive 5 :

- **Deux boutons.** Haut = `KEY_ENTER` = valider. Bas = `KEY_ESC` = quitter, par
  le menu de fin si une activité s'enregistre.
- **Écran tactile.** Rien ne se valide au doigt : il tourne les pages et règle les
  reps, c'est tout. Un tap déclenche `onSelect` et un
  glissement `onBack` **avant** `onTap` et `onSwipe` : agir dans ces deux-là,
  c'est accepter le tactile. Ils rendent `false`, et tout passe par `onKey`.
- **Mémoire réduite.** Messages courts, jamais la liste des exercices.

---

## 6. Prérequis côté téléphone

- L'appli **Garmin Connect** installée, montre appairée, laissée tourner en
  arrière-plan : c'est elle qui tient le Bluetooth, le SDK passe par elle.
- Kadens Mobile ouverte sur l'écran de séance.

---

## 7. Découpage

1. Module natif `garmin-link` + `src/session/garmin.ts`, testé avec l'appli
   d'exemple Connect IQ (envoi / réception d'un message).
2. Appli montre minimale : affiche la cible, valide, accusé.
3. Branchement sur l'écran de séance : cible poussée, validation via
   `onValidate`, contrôle de `key` et de `seq`.
4. Repos sur la montre (décompte + vibration).
5. `ActivityRecording` + `addLap()` côté montre.
6. Test en salle, réseau coupé.

Tests Jest possibles sans montre : le contrôle `key` / `seq` et la construction
de la charge utile sont du JS pur, à sortir dans `@/session`.

---

## 8. Développer sans montre : le simulateur

Le SDK Android sait parler au simulateur Connect IQ du Mac (mode `TETHERED`)
au lieu de la vraie montre.

1. Lancer l'appli montre dans le simulateur (VS Code, F5, `vivoactive5`).
2. `adb forward tcp:7381 tcp:7381` (téléphone ou émulateur Android branché).
3. `EXPO_PUBLIC_GARMIN_SIMULATOR=1` dans `.env`, puis `npm run android`
   (recompilation : le module natif est nouveau).
4. Ouvrir une séance commencée sur le téléphone, puis dans le simulateur
   `Connection > Start` si la connexion adb n'est pas déjà établie.

Le mode simulateur est réputé capricieux sur les forums Garmin (« ADB
Disconnected », ordre de démarrage). Il ne remplace pas l'essai sur la montre.
