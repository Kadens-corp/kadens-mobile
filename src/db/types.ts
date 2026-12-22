/**
 * Le vocabulaire du domaine, tel que l'API le rend (KL-24).
 *
 * Deux familles de types vivent ici, et elles n'ont pas le même statut :
 *
 * - **Les énumérations** (`ActivityType`, `SetType`…) sont la transcription des
 *   tableaux de valeurs de `docs/api-mobile.md §6.7`. Elles sont écrites en
 *   unions de littéraux et non en `enum` TypeScript : ce qui circule sur le
 *   réseau et ce qui se stocke en base est la **chaîne**, un `enum` ajouterait
 *   un objet à l'exécution pour la même information.
 * - **Les formes JSON** (`PrescribedBlock`, `PerformanceSession`…) décrivent ce
 *   qu'une colonne `mode: 'json'` contient. Elles sont la copie conforme du
 *   producteur serveur (`ScheduledWorkoutPayload`, `PerformanceHistoryPayload`),
 *   parce que c'est le document reçu qui est stocké tel quel — voir `schema.ts`
 *   pour la raison.
 *
 * Ce fichier ne dépend de rien : ni de Drizzle, ni de React Native. C'est ce qui
 * permettra au client API (KL-25) de le partager sans tirer la base derrière lui.
 */

// --- Énumérations -----------------------------------------------------------

/** Statut d'une séance datée. Rien ne **déclôture** côté serveur (§4.1). */
export type ScheduledStatus = 'planned' | 'done' | 'missed';

/** Rôle d'un bloc : le bloc est une **section** de la séance, pas un superset. */
export type BlockRole = 'warmup' | 'main' | 'cooldown';

/**
 * Type de prescription. Seuls `sets_reps` et `sets_time` se saisissent sur le
 * téléphone : le reste est du cardio, il s'affiche et se coche (règle verrouillée
 * du dépôt, `CLAUDE.md §3`).
 */
export type PrescriptionType =
  'sets_reps' | 'sets_time' | 'amrap' | 'for_time' | 'distance_pace' | 'duration';

/** Type d'une série, prescrite comme réalisée. L'échauffement ne compte jamais. */
export type SetType = 'warmup' | 'normal' | 'degressive' | 'to_failure' | 'drop_set';

export type ActivityType = 'gym' | 'running' | 'swimming' | 'cycling' | 'mobility' | 'other';

/**
 * La langue sous laquelle les **noms d'exercices** s'affichent.
 *
 * Ce n'est pas de l'i18n : l'app reste française en dur, seuls les noms
 * d'exercices basculent — un mouvement de salle se pense souvent en anglais.
 * La valeur appartient au **compte** et descend du bootstrap ; elle ne se règle
 * pas ici, l'API n'ayant aucun moyen de la changer.
 */
export type ExerciseLanguage = 'fr' | 'en';

/**
 * La silhouette de la carte musculaire de clôture.
 *
 * Ici et non dans `@/components` avec les tracés qu'elle choisit : c'est une
 * valeur **persistée** (`preference.silhouette`), et le schéma ne peut pas
 * dépendre d'un composant. Le dessin, lui, ne connaît que ce type.
 */
export type BodySilhouette = 'male' | 'female';

/**
 * Le papier sur lequel l'app se peint : clair, sombre, ou ce que dit le
 * téléphone.
 *
 * Ici pour la même raison que `BodySilhouette` : c'est une valeur **persistée**
 * (`preference.theme`), et le schéma ne peut pas dépendre de `@/theme`. Le sens
 * du mot « thème » vit là-bas ; ici il n'y a qu'une colonne de trois valeurs.
 */
export type ThemePreference = 'system' | 'light' | 'dark';

/**
 * La palette dans laquelle l'app se peint : celle que le lecteur a choisie sur
 * le site (`kadens`, activités en couleur et accent à la couleur de sa muscu),
 * ou l'app d'avant la refonte en couleurs (`classic`, encre, papier et rouge). Persistée à côté du papier (`preference.palette`), pour
 * la même raison que lui ; ce qu'elle veut dire vit dans `@/theme`.
 */
export type PalettePreference = 'classic' | 'kadens';

/**
 * Une couleur `#rrggbb` par activité, telle que le bootstrap la descend
 * (`activityColors`) : la palette du compte, défaut compris. Partielle en type,
 * parce qu'elle vient d'un serveur qui peut avoir une activité de plus ou de
 * moins que cette version de l'app.
 */
