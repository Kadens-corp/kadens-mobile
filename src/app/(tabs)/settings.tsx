import Constants from 'expo-constants';
import { Children, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Alert, Linking, Platform, Pressable, ScrollView, Text, View } from 'react-native';

import { deviceName, getApiBaseUrl, refreshMe, signOut, useSession } from '@/api';
import {
  Button,
  FilterChip,
  Header,
  Icon,
  NumberStepper,
  Switch,
  type IconName,
} from '@/components';
import {
  clearDatabase,
  localDate,
  patchPreferences,
  seedDemo,
  type BodySilhouette,
  type ExerciseLanguage,
} from '@/db';
import {
  dayOffset,
  REST_STEP,
  setNotifications,
  shortDate,
  startRest,
  useExerciseLanguage,
  useExerciseNames,
  usePreferences,
  useToday,
  type ExerciseNameBook,
} from '@/session';
import {
  MAX_ATTEMPTS,
  rearmExhausted,
  resyncAll,
  syncNow,
  useAppVersion,
  useMutationQueue,
  useSyncState,
  useSyncStatus,
  type QueuedMutation,
  type SyncPhase,
} from '@/sync';
import {
  layout,
  setThemeChoice,
  setThemePreference,
  space,
  text,
  themed,
  useColors,
  useStyles,
  type PalettePreference,
  type ThemePreference,
} from '@/theme';

/**
 * Écran « Réglages » (KL-35).
 *
 * Il **remplace l'écran de diagnostic**, qui portait depuis KL-25 la seule
 * déconnexion de l'app, l'état de la file et les réglages de repos faute d'un
 * endroit à eux. Ce qui s'y vérifiait à la main (ping, bootstrap, compteurs de
 * tables) disparaît avec lui : c'était l'outillage d'un socle qu'on construisait,
 * pas une fonction de l'app. Seul le jeu de démonstration reste, sous `__DEV__`,
 * parce que rien d'autre ne remplit une base sans serveur.
 *
 * ## Une ligne par réglage
 *
 * Chaque groupe est un bloc de lignes : le libellé à gauche, la valeur ou le
 * contrôle à droite, un filet entre deux. L'écran d'avant empilait des cartes,
 * des boutons pleine largeur qui écrivaient leur état (« Vibration : activée »)
 * et des paragraphes d'aide ; il faisait deux écrans et demi pour une dizaine de
 * réglages. Les bascules sont devenues des `Switch`, les quatre thèmes deux
 * rangées de pilules (couleurs, papier), l'aide une ligne sous le groupe.
 *
 * ## Ce qu'il montre, dans cet ordre
 *
 * Synchronisation, repos, son et notifications, affichage, puis compte et
 * application. D'abord ce qu'on vient **régler**, ensuite ce qu'on vient
 * **lire**. La synchronisation reste en tête parce que c'est la seule chose qui
 * puisse mal aller sans qu'aucun autre écran le dise. La déconnexion ferme la page : c'est le geste
 * qu'on fait le moins, et celui qu'on ne veut pas faire par erreur.
 *
 * ## Il se lit hors réseau, comme tout le reste
 *
 * Rien n'est demandé au serveur à l'ouverture, à une exception près : une session
 * **restaurée** n'a qu'un jeton, pas de compte (`api/session.ts`), et l'écran
 * complète alors l'identité en tâche de fond. L'échec est ignoré (l'écran
 * affiche ce qu'il a) et un `401` purge la session, ce qui est le comportement
 * voulu : un jeton révoqué depuis `/profile/settings` se découvre ici.
 *
 * ## Une seule action primaire, et elle bouge
 *
 * Règle 2 du design system. Le rouge va à « Synchroniser » **quand il y a
 * quelque chose à envoyer**, et à rien du tout sinon : un écran de réglages où
 * tout est à jour n'a aucune action urgente, et un bouton rouge permanent ne
 * dirait plus rien.
 */
export default function SettingsScreen() {
  const styles = useStyles(sheets);
  return (
    <View style={styles.screen}>
      {/*
        Aucun retour arrière depuis KL-37 : les réglages sont une **destination**
        de la barre basse, plus un écran empilé. Un bouton « Retour » sur une
        destination renverrait vers l'onglet précédent, ce qu'un onglet fait
        déjà, mieux.
      */}
      <Header eyebrow="Cet appareil" title="Réglages" />

      <ScrollView contentContainerStyle={styles.page}>
        <SyncGroup />
        <RestGroup />
        <AlertsGroup />
        <DisplayGroup />
        <AccountGroup />
        <AppGroup />
        <SignOutButton />
      </ScrollView>
    </View>
  );
}

