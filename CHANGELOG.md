# Changelog

Toutes les évolutions notables de Kadens Live sont consignées ici.

Le format suit [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/), et le
projet suit [SemVer](https://semver.org/lang/fr/).

Ce fichier n'est pas décoratif : le workflow `build.yml` extrait la section de
la version taguée et s'en sert comme description de la GitHub Release. Un tag
`vX.Y.Z` sans section `## [X.Y.Z]` fait échouer le build avant la compilation.

## [Non publié]

## [1.11.0] - 2026-12-30

### Modifié

- **Les séries par muscle distinguent principal et secondaire** (#151). Une série
  compte 1 pour un muscle principal de l'exercice et 0,5 pour un secondaire :
  quatre séries de développé couché donnent 4 aux pectoraux, 2 aux triceps et 2
  aux épaules, au lieu de 4 partout. La carte de fin de séance et celle des sept
  derniers jours changent donc aussi pour les séances déjà faites, comme sur le
  site. La première synchronisation après la mise à jour redescend toute la
  bibliothèque.
- **Le K a la même taille sur tous les logos Kadens.** Il est un peu plus petit sur
  l'icône, où il touchait le bord d'un masque rond.

### Corrigé

- Android ne rogne plus les coins du K sur l'écran de démarrage.
- En thème sombre, le K de l'écran de démarrage se lit en entier : ses pièces noires
  passent en blanc.

## [1.10.0] - 2026-12-23

### Ajouté

- **La montre Garmin valide les séries.** Avec l'appli Kadens sur une Vivoactive 5
  ou une Forerunner 165, la montre affiche la série en cours pendant une séance
  ouverte sur le téléphone, et son bouton haut la coche comme le bouton de la
  barre basse. Un appui en double ne coche jamais la série d'après. Nécessite
  l'appli Garmin Connect et l'appli montre, à installer à part depuis
  [kadens-watch](https://github.com/Kadens-corp/kadens-watch/releases) ; sans
  montre, rien ne change.
- **Le repos sur la montre** : le décompte, un anneau qui se vide et la série qui
  vient, puis une vibration à la fin. Il suit les « + 15 s », « - 15 s » et
  « Passer » du téléphone.
- **Corriger les reps depuis la montre** : une page avec « - » et « + » règle la
  série à venir avant de la valider, et le téléphone affiche la nouvelle valeur.
- **Une page cardio** : fréquence cardiaque, zone, moyenne et calories.
- **La séance enregistrée comme activité Garmin**, au nom de la séance : durée,
  fréquence cardiaque et un tour par série. Elle remplace l'activité
  « Musculation » de la montre et part sur Strava si Garmin Connect y est lié.

## [1.9.0] - 2026-12-23

### Ajouté

- **Les badges** (#145). Une séance terminée qui fait gagner un badge ouvre
  l'écran de déblocage : la médaille tombe en tournant et s'écrase, flash,
  secousse et confettis, le ruban se déroule et le nom arrive lettre par
  lettre, puis le niveau et la jauge du suivant. Un exploit s'abat comme un
  tampon, un titre descend comme une bannière. Le téléphone vibre à l'impact,
  sauf si la vibration est coupée dans les réglages. Hors ligne, le déblocage
  se joue à la synchronisation suivante ; jamais pendant une séance en cours.
- **La vitrine des badges**, depuis « Badges » en haut de l'Historique : les
  titres de la ligue (le tien, ceux à battre avec leur détenteur), les badges
  gagnés, un cachet de cire par secret à trouver et les badges à gagner, grisés,
  avec la progression d'un palier. Chaque badge s'ouvre en grand avec ses
  niveaux datés. Elle se lit hors ligne, telle qu'à la dernière synchronisation.
  Nécessite un serveur avec les badges ; nouvelles dépendances natives
  (`expo-haptics`, `expo-audio`), donc une nouvelle installation de l'app.
- **Le son des badges**, « La cadence », calé sur l'animation : trois disques
  qu'on charge pendant la chute, la barre qu'on repose à l'impact, puis trois
  notes, la, ré, mi (A, D, E, les lettres au milieu de Kadens). Plusieurs badges
  d'un coup forment une seule phrase au lieu de répéter le même son : le premier
  l'ouvre, les suivants montent d'un pas court et plus doux, le dernier la
  referme. Il passe par-dessus la musique sans la couper.
- **Un groupe « Son et notifications »** dans les réglages, avec le son des
  badges et un nouvel interrupteur, « Notifications ». Coupé, il éteint le
  décompte du repos hors de l'app et l'alerte de fin, y compris pour le repos en
  cours. La barre de repos et la vibration, app ouverte, ne changent pas.
- **Quatre mises en scène de plus** : la médaille du niveau d'avant se retourne
  dans le nouveau métal, le cachet d'un secret se fend, la couture d'un écusson
  en fait le tour, et la valeur qu'un titre vient de battre se raye.
- **Le KondenC, en bêta** (#142). Ton année de sport en quelques cartes : séances,
  tonnage, records, profil. Il se lit sur le site, du 15 décembre au 31 janvier ;
  l'app l'annonce en haut d'« Aujourd'hui » et l'ouvre d'un appui. L'annonce
  s'efface une fois le récap ouvert et revient en janvier, avec les chiffres
  définitifs. C'est une première version : des cartes, des textes et des calculs
  peuvent encore changer, et les retours sont bienvenus. Nécessite un serveur
  avec le KondenC.

## [1.8.0] - 2026-12-16

### Ajouté

- **Quatre thèmes** dans les réglages : Kadens clair, Kadens sombre, Classique
  clair et Classique sombre, plus « Suivre le téléphone » pour passer de l'un à
  l'autre papier avec le système. Kadens, le thème par défaut, peint les
  activités aux couleurs choisies sur le site, et celle de la muscu devient la
  couleur des boutons, du record et de l'intensité ; la gamme est recalculée
  pour rester lisible, de jour comme de nuit. Classique garde la nouvelle mise
  en page avec les couleurs d'avant : encre, papier et rouge. Dans les quatre,
  les erreurs restent rouges. Nécessite un serveur qui envoie la palette du
  compte ; sans elle, Kadens part des couleurs par défaut.

### Modifié

- **Des réglages plus compacts** : une ligne par réglage, le libellé à gauche
  et la valeur ou le contrôle à droite. Le départ automatique et la vibration
  du repos deviennent des interrupteurs. Le thème se règle sur deux rangées,
  Couleurs (Kadens, Classique) et Papier (Clair, Sombre, Auto), « Auto »
  remplaçant « Suivre le téléphone » ; la silhouette passe aussi en deux
  pastilles. Les explications tiennent en une ligne sous chaque groupe.
  L'écran est environ un tiers plus court. La synchronisation vient en tête,
  puis le repos et l'affichage, le compte et la version ensuite, et le bouton
  « Se déconnecter » ferme la page.
- **L'app prend les couleurs du site** : chaque séance se peint à la couleur de
  son activité (salle, course, natation, vélo, mobilité, autre), comme le
  calendrier web. L'activité principale colore la carte du jour, l'en-tête de la
  séance et de sa clôture, la ligne de l'historique ; une deuxième activité se
  lit en bande dessous, et l'icône est toujours là.
- **La carte du jour annonce la séance** : nom en grand, activités, nombre
  d'exercices et de séries, sans avoir à l'ouvrir. Toute la carte ouvre la
  séance. Une séance uniquement cardio se montre en ligne compacte, puisqu'elle
  ne se saisit pas sur le téléphone.
- **La bande des jours dit ce qu'il y a** : un trait à la couleur de chaque
  séance sous le jour, au lieu d'un simple point.
- **Pendant la séance**, l'en-tête garde le nom et l'avancement ; chaque
  exercice porte la pastille de son activité, l'exercice en cours et les
  supersets un rail à sa couleur, et la jauge du repos aussi. Une série cochée
  passe au vert, avec sa coche.
- **L'historique se parcourt d'un coup d'œil** : une ligne par séance, le jour
  à gauche, la séance à la couleur de son activité, son ressenti, et une coche
  ou « Manquée ».
- Les marques d'état s'accordent avec la séance : « Prévue », « Faite »,
  « Manquée ».
- **Le résumé de fin de séance tient sur un écran** : un en-tête compact, les
  quatre chiffres sur une rangée, et la carte des muscles visible dessous, de
  quoi faire une capture. La durée s'écrit « 1h58 » au lieu de « 1:58:00 ».

### Corrigé

- Les boutons « Démarrer la séance » et « Terminer la séance » de la barre
  basse prennent toute la largeur.

## [1.7.1] - 2026-12-09

### Corrigé

- **L'app ne se ferme plus au lancement d'une séance** : la 1.7.0 embarquait par
  erreur un brouillon du lien avec la montre Garmin, qui faisait planter la
  version publiée dès l'ouverture de l'écran de séance. Il est retiré en
  attendant d'être terminé et testé sur une vraie montre.

## [1.7.0] - 2026-12-07

### Ajouté

- **Noter chaque exercice sur l'écran de ressenti** : sous la forme et la
  difficulté, une barre de 1 à 10 par exercice de l'entraînement, hors programme
  compris. Un appui suffit, on peut glisser pour ajuster, et retaper la note
  l'efface. C'est le RPE de la dernière série : une série déjà notée pendant la
  séance arrive remplie, et le web la lit comme les autres. Toujours facultatif.

### Corrigé

- **Les alertes « Repos terminé » ne s'empilent plus** : il n'y en a jamais plus
  d'une dans le volet, la nouvelle remplace l'ancienne. Elle se retire aussi
  toute seule dès qu'on revient dans l'app, ou quand le repos suivant démarre.

## [1.6.0] - 2026-11-22

### Ajouté

- **La consigne du plan se lit sur le téléphone** : la note posée sur une case
  du plan depuis le web (« descente lente en 3 s sur squat et fentes ») s'affiche
  sous « Consigne du plan » avant de lancer la séance. Une fois la séance
  commencée, elle reste dans la bande du haut, sur une ligne : un appui l'ouvre
  en entier. Elle est enregistrée avec le reste du programme, donc lisible hors
  ligne. Une consigne retouchée sur le web arrive à la synchronisation suivante.
- **Voir l'exercice** : quand un exercice a des images (le début et la fin du
  mouvement, posées sur le site), elles se jouent en fondu enchaîné dans une
  feuille. Pendant la séance, le bouton « Ajuster » devient « Plus » et propose
  « Voir l'exercice » en tête ; avant de commencer ou après la clôture, un
  bouton « Voir » l'ouvre directement. Pause et étapes à la main, et rien ne
  démarre seul avec « Supprimer les animations ». Les images se mettent en
  cache à l'ouverture de la séance : elles se voient ensuite sans réseau.
- **Les sept derniers jours en haut de l'historique** : le nombre de séances de
  muscu faites, et le corps avec les muscles travaillés et leurs séries, comme à
  la clôture d'une séance. Tout se lit sur le téléphone, même hors réseau, et
  une série cochée apparaît tout de suite sur le dessin.
- **Plusieurs séries d'un coup sur un exercice hors programme** : dans une
  séance libre, ou sur un exercice ajouté à une séance programmée, le bouton se
  coupe en deux, « − Série » et « + Série ». On annonce ses quatre séries avant
  de commencer, puis on les coche une à une. « − Série » ne retire que des
  séries pas encore cochées. Les exercices du programme gardent leur bouton.
- **Une série ajoutée recopie la précédente** : mêmes charges, mêmes
  répétitions, y compris une valeur corrigée avant de la faire. Passer la
  première à 60 kg met les suivantes à 60 kg.
- **Un exercice ajouté reprend sa dernière exécution** : sa première série part
  de la première série de travail de la dernière fois, échauffement écarté.

### Corrigé

- **Les records battus s'affichent tous à la clôture** : deux exercices qui
  battaient leur record sur leur première série se partageaient le même
  identifiant dans la carte, qui pouvait alors en doubler ou en perdre un.
- **Décocher une série hors programme ne l'efface plus** : elle redevient à
  faire, au même rang et avec ses valeurs. Un appui à côté de la case ne fait
  plus perdre une série faite. Pour la retirer, on la décoche puis « − Série ».

- **La recherche d'exercices tolère le pluriel et les mots soudés** :
  « tractions » trouve « Traction » et le place en tête, « pullups » trouve
  « Pull-up », « pushup » trouve « Push-up ». Même règle que sur le web. Un mot
  tapé au pluriel ne fait plus croire qu'un exercice est absent.

## [1.5.0] - 2026-11-15

### Ajouté

- **La bande des jours glisse** : sur « Aujourd'hui », un geste vers la gauche
  découvre les jours qui viennent, vers la droite ceux d'avant, jusqu'au bout de
  ce que le téléphone a synchronisé (deux semaines devant, un mois derrière). La
  bande s'arrête toujours sur un jour entier, et la faire glisser ne change pas
  le jour affiché. Un bouton calendrier apparaît dans l'en-tête dès qu'on s'est
  éloigné, et ramène à aujourd'hui. Au-delà d'une semaine, le titre donne la
  date (« 22 novembre ») plutôt qu'un nom de jour devenu ambigu.
- **Le repos se suit hors de l'app** : téléphone verrouillé ou une autre app à
  l'écran, le décompte du repos passe dans les notifications et défile tout
  seul, avec ce qui vient ensuite (« À suivre : … »). Il ne sonne ni ne vibre.
  Il disparaît au retour dans l'app, où la barre de repos reprend la main, et à
  la fin du repos, où l'avertissement « Repos terminé » prend le relais. Un
  appui dessus rouvre la séance là où on l'a laissée.

### Corrigé

- **Le record au poids du corps a enfin sa couronne** : pompes, tractions ou
  dips sans charge se mesurent au plus de répétitions jamais enchaînées. 15
  pompes après 14 s'affichent comme un record (« Record +1 rep »), en séance
  comme sur « Séance terminée ». La toute première fois reste une première, pas
  un record. L'historique de l'exercice affiche aussi ce record en
  répétitions. Demande un serveur à jour et une synchro hors séance.

## [1.4.0] - 2026-11-13

### Modifié

- **Le record a une couronne** : la série qui bat le record se teinte et prend
  une couronne à la place de son numéro, et l'exercice affiche ce qu'elle a
  gagné (« Record +2,5 kg »). La couronne marque aussi le record dans
  l'historique de l'exercice. Elle remplace le petit losange rouge.
- **« Séance terminée » nomme les records battus** : une carte les liste un par
  un, avec la charge, le gain et la marque d'avant, au lieu de la phrase
  « Record battu sur N exercices ».
- **Le ressenti se donne en dessins** : la forme se choisit parmi cinq
  bonhommes, d'avachi à bras en l'air, et la difficulté sur un escalier de dix
  marches qui rougit en montant. Le bonhomme choisi revient sur « Séance
  terminée ».

### Ajouté

- **Exercice bouclé** : quand toutes ses séries sont faites, l'exercice passe
  au vert, affiche « Bouclé », et annonce le suivant (« Ensuite : … »).
- **Quelques mouvements discrets** : la case rebondit quand on coche une série,
  l'exercice bouclé tire un filet de fin, le bonhomme choisi sautille. Ils ne
  jouent qu'au moment du geste et s'éteignent avec le réglage Android
  « Supprimer les animations ».

## [1.3.0] - 2026-10-26

### Ajouté

- **Le ressenti de la séance** : après « Clôturer », un écran demande comment on
  s'est senti (forme, de très faible à très en forme) et à quel point c'était dur
  (difficulté de 1 à 10), aux échelles de Garmin. Facultatif (« Passer »), il se
  modifie ensuite depuis « Séance terminée », et s'affiche sur les cartes de
  l'historique. Il part au serveur avec la séance, hors réseau compris, et se lit
  sur le web. Le téléphone change une note mais ne la retire pas : c'est un geste
  du web. Face à un serveur plus ancien, la note est simplement ignorée.

- **Message** : Ajout d'un message général visible par tous les utilisateurs.

## [1.2.1] - 2026-10-20

### Ajouté

- **Les réglages de la machine se notent sur l'exercice** : un bloc de texte
  libre (« dossier : 5, jambe : 1 »), dans la feuille « Ajuster », qui se relit
  sous le nom de l'exercice à chaque séance suivante. Un appui dessus le corrige,
  même avant d'avoir démarré ou après la clôture. Le réglage appartient au compte,
  pas au téléphone : il part au serveur comme le réalisé, hors réseau compris, et
  revient sur un autre appareil. Le vider l'efface. **Demande le serveur à jour**
  (`PUT /api/exercises/{id}/setup`) : face à un serveur plus ancien, l'envoi est
  refusé et finit marqué dans les réglages.

### Corrigé

- **Le minuteur de repos ne se bloque plus** quand on change d'onglet ou qu'on
  verrouille l'écran. Il se remet à jour à la réouverture, et son alarme système
  est replanifiée si elle a été perdue.

## [1.2.0] - 2026-09-10

### Ajouté

- **Thème sombre**, avec un réglage à trois états dans « Affichage » : Système,
  Clair, Sombre. Par défaut l'app suit le téléphone ; le forcer ne change que cet
  appareil, les séances et le compte n'en savent rien. Les deux papiers sortent de
  la **même** source que le clair — la feuille de tokens du serveur, qui publie
  désormais un second jeu que le site, lui, n'active pas. Rien n'est recopié, et
  un token de couleur qui manquerait à l'un des deux fait échouer la publication
  plutôt que d'arriver en salle avec la mauvaise valeur. Tous les couples
  encre/fond de l'app sont vérifiés à AA dans les deux jeux.
- **Le record se voit sur la série qui vient de le battre** : un losange rouge en
  fin de ligne, dans une gouttière réservée pour que rien ne bouge au moment où
  l'on coche. La règle est celle du serveur, sans rien y ajouter — charge maximale
  brute, aucune estimation, échauffement et exercice sauté exclus, série chiffrée
  obligatoire, et pas de record au poids du corps. Un exercice qu'on n'a jamais
  chargé n'a rien à battre : sa première charge est une première. Un seul losange
  par exercice, porté par la meilleure série, et le mot s'écrit à la clôture.

### Corrigé

- **« Dernière fois » ne parle plus de la séance en cours.** Elle se lit avant de
  charger la barre : elle doit dire ce qui précède, jamais ce qu'on est en train
  de faire. Un simple verrouillage d'écran entre deux séries suffisait pourtant à
  déclencher une synchronisation, et l'historique redescendait alors en incluant
  les séries qu'on venait de cocher — juste au-dessus d'elles. Ce repère est
  maintenant gelé pour la durée de la séance ; il se remet à jour dès qu'elle est
  terminée.

### Modifié

- **Moins de batterie, écran allumé.** Le minuteur de repos re-dessinait l'écran
  de séance entier une fois par seconde, soit la moitié d'une séance d'une heure ;
  il ne redessine plus que sa propre barre. Les onglets restaient vivants sous la
  séance et recalculaient à chaque série cochée : ils sont maintenant suspendus
  tant qu'elle est ouverte. Enfin, une rafale de « + 15 s » ne replanifie plus
  quatre alarmes système, et la permission de notifier n'est plus relue à chaque
  repos. Rien ne change à l'usage.

## [1.1.1] - 2026-08-26

### Ajouté

- Le dépôt se travaille aussi sous Windows : les fins de ligne sont normalisées
  en LF (`.gitattributes`) et les scripts npm passent par `cross-env`. Sans quoi
  `npm run lint` remontait un « Delete ␍ » par ligne pendant que la CI passait,
  et `npm run android` échouait hors shell POSIX. Rien ne bouge dans
  l'application.

### Modifié

- La réorganisation d'une séance n'est plus enfermée dans un bloc : un exercice
  se tire **d'un bloc à l'autre**, échauffement compris, et se pose là où il est
  réellement mené. Le bloc d'arrivée le compte dans son total, la barre du bas
  suit, et un bloc vidé reste visible en mode réorganisation pour qu'on puisse y
  revenir. Comme avant, l'ordre est **local au téléphone** : il ne modifie pas le
  programme et ne part pas au serveur. Un exercice qui change de bloc quitte son
  superset — il se ré-enchaîne au besoin.
- Le titre de l'écran de séance est le **nom de la séance** plutôt que le mot
  « Séance » : le vrai nom se lisait un étage plus bas, plus petit, dans la
  bande de tête, qui n'en garde plus que ce qui n'y est pas déjà — le plan et la
  progression — et disparaît quand il ne lui reste rien. L'en-tête est resserré
  et les pastilles (« En cours », « Terminée », « À synchroniser ») remontent
  sur la ligne du retour : en séance, la hauteur prise en tête est prise à la
  série en cours. Les cibles, elles, ne rétrécissent pas.

### Corrigé

- Une série corrigée ne déborde plus, à aucune largeur d'écran. Une ligne dont
  la charge **et** les répétitions ont été corrigées écrivait quatre valeurs
  avec leurs unités deux fois chacune ; sur un écran étroit elles passaient sous
  la case à cocher, puis hors du filet, et Android coupait les mots au passage.
  Le prévu s'écrit désormais **sous** le saisi, barré et sans son unité, et
  l'unité s'écrit un pas plus petite que son nombre : une série corrigée demande
  exactement la même largeur qu'une série qui va comme prévu. Vérifié de 420 à
  260 dp.

## [1.1.0] - 2026-08-23

### Ajouté

- Correction d'une série **avant** de la faire : la zone de valeurs d'une ligne
  ouvre sa feuille qu'elle soit cochée ou non. Les valeurs saisies s'affichent sur
  la ligne et dans la barre du bas, et c'est ce qui se consigne quand on coche.
  Rien n'est écrit tant que la série n'est pas cochée, et le programme reste
  affiché à côté. De quoi corriger la charge de quatre séries d'un coup au lieu
  de les déclarer faites une à une pour pouvoir les corriger.
- Annulation d'une séance commencée, tant qu'elle n'est pas terminée. Une séance
  **prévue** redevient à faire : la borne de départ est retirée et tout ce qui y
  avait été coché est effacé, ici comme sur le web. Une séance **libre**, qui
  n'existait que parce qu'on l'avait créée, disparaît. Le geste est confirmé et
  sans retour, et il n'a rien à voir avec terminer une séance : rien n'entre dans
  l'historique.
- Réorganisation de la séance en cours : un mode « Réorganiser les exercices »
  permet de déplacer un exercice dans son bloc **en le tirant par sa poignée**,
  de l'enchaîner à son voisin en superset ou de l'en détacher. L'ordre est
  **local au téléphone**, il ne modifie pas le programme et ne part pas au
  serveur ; il décide de l'ordre d'affichage et de ce que la barre du bas propose
  de valider.
- Choix de l'axe de saisie d'une série hors programme, répétitions ou durée. Il
  n'était jusqu'ici déductible que des valeurs, donc figé en répétitions pour un
  exercice ajouté en séance ; les séries suivantes en héritent.

### Corrigé

- Une valeur tapée au clavier numérique est prise en compte sans avoir à valider
  le clavier d'abord. Taper « 12 » puis appuyer directement sur « Valider »
  enregistrait jusqu'ici la valeur d'avant : sur Android, appuyer sur un bouton
  ne referme pas forcément le champ, et la saisie restait en suspens.

## [1.0.1] - 2026-08-07

### Corrigé

- Le numéro de build annoncé par l'application correspond de nouveau à celui de
  l'APK installé. La 1.0.0 s'annonçait en build 1 et s'affichait donc comme trop
  ancienne pour le serveur, jusqu'à l'écran de mise à jour obligatoire.

## [1.0.0] - 2026-08-05

### Ajouté

- Noms d'exercices bilingues, avec la préférence de langue du compte.
- Préférence de silhouette.
- Comptage des séries validées sans valeur dans le résumé de séance.

### Modifié

- L'application s'appelle désormais « Kadens Live ».

## [0.0.3] - 2026-08-04

### Modifié

- Navigation et interactions revues dans la séance en direct : actions des
  boutons et guidage.

## [0.0.2] - 2026-08-03

### Modifié

- Distinction explicite entre une séance en cours et une séance clôturée : une
  séance clôturée ne se reprend plus.

## [0.0.1] - 2026-08-03

Première version publiée.

### Ajouté

- Connexion et appairage par QR code, avec configuration de l'URL du serveur.
- Base SQLite locale et moteur de synchronisation hors ligne : pull, push et
  file d'attente des modifications.
- Séance en direct : programme, log série par série, écarts sur les exercices,
  minuteur de repos et clôture de séance.
- Bibliothèque d'exercices avec recherche, filtres et facettes.
- Navigation par onglets : Historique, Aujourd'hui, Réglages.
- Réglages : préférences, repos automatique et état de la synchronisation.
- Gestion des erreurs et des états hors ligne.
- Identité visuelle, typographie et composants de base.
- Accessibilité et contrastes conformes.
- Bandeau de mise à jour signalant une version plus récente.
- Chaîne de build : APK de release signé, publié en GitHub Release sur tag.

[Non publié]: https://github.com/Kadens-corp/kadens-mobile/compare/v1.11.0...HEAD
[1.11.0]: https://github.com/Kadens-corp/kadens-mobile/compare/v1.10.0...v1.11.0
[1.10.0]: https://github.com/Kadens-corp/kadens-mobile/compare/v1.9.0...v1.10.0
[1.9.0]: https://github.com/Kadens-corp/kadens-mobile/compare/v1.8.0...v1.9.0
[1.8.0]: https://github.com/Kadens-corp/kadens-mobile/compare/v1.7.1...v1.8.0
[1.7.1]: https://github.com/Kadens-corp/kadens-mobile/compare/v1.7.0...v1.7.1
[1.7.0]: https://github.com/Kadens-corp/kadens-mobile/compare/v1.6.0...v1.7.0
[1.6.0]: https://github.com/Kadens-corp/kadens-mobile/compare/v1.5.0...v1.6.0
[1.5.0]: https://github.com/Kadens-corp/kadens-mobile/compare/v1.4.0...v1.5.0
[1.4.0]: https://github.com/Kadens-corp/kadens-mobile/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/Kadens-corp/kadens-mobile/compare/v1.2.1...v1.3.0
[1.2.1]: https://github.com/Kadens-corp/kadens-mobile/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/Kadens-corp/kadens-mobile/compare/v1.1.1...v1.2.0
[1.1.1]: https://github.com/Kadens-corp/kadens-mobile/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/Kadens-corp/kadens-mobile/compare/v1.0.1...v1.1.0
[1.0.1]: https://github.com/Kadens-corp/kadens-mobile/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/Kadens-corp/kadens-mobile/compare/v0.0.3...v1.0.0
[0.0.3]: https://github.com/Kadens-corp/kadens-mobile/compare/v0.0.2...v0.0.3
[0.0.2]: https://github.com/Kadens-corp/kadens-mobile/compare/v0.0.1...v0.0.2
[0.0.1]: https://github.com/Kadens-corp/kadens-mobile/releases/tag/v0.0.1