export type ActivityColors = Partial<Record<ActivityType, string>>;

/**
 * L'annonce du KondenC, le récap annuel du site (#142), telle que le bootstrap la
 * descend. Le serveur décide de qui la voit ; le téléphone ne tranche que `until`,
 * parce qu'il peut rester des semaines sans le joindre.
 */
export interface KondencInvite {
  year: number;
  /** L'année n'est pas finie : ses chiffres bougent encore. */
  ongoing: boolean;
  beta: boolean;
  /** Dernier jour d'ouverture, **inclus**, en date de calendrier. */
  until: string;
  /** Absolue, à ouvrir telle quelle. */
  url: string;
}

export type TargetArea =
  | 'chest'
  | 'back'
  | 'lower_back'
  | 'traps'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'abs'
  | 'obliques'
  | 'glutes'
  | 'quadriceps'
  | 'hamstrings'
  | 'adductors'
  | 'calves'
  | 'shins'
  | 'full_body';

// --- Le prescrit, stocké tel qu'il descend ----------------------------------

/** Une série prescrite. `index` est le **rang réel**, pas la position dans la liste. */
export interface PrescribedSetLine {
  index: number;
  type: SetType;
  reps: number | null;
  weightKg: number | null;
  durationSeconds: number | null;
}

/**
 * Une ligne du programme.
 *
 * `prescribedId` est ce que le réalisé renvoie en `sourcePrescribedId` : c'est
 * lui, et lui seul, qui apparie prévu et fait.
 *
 * `summary` est la **seule** valeur pré-formatée de l'API (« 4 × 8 @ 80 kg ·
 * RPE 8 »). On la peint, on ne la relit pas.
 *
 * `groupLabel` (« A1 », « A2 ») est dérivé de l'ordre côté serveur, jamais
 * stocké : on se fie à l'égalité de préfixe, on ne l'analyse pas.
 */
export interface PrescribedExerciseLine {
  prescribedId: number;
  exerciseId: number | null;
  name: string | null;
  type: PrescriptionType | null;
  summary: string;
  groupLabel: string | null;
  restSeconds: number | null;
  rpe: number | null;
  notes: string | null;
  /** `null` pour un type de prescription qui ne compte pas de séries. */
  sets: PrescribedSetLine[] | null;
}

/** Une section de la séance. `rounds` = tours du bloc entier (circuit). */
export interface PrescribedBlock {
  id: number;
  label: string | null;
  role: BlockRole | null;
  rounds: number | null;
  exercises: PrescribedExerciseLine[];
}

/**
 * Ce que le programme d'une séance annonce, résumé une fois au pull (#19).
 *
 * Les listes (« Aujourd'hui », la bande de jours, l'historique) peignent une
 * séance à la couleur de son activité et annoncent ses exercices et ses séries,
 * mais ne lisent jamais `prescribed_snapshot` (`schema.ts`). Le résumé est donc
 * calculé là où le document arrive, et rangé sur la séance datée.
 *
 * `activities` compte les **exercices prescrits par activité**, la même entrée
 * que `ActivityType::rankByCount` côté serveur : c'est le classement qui dit la
 * dominante (aplat) et la deuxième (bande), et il se fait à la lecture
 * (`rankActivities`, `@/session`). Un exercice que la bibliothèque locale ne
 * connaît pas n'y compte pas.
 */
export interface ProgramDigest {
  activities: Partial<Record<ActivityType, number>>;
  /** Lignes du programme, tous blocs confondus. */
  exercises: number;
  /** Séries de travail prescrites : échauffement exclu, tours de bloc compris. */
  workingSets: number;
}

/** Le plan d'où vient une séance datée, quand elle en vient d'un. */
export interface PlanRef {
  id: number;
  title: string | null;
}

// --- L'historique de performance --------------------------------------------

/** Séries consécutives identiques fusionnées, rang réel conservé. */
export interface PerformanceSetGroup {
  type: SetType;
  count: number;
  reps: number | null;
  weightKg: number | null;
  durationSeconds: number | null;
  firstIndex: number;
  lastIndex: number;
}

/** Une séance résumée : la forme d'un point de la trajectoire d'un exercice. */
export interface PerformanceSession {
  date: string;
  workingSets: number;
  tonnageKg: number;
  topWeightKg: number | null;
  sets: PerformanceSetGroup[];
}