/* --- Synchronisation ------------------------------------------------------- */

/**
 * L'état de la synchronisation, et les trois gestes qui agissent dessus.
 *
 * **La dernière réussite se lit dans `sync_state`, pas dans le moteur.** L'état
 * du moteur vit en mémoire et repart vide à chaque lancement : après un
 * redémarrage, il annoncerait « jamais synchronisé » sur une base descendue une
 * heure plus tôt. Ce qui vient du moteur, c'est ce qui se passe *maintenant* (la
 * phase) et la dernière erreur.
 *
 * La file vide se dit dans sa ligne « En attente : rien », pas par un état vide
 * dessiné : c'est une des deux exceptions assumées de KL-38.
 */
function SyncGroup() {
  const styles = useStyles(sheets);
  const status = useSyncStatus();
  const state = useSyncState();
  const queue = useMutationQueue();
  const today = useToday();
  const setupIds = useMemo(
    () => queue.flatMap((row) => (row.exerciseId === null ? [] : [row.exerciseId])),
    [queue],
  );
  const names = useExerciseNames(setupIds);

  const [working, setWorking] = useState(false);
  const [report, setReport] = useState<string | null>(null);

  const busy = status.phase !== 'idle' || working;
  const exhausted = queue.filter((row) => row.exhausted);

  async function run(action: () => Promise<string | null>) {
    setWorking(true);
    setReport(null);

    try {
      setReport(await action());
    } finally {
      setWorking(false);
    }
  }

  function synchronize() {
    void run(async () => {
      const outcome = await syncNow('manual');

      if (!outcome.ok || outcome.pull === null) {
        return null;
      }

      const pushed = outcome.push?.pushed ?? 0;
      const known = `${outcome.pull.schedule} séance${outcome.pull.schedule > 1 ? 's' : ''} à jour`;

      // « 0 envoyée » est du bruit : le cas nominal est justement qu'il n'y ait
      // rien à envoyer.
      return pushed > 0
        ? `${pushed} envoyée${pushed > 1 ? 's' : ''} · ${known}`
        : `${known}, rien à envoyer`;
    });
  }

  function retryExhausted() {
    void run(async () => {
      const rearmed = rearmExhausted();
      const outcome = await syncNow('manual');

      return outcome.ok
        ? `${rearmed} envoi${rearmed > 1 ? 's' : ''} rejoué${rearmed > 1 ? 's' : ''}`
        : null;
    });
  }

  function confirmResync() {
    Alert.alert(
      'Tout resynchroniser ?',
      'La base de cet appareil est effacée puis retéléchargée en entier. Rien n’est perdu tant que tout est parti au serveur, et c’est justement ce qui est vérifié avant d’effacer.',
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Resynchroniser', onPress: () => void run(resync) },
      ],
    );
  }

  const pending = queue.length;
  // L'état se lit dans l'en-tête du groupe, avant les lignes. Le vert ne dit que
  // « à jour » ; une file qui attend n'est pas une panne (un sous-sol suffit),
  // elle s'écrit à l'encre, et le rouge reste au bouton.
  const summary = busy
    ? { label: phaseLabel(status.phase), tone: styles.statusMuted }
    : pending > 0
      ? {
          label: `${pending} envoi${pending > 1 ? 's' : ''} en attente`,
          tone: styles.statusPending,
        }
      : { label: 'À jour', tone: styles.statusDone };

  return (
    <Group
      title="Synchronisation"
      right={<Text style={[styles.status, summary.tone]}>{summary.label}</Text>}
      notes={[
        state?.windowFrom && state.windowTo
          ? {
              key: 'window',
              text: `Séances couvertes du ${shortDate(state.windowFrom)} au ${shortDate(state.windowTo)}.`,
            }
          : null,
        report ? { key: 'report', text: report } : null,
        // Hors réseau n'est pas une panne : c'est l'état nominal en salle.
        status.lastError
          ? {
              key: 'error',
              text: status.offline ? `Hors réseau. ${status.lastError}` : status.lastError,
              fault: !status.offline,
            }
          : null,
      ]}
    >
      <Row label="Dernière réception" value={when(state?.lastPulledAt ?? null, today)} />
      <Row label="Dernier envoi" value={when(state?.lastPushedAt ?? null, today)} />
      {pending === 0 ? (
        <Row label="En attente" value="rien" />
      ) : (
        <View style={styles.queue}>
          {queue.map((row) => (
            <QueueRow key={row.id} mutation={row} names={names} today={today} />
          ))}
        </View>
      )}

      {/*
        L'unique action primaire de l'écran, et seulement quand il y a
        effectivement quelque chose à envoyer (règle 2).
      */}
      <View style={styles.actions}>
        <Button
          label={busy ? 'Synchronisation…' : 'Synchroniser'}
          variant={pending > 0 ? 'primary' : 'secondary'}
          block
          disabled={busy}
          onPress={synchronize}
        />
        {exhausted.length > 0 ? (
          <Button
            label="Rejouer les envois marqués"
            variant="secondary"
            block
            disabled={busy}
            accessibilityHint="Remet à zéro leur compteur de tentatives et relance un envoi"
            onPress={retryExhausted}
          />
        ) : null}
      </View>

      <ActionRow
        label="Tout resynchroniser"
        icon="refresh-cw"
        disabled={busy}
        accessibilityHint="Efface la base de cet appareil et la retélécharge en entier"
        onPress={confirmResync}
      />
    </Group>
  );
}

/**
 * Une séance, ou un réglage de machine, qui attend de partir.
 *
 * Le titre plutôt que l'uuid : la file est faite pour être lue par celui qui
 * s'est entraîné, pas par celui qui a écrit le moteur. Le compteur de tentatives
 * ne s'affiche **qu'à partir du premier refus** : le cas nominal (une séance qui
 * attend du réseau) n'a rien d'un échec et n'a pas à ressembler à un décompte
 * avant abandon.
 */
function QueueRow({
  mutation,
  names,
  today,
}: {
  mutation: QueuedMutation;
  names: ExerciseNameBook;
  today: string;
}) {
  const styles = useStyles(sheets);
  const name =
    mutation.type === 'message.seen'
      ? 'Message lu'
      : mutation.type === 'exercise.setup'
        ? `Réglages · ${names.labelOf(mutation.exerciseId) ?? 'exercice retiré'}`
        : (mutation.title ??
          (mutation.type === 'schedule.delete' ? 'Séance supprimée' : 'Séance libre'));
  const day = mutation.date === null ? null : whenDay(mutation.date, today);

  return (
    <View style={styles.queueRow}>
      <View style={styles.queueHead}>
        <Text style={styles.name} numberOfLines={1}>
          {name}
        </Text>
        <View style={styles.spacer} />
        {mutation.attempts > 0 ? (
          <Text style={mutation.exhausted ? styles.queueFault : styles.numeric}>
            {mutation.attempts}/{MAX_ATTEMPTS}
          </Text>
        ) : null}
      </View>
      {day ? <Text style={styles.queueDay}>{day}</Text> : null}
      {/* La raison ne se rend que si le serveur a **refusé** : c'est exactement
          ce que `attempts > 0` veut dire, un réseau absent n'incrémente rien
          (`sync/queue.ts`). Sans cette condition, chaque ligne afficherait un
          message réseau et ferait lire une panne là où il n'y a qu'un sous-sol. */}
      {mutation.attempts > 0 && mutation.lastError ? (
        <Text style={styles.queueFault}>{mutation.lastError}</Text>
      ) : null}
    </View>
  );
}

/**
 * Ce que le moteur est en train de faire. « En cours » couvre le moment où
 * l'écran travaille sans que le moteur tourne : la purge d'un « tout
 * resynchroniser », entre les deux cycles.
 */
function phaseLabel(phase: SyncPhase): string {
  switch (phase) {
    case 'pushing':
      return 'Envoi';
    case 'pulling':
      return 'Réception';
    default:
      return 'En cours';
  }
}

/** Le rapport d'un « tout resynchroniser », en une phrase. */
async function resync(): Promise<string> {
  const outcome = await resyncAll();

  switch (outcome.refusedBy) {
    case 'pending':
      return `Rien n’a été effacé : ${outcome.pending} envoi${outcome.pending > 1 ? 's' : ''} attend${outcome.pending > 1 ? 'ent' : ''} encore. Rejoue-les d’abord.`;
    case 'unreachable':
      return `Rien n’a été effacé : ${outcome.error ?? 'le serveur n’a pas répondu.'}`;
    default:
      return outcome.ok
        ? 'Base locale reconstruite depuis le serveur.'
        : `Base effacée, mais le retéléchargement a échoué : ${outcome.error ?? 'raison inconnue'}. Il reprendra à la prochaine synchronisation.`;
  }
}

/* --- Repos ----------------------------------------------------------------- */