/**
 * Le record de charge : la série la plus lourde. Il n'existe pas sans kilos — au
 * poids du corps, c'est `PerformanceRepMax` qui parle.
 */
export interface PerformanceBest {
  date: string;
  type: SetType;
  reps: number | null;
  weightKg: number;
  durationSeconds: number | null;
}

/**
 * Le record au poids du corps : le plus de répétitions jamais enchaînées **sans
 * charge** (`PerformanceHistory::bestRepMaxesForIds`). C'est celui d'une pompe,
 * d'une traction à vide ou d'un dips. Ni charge ni durée : la valeur est le
 * compte, et c'est tout ce qu'il y a à comparer.
 */
export interface PerformanceRepMax {
  date: string;
  type: SetType;
  reps: number;
}

// --- La file de mutations ----------------------------------------------------

/**
 * Ce qu'une mutation en attente demande au serveur. Le téléphone écrit du
 * réalisé, ses réglages de machine et le « vu » d'un message programmé, il ne
 * programme rien — donc quatre valeurs, et pas une clé libre.
 *
 * Une mutation ne porte **que** sa clé : l'uuid d'une séance, l'identifiant d'un
 * exercice ou d'un message. Le document se relit dans la base locale au moment du push (KL-27).
 * Le figer ici en ferait une seconde version du réalisé, qui périmerait dès la
 * série suivante.
 */
export type MutationType = 'schedule.put' | 'schedule.delete' | 'exercise.setup' | 'message.seen';

/**
 * Une seule clé, jamais deux. Le `?: never` laisse lire `payload.uuid` sur
 * n'importe quelle ligne (il vaut alors `undefined` pour un réglage ou un
 * message) sans test de forme à chaque lecture — c'est ce que font les écrans
 * qui ne s'intéressent qu'aux séances.
 */
export type MutationPayload =
  | { uuid: string; exerciseId?: never; messageId?: never }
  | { exerciseId: number; uuid?: never; messageId?: never }
  | { messageId: number; uuid?: never; exerciseId?: never };

// --- Badges (#145) ---------------------------------------------------------

/** Famille d'un badge : elle choisit la silhouette et la variante d'animation. */
export type BadgeFamily = 'title' | 'tier' | 'event' | 'feat';

/**
 * Un badge tout juste gagné, tel que le rend la réponse du `PUT` (§6.8). Le
 * serveur décide, seul : l'app ne recalcule aucune règle, elle célèbre.
 */
export interface BadgeUnlock {
  key: string;
  family: BadgeFamily;
  name: string;
  description: string;
  level: number;
  levelLabel: string | null;
  /** Titres seulement. */
  league?: string;
  /** Un secret qu'on vient de trouver : un secret caché n'arrive jamais ici. */
  secret: boolean;
  awardedAt: string;
  svg: string | null;
  /**
   * Ce qui se voit avant le badge : la médaille du niveau d'avant, qui se
   * retourne, ou le cachet d'un secret, qui se fend. Absent d'un serveur plus
   * ancien, ou d'un badge rangé en file avant cette version.
   */
  before?: { kind: 'upgrade' | 'seal'; svg: string } | null;
  /** Titres seulement : la valeur battue, à rayer. */
  beaten?: string | null;
  next: { level: number; label: string | null; progress: number | null } | null;
}

/** Une carte de la vitrine (§6.13) : un badge gagné, ou public et à gagner. */
export interface BadgeCard {
  key: string;
  family: BadgeFamily;
  name: string;
  description: string;
  earned: boolean;
  level: number;
  label: string;
  date: string | null;
  levels: { label: string; date: string | null }[];
  progress: { current: string; next: string; ratio: number } | null;
  svg: string | null;
}

export interface BadgeTitle {
  key: string;
  name: string;
  description: string;
  state: 'mine' | 'beat' | 'vacant';
  holder: string | null;
  value: string | null;
  since: string | null;
  svg: string | null;
}

/** `GET /api/badges` : la vitrine, la même que l'onglet du profil web. */
export interface BadgeShelf {
  enabled: boolean;
  titlesHeld?: number;
  secretsLeft?: number;
  seal?: string | null;
  leagues?: {
    name: string;
    active: boolean;
    titles: BadgeTitle[];
    former: { name: string; value: string; since: string; until: string }[];
  }[];
  earned?: BadgeCard[];
  locked?: { family: string; badges: BadgeCard[] }[];
}