/**
 * Les réglages de repos (KL-31).
 *
 * Le pas est de 15 secondes, comme l'ajustement en séance : deux granularités
 * pour la même valeur donneraient des durées qui ne tombent jamais juste.
 *
 * Le test de notification n'est pas un outil de développement : c'est le seul
 * moyen de savoir **avant** une séance si ce téléphone laisse passer la
 * notification et la vibration (canal Android muet, mode silencieux, permission
 * refusée). Le découvrir barre en main serait le découvrir trop tard.
 */
function RestGroup() {
  const styles = useStyles(sheets);
  const preferences = usePreferences();

  return (
    <Group
      title="Repos"
      notes={[
        {
          key: 'default',
          text: 'Durée par défaut. Celle du programme l’emporte toujours.',
        },
      ]}
    >
      <Line label="Durée">
        <View style={styles.stepper}>
          <NumberStepper
            accessibilityLabel="Durée de repos par défaut"
            value={preferences.restSeconds}
            onChange={(next) => patchPreferences({ restSeconds: next })}
            step={REST_STEP}
            min={REST_STEP}
            max={3600}
            unit="s"
          />
        </View>
      </Line>

      {/* Le même réglage qu'en séance, où il vit vraiment (barre basse) : ici
          il est **trouvable**, là-bas il est sous le pouce au moment où on
          s'aperçoit qu'un décompte n'a rien à faire dans ce qu'on fait. */}
      <View style={styles.inset}>
        <Switch
          label="Départ automatique"
          value={preferences.autoRest}
          accessibilityHint="Démarrer le repos en validant une série"
          onValueChange={(autoRest) => patchPreferences({ autoRest })}
        />
      </View>
      <View style={styles.inset}>
        <Switch
          label="Vibration en fin de repos"
          value={preferences.vibrate}
          onValueChange={(vibrate) => patchPreferences({ vibrate })}
        />
      </View>

      <ActionRow
        label="Tester un repos de 15 s"
        icon="play"
        accessibilityHint={
          preferences.notifications
            ? 'Passe l’app en arrière-plan pour voir la notification arriver'
            : 'Les notifications sont coupées, seule la barre de repos s’affichera'
        }
        onPress={() => startRest(REST_STEP, 'Test')}
      />
    </Group>
  );
}

/* --- Son et notifications -------------------------------------------------- */

/**
 * Ce que l'app fait entendre, et ce qu'elle affiche quand on n'y est plus.
 *
 * Un seul interrupteur pour l'alerte de fin de repos et le décompte du volet :
 * couper l'un sans l'autre laisserait un minuteur muet, ou une alerte sortie de
 * nulle part. Il passe par `setNotifications` et non `patchPreferences`, parce
 * qu'un repos peut courir pendant qu'on le bascule.
 *
 * La vibration reste dans « Repos » : elle appartient à la fin du repos, et part
 * aussi quand l'app est à l'écran, sans aucune notification.
 */
function AlertsGroup() {
  const styles = useStyles(sheets);
  const preferences = usePreferences();

  return (
    <Group
      title="Son et notifications"
      notes={[
        {
          key: 'notifications',
          text: 'Hors de l’app : le décompte du repos et l’alerte de fin.',
        },
      ]}
    >
      <View style={styles.inset}>
        <Switch
          label="Notifications"
          value={preferences.notifications}
          accessibilityHint="Le décompte du repos et l’alerte de fin, hors de l’app"
          onValueChange={setNotifications}
        />
      </View>
      <View style={styles.inset}>
        <Switch
          label="Son des badges"
          value={preferences.badgeSound}
          onValueChange={(badgeSound) => patchPreferences({ badgeSound })}
        />
      </View>
    </Group>
  );
}

/* --- Affichage ------------------------------------------------------------- */

/** Le papier : clair, sombre, ou celui du téléphone. */
const PAPERS: { value: ThemePreference; label: string; hint: string }[] = [
  { value: 'light', label: 'Clair', hint: 'Garder le papier clair, quoi que dise le téléphone' },
  { value: 'dark', label: 'Sombre', hint: 'Garder le papier sombre, quoi que dise le téléphone' },
  { value: 'system', label: 'Auto', hint: 'Passer en clair ou en sombre avec le téléphone' },
];

const PALETTES: { value: PalettePreference; label: string; hint: string }[] = [
  {
    value: 'kadens',
    label: 'Kadens',
    hint: 'Peindre l’app avec les couleurs choisies sur le site',
  },
  {
    value: 'classic',
    label: 'Classique',
    hint: 'Revenir à l’app en encre et papier, le rouge pour seul accent',
  },
];

const SILHOUETTES: { value: BodySilhouette; label: string }[] = [
  { value: 'male', label: 'Homme' },
  { value: 'female', label: 'Femme' },
];

/**
 * Ce qui ne change que le rendu, sur ce téléphone : les couleurs, le papier,
 * la silhouette.
 *
 * **Des réglages d'affichage, pas des données de compte.** Le serveur porte bien
 * un sexe sur la fiche athlète, mais il sert au score de force normalisé, il
 * n'est pas dans le contrat mobile, et il accepte une valeur qui ne désigne aucun
 * dessin. Le thème, lui, n'a nulle part où aller côté serveur : le site n'active
 * jamais son propre jeu sombre, il l'exporte pour ici. L'en-tête de l'écran dit
 * déjà « Cet appareil », ils y sont chez eux.
 *
 * ## Deux rangées au lieu de quatre thèmes
 *
 * Un thème croise deux réglages : la palette (Kadens, les couleurs choisies sur
 * le site ; Classique, l'app d'avant la refonte en couleurs) et le papier. Ils
 * se règlent chacun sur sa rangée : la grille « Kadens clair / Kadens sombre /
 * Classique clair / Classique sombre » plus « Suivre le téléphone » faisait cinq
 * pilules pour deux questions, et mélangeait une bascule du papier aux thèmes.
 * « Auto » est désormais un papier comme les deux autres.
 *
 * Changer de palette passe par `setThemeChoice` et non `patchPreferences` : le
 * magasin du thème doit être prévenu, sinon l'app garde ses couleurs jusqu'au
 * prochain lancement. Elle garde le papier choisi, « Auto » compris.
 */
function DisplayGroup() {
  const styles = useStyles(sheets);
  const preferences = usePreferences();

  return (
    <Group
      title="Affichage"
      notes={[{ key: 'device', text: 'Auto suit le téléphone. Ne change que cet appareil.' }]}
    >
      <Line label="Couleurs">
        <View style={styles.control}>
          {PALETTES.map((option) => (
            <FilterChip
              key={option.value}
              label={option.label}
              selected={preferences.palette === option.value}
              accessibilityHint={option.hint}
              fill
              onPress={() => setThemeChoice(option.value, preferences.theme)}
            />
          ))}
        </View>
      </Line>
      <Line label="Papier">
        <View style={styles.control}>
          {PAPERS.map((option) => (
            <FilterChip
              key={option.value}
              label={option.label}
              selected={preferences.theme === option.value}
              accessibilityHint={option.hint}
              fill
              onPress={() => setThemePreference(option.value)}
            />
          ))}
        </View>
      </Line>
      {/* Elle sert au dessin des muscles chargés, à la clôture d'une séance. */}
      <Line label="Silhouette">
        <View style={styles.control}>
          {SILHOUETTES.map((option) => (
            <FilterChip
              key={option.value}
              label={option.label}
              selected={preferences.silhouette === option.value}
              accessibilityHint="Le corps dessiné à la clôture d’une séance"
              fill
              onPress={() => patchPreferences({ silhouette: option.value })}
            />
          ))}
        </View>
      </Line>
    </Group>
  );
}

/* --- Compte ---------------------------------------------------------------- */

/**
 * Qui est connecté, sur quel serveur, depuis quel appareil.
 *
 * Les lignes ne sont pas décoratives : c'est la seule façon, depuis le
 * téléphone, de vérifier qu'on parle au bon serveur (une IP LAN de développement
 * et la production se ressemblent) et de retrouver l'appareil tel que
 * `/profile/settings` le nomme, pour savoir lequel révoquer.
 *
 * La langue des noms d'exercices est en lecture seule, et dans le groupe du
 * **compte** : elle se règle sur le site, le téléphone ne fait que la suivre.
 * Elle est écrite ici parce qu'un écran soudain en anglais se lit comme un bug
 * tant qu'on ne sait pas d'où ça vient.
 */
function AccountGroup() {
  const session = useSession();
  const language = useExerciseLanguage();

  useCompletedIdentity(session.user === null);

  return (
    <Group title="Compte">
      <Row label="Email" value={session.user?.email ?? 'connu une fois en ligne'} />
      <Row label="Serveur" value={getApiBaseUrl() ?? 'aucun serveur appairé'} middle />
      <Row label="Appareil" value={deviceName()} />
      <Row label="Noms d’exercices" value={`${languageLabel(language)}, via le site`} />
    </Group>
  );
}

/**
 * La déconnexion, seule en bas de page.
 *
 * Secondaire et non fantôme : elle doit se voir comme un bouton quand on la
 * cherche. Pas rouge pour autant, le rouge est réservé à l'action primaire
 * (règle 2) ; la confirmation porte la mise en garde, pas la couleur du bouton.
 */
function SignOutButton() {
  const queue = useMutationQueue();

  function confirmSignOut() {
    const pending = queue.length;

    Alert.alert(
      'Se déconnecter ?',
      pending > 0
        ? `${pending} envoi${pending > 1 ? 's' : ''} attend${pending > 1 ? 'ent' : ''} encore le serveur. La déconnexion efface les données de cet appareil : ce qu’il${pending > 1 ? 's contiennent' : ' contient'} serait perdu. Synchronise d’abord.`
        : 'Les séances téléchargées et le réalisé déjà envoyé sont effacés de cet appareil. Tout se retrouve sur le serveur à la prochaine connexion.',
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Se déconnecter', style: 'destructive', onPress: () => void signOutAndForget() },
      ],
    );
  }

  return <Button label="Se déconnecter" variant="secondary" block onPress={confirmSignOut} />;
}

/**
 * Déconnexion : la base locale part **avant** le jeton.
 *
 * L'ordre est celui du moindre mal si l'app est tuée entre les deux. Une base
 * vide avec un jeton valide se remplit toute seule au lancement suivant ; un
 * jeton effacé sur une base pleine laisserait le réalisé d'un compte déconnecté
 * sur l'appareil, sans plus aucun écran pour y accéder ni pour le pousser.
 *
 * L'URL du serveur survit (`clearDatabase`) : elle vient de l'appairage, pas du
 * compte. Se reconnecter par mot de passe reste donc possible sans rescanner de
 * QR.
 */
async function signOutAndForget(): Promise<void> {
  clearDatabase();
  await signOut();
}

/**
 * Complète l'identité d'une session restaurée, une fois, sans bloquer l'écran.
 *
 * `restoreSession()` ne rend qu'un jeton (elle ne valide rien au démarrage, pour
 * que l'app s'ouvre hors ligne) : sans ce rattrapage, l'écran afficherait
 * indéfiniment un compte inconnu sur un téléphone parfaitement connecté. L'échec
 * ne se dit pas : il n'y a rien à faire de plus, et hors réseau est l'état
 * nominal.
 */
function useCompletedIdentity(missing: boolean): void {
  useEffect(() => {
    if (!missing) {
      return;
    }

    void refreshMe().catch(() => {});
  }, [missing]);
}

/* --- Application ----------------------------------------------------------- */

/**
 * La version, et rien d'autre qu'elle en production.
 *
 * **Lue dans le manifeste embarqué** (`expo-constants`) et non par
 * `expo-application` : l'app n'embarque pas `expo-updates`, le manifeste est donc
 * figé au build et ne peut pas diverger du binaire installé, et `expo-application`
 * est un module natif de plus, donc un rebuild, pour une valeur qu'on a déjà.
 * KL-43 a posé le vrai besoin (comparer cette version à celle que le serveur
 * déclare) et la réponse n'a pas changé : `installedVersionCode()` (`@/sync`)
 * relit le même manifeste, avec la même réserve sur le développement.
 *
 * La section de développement n'existe que sous `__DEV__` : `seedDemo()` refuse
 * déjà de s'exécuter en production (elle pousserait de fausses séances au
 * serveur), le bouton n'a donc rien à faire dans un APK distribué.
 */
function AppGroup() {
  const styles = useStyles(sheets);
  const config = Constants.expoConfig;
  // Le verdict du contrôle de lancement (KL-43). Il est **lu**, jamais relancé :
  // le magasin est celui du layout racine, se monter ici ne redemande rien au
  // serveur.
  const version = useAppVersion();
  const updateUrl = version.status === 'update' ? version.installUrl : null;

  return (
    <Group title="Application">
      <Row
        label={config?.name ?? 'Kadens Live'}
        value={`${config?.version ?? 'inconnue'} · ${buildLabel()}`}
        mono
      />

      {/* La même information que le bandeau, à l'endroit où on vient la
          chercher volontairement. Le bouton reste secondaire : une mise à jour
          n'est pas l'action primaire d'un écran de réglages (règle 2). */}
      {updateUrl !== null ? (
        <View style={styles.actions}>
          <Text style={styles.body}>
            {version.latestVersionName === null
              ? 'Une mise à jour est disponible.'
              : `La version ${version.latestVersionName} est disponible.`}
          </Text>
          <Button
            label="Ouvrir la page d’installation"
            variant="secondary"
            block
            onPress={() => void Linking.openURL(updateUrl)}
          />
        </View>
      ) : null}

      {__DEV__ ? (
        <View style={styles.actions}>
          <Text style={styles.caption}>
            Développement uniquement : ces deux gestes n’existent pas dans l’app distribuée.
          </Text>
          <Button label="Injecter le jeu de démo" variant="secondary" block onPress={seedDemo} />
          <Button label="Vider la base" variant="ghost" block onPress={clearDatabase} />
        </View>
      ) : null}
    </Group>
  );
}

/**
 * Le numéro de build Android (`versionCode`), ou le mode d'exécution quand il n'y
 * en a pas, ce qui est le cas dès qu'on tourne sur Metro : le manifeste servi en
 * développement n'est pas celui d'un APK signé, et afficher « 1 » y ferait croire
 * à une version distribuée.
 */
function buildLabel(): string {
  if (__DEV__) {
    return 'développement';
  }

  const code = Platform.OS === 'android' ? Constants.expoConfig?.android?.versionCode : null;

  return code === null || code === undefined ? 'build inconnu' : `build ${code}`;
}

/* --- Briques d'affichage --------------------------------------------------- */

type Note = { key: string; text: string; fault?: boolean };

/**
 * Un groupe : un sur-titre, un bloc de lignes séparées par un filet, et ses
 * mentions dessous.
 *
 * Le filet est posé **entre** les enfants, jamais au-dessus du premier : c'est
 * pour ça que le groupe enveloppe chacun d'eux plutôt que de laisser chaque
 * ligne dessiner le sien. Un enfant `null` (une ligne conditionnelle) ne compte
 * pas, `Children.toArray` l'écarte.
 */
function Group({
  title,
  right,
  notes = [],
  children,
}: {
  title: string;
  right?: ReactNode;
  notes?: (Note | null)[];
  children: ReactNode;
}) {
  const styles = useStyles(sheets);
  const shown = notes.filter((note): note is Note => note !== null);

  return (
    <View style={styles.group}>
      <View style={styles.groupHead}>
        <Text accessibilityRole="header" style={styles.groupTitle}>
          {title}
        </Text>
        {right}
      </View>
      <View style={styles.block}>
        {Children.toArray(children).map((child, index) => (
          <View key={index} style={index > 0 ? styles.divided : null}>
            {child}
          </View>
        ))}
      </View>
      {shown.map((note) => (
        <Text key={note.key} style={note.fault ? styles.fault : styles.caption}>
          {note.text}
        </Text>
      ))}
    </View>
  );
}

/** Une ligne de réglage : le libellé à gauche, le contrôle à droite. */
function Line({ label, children }: { label: string; children: ReactNode }) {
  const styles = useStyles(sheets);
  return (
    <View style={[styles.line, styles.inset]}>
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
      {children}
    </View>
  );
}

/**
 * Une ligne « libellé / valeur ». Les valeurs tiennent sur une ligne : un
 * email ou une URL trop longs se coupent plutôt que de pousser le libellé
 * dehors, par le milieu pour une URL (`middle`), dont le port compte autant que
 * le début.
 */
function Row({
  label,
  value,
  mono = false,
  middle = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
  middle?: boolean;
}) {
  const styles = useStyles(sheets);
  return (
    <View accessible accessibilityLabel={`${label} : ${value}`} style={[styles.line, styles.inset]}>
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
      {/* Un email, une URL, un nom d'appareil ne sont pas des grandeurs : ils
          se rendent en Barlow comme tout contenu, la mono restant aux valeurs
          chiffrées (règle 4 et `theme/typography.ts`). */}
      <Text
        style={[mono ? styles.numeric : styles.value, styles.rowValue]}
        numberOfLines={1}
        ellipsizeMode={middle ? 'middle' : 'tail'}
      >
        {value}
      </Text>
    </View>
  );
}

/** Une ligne qui déclenche un geste, son icône à droite. */
function ActionRow({
  label,
  icon,
  disabled = false,
  accessibilityHint,
  onPress,
}: {
  label: string;
  icon: IconName;
  disabled?: boolean;
  accessibilityHint?: string;
  onPress: () => void;
}) {
  const styles = useStyles(sheets);
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.line,
        styles.inset,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Text style={styles.label}>{label}</Text>
      <Icon name={icon} size={17} color={colors.textSecondary} />
    </Pressable>
  );
}

/**
 * Un instant, en français, relatif au jour où on le lit.
 *
 * Écrit à la main comme tout le reste des libellés de date (`session/days.ts`) :
 * la présence d'ICU dans Hermes dépend de la variante embarquée, et un
 * `toLocaleString` qui retombe sur l'anglais donnerait « Aug 4 » au milieu d'une
 * identité qui n'a qu'une langue.
 */
function when(iso: string | null, today: string): string {
  if (iso === null) {
    return 'jamais';
  }

  const at = new Date(iso);

  if (Number.isNaN(at.getTime())) {
    return 'jamais';
  }

  const hours = String(at.getHours()).padStart(2, '0');
  const minutes = String(at.getMinutes()).padStart(2, '0');

  return `${whenDay(localDate(at), today)} à ${hours}:${minutes}`;
}

/** « aujourd'hui », « hier », sinon « 4 août ». */
function whenDay(date: string, today: string): string {
  switch (dayOffset(date, today)) {
    case 0:
      return 'aujourd’hui';
    case -1:
      return 'hier';
    case 1:
      return 'demain';
    default:
      return shortDate(date);
  }
}

/** « Français » / « Anglais ». Deux valeurs, pas de table : l'enum en a deux. */
function languageLabel(language: ExerciseLanguage): string {
  return language === 'en' ? 'Anglais' : 'Français';
}

/**
 * La largeur d'un contrôle posé à droite d'une ligne : le compteur de durée et
 * les rangées de pilules s'y alignent, si bien que des rangées de deux et de
 * trois pilules finissent au même bord. Elle cède sur un téléphone étroit
 * (`flexShrink`) plutôt que de pousser le libellé dehors.
 */
const CONTROL_WIDTH = 236;

const sheets = themed((c) => ({
  screen: { flex: 1, backgroundColor: c.bg },
  page: { paddingHorizontal: space[7], paddingVertical: space[8], gap: space[8] },
  spacer: { flex: 1 },

  group: { gap: space[2] },
  groupHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: space[4],
    paddingHorizontal: space[1],
  },
  groupTitle: { ...text.eyebrow, color: c.textSecondary },
  block: {
    backgroundColor: c.surfaceRaised,
    borderWidth: layout.hairline,
    borderColor: c.border,
  },
  divided: { borderTopWidth: layout.hairline, borderTopColor: c.divider },
  inset: { paddingHorizontal: space[7] },

  line: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[5],
    minHeight: layout.touchTarget,
    paddingVertical: space[3],
  },
  label: { ...text.body, color: c.text, flexShrink: 0 },
  value: { ...text.body, color: c.textSecondary },
  rowValue: { flexShrink: 1, textAlign: 'right' },
  control: {
    flexDirection: 'row',
    gap: space[2],
    width: CONTROL_WIDTH,
    flexShrink: 1,
  },
  stepper: { width: CONTROL_WIDTH, flexShrink: 1 },
  pressed: { backgroundColor: c.fill },
  disabled: { opacity: 0.4 },
  actions: { gap: space[4], paddingHorizontal: space[7], paddingVertical: space[5] },

  status: { ...text.eyebrow, color: c.textSecondary },
  statusMuted: { color: c.textSecondary },
  statusPending: { color: c.text },
  statusDone: { color: c.statusDone },

  name: { ...text.name, color: c.text, flexShrink: 1 },
  numeric: { ...text.numeric, color: c.text },
  body: { ...text.body, color: c.textSecondary },
  caption: { ...text.caption, color: c.textSecondary, paddingHorizontal: space[1] },
  // Le rouge dit l'échec, et rien d'autre (§5 règle 2). `statusMissedText` et non
  // `primary` : c'est le token que le web pose sur `.kd-flash--error`, et les
  // deux ne veulent pas dire la même chose (l'un est l'accent d'une action,
  // l'autre l'échec). Ils partagent leur valeur aujourd'hui, pas leur sens.
  fault: { ...text.body, color: c.statusMissedText, paddingHorizontal: space[1] },
  queueFault: { ...text.body, color: c.statusMissedText },
  queueDay: { ...text.caption, color: c.textSecondary },

  queue: { gap: space[5], paddingHorizontal: space[7], paddingVertical: space[5] },
  // Un filet gauche, comme les écarts de la clôture : la ligne se détache sans
  // introduire de teinte.
  queueRow: {
    gap: space[1],
    borderLeftWidth: 2,
    borderLeftColor: c.borderStrong,
    paddingLeft: space[5],
  },
  queueHead: { flexDirection: 'row', alignItems: 'baseline', gap: space[4] },
}));
