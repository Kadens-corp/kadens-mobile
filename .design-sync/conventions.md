# Construire avec Kadens

Une identité (« Presse »), **deux surfaces qui ne se mélangent pas dans un même écran** :

|              | App mobile                                                    | Site web                                               |
| ------------ | ------------------------------------------------------------- | ------------------------------------------------------ |
| Quoi         | Suivi de séance Android, 390 px de large                      | Planification, 1080 px, trois paliers : 560, 900, 1200 |
| S'écrit avec | les composants (`Button`, `Card`, `Sheet`…) et `View`, `Text` | du **HTML et des classes `.kd-*`**, dans `<Site>`      |
| Se livre en  | React Native                                                  | Twig                                                   |
| Thème        | clair et sombre                                               | clair seulement                                        |

La demande ne dit pas laquelle : poser la question. L'interface est en français.

# App mobile

Des composants **React Native** rendus par react-native-web, pour quelqu'un debout, une main prise.

## Mise en place

Tout l'arbre va dans `SafeAreaProvider` puis `ThemeProvider`. Sans le premier, `Header`, `Sheet` et `Fault` lèvent une erreur. Le nœud de montage doit avoir une hauteur et être en flex (`display:flex; height:100vh; width:390px`), sinon `flex: 1` s'écrase.

Le thème suit `<html data-theme="dark">`, pour les composants comme pour les variables CSS. Sans attribut : clair.

`Sheet` et `MessageSheet` couvrent **toute la fenêtre**, pas leur parent : ne pas les ouvrir dans un cadre de téléphone posé au milieu d'une page.

## Styler : des tokens, pas de classes

Aucune classe CSS côté mobile. La mise en page s'écrit avec `View`, `Text`, `ScrollView`, `Pressable` (dans `window.Kadens`) et des objets de style. Déclarer avec `themed((c) => ({...}))` hors du composant, lire avec `useStyles()`. Une couleur passée en prop (`Icon`, `Figure`) vient de `useColors()`.

| Besoin         | Noms réels                                                                                    |
| -------------- | --------------------------------------------------------------------------------------------- |
| Fonds          | `c.bg` (page), `c.surface`, `c.surfaceRaised` (cartes, barres), `c.fill`, `c.surfaceInk`      |
| Encres         | `c.text`, `c.textSecondary`, `c.textSoft`, `c.onInk`                                          |
| Filets         | `c.border`, `c.borderStrong`, `layout.hairline`                                               |
| Rouge          | `c.primary` en aplat, `c.primaryOnTint` quand il **écrit**                                    |
| Statuts        | `c.statusDone`, `c.statusPlanned`, `c.statusMissed`                                           |
| Texte de l'app | `text.hero`, `text.pageTitle`, `text.sectionTitle`, `text.action`, `text.eyebrow`, `text.kpi` |
| Contenu saisi  | `text.pageName`, `text.name`, `text.body`, `text.bodyStrong`, `text.caption`, `text.numeric`  |
| Espaces        | `space[1]` (4) à `space[13]` (30) ; page `space[8]`, dans une carte `space[6]`                |

## Règles

- **Un seul `Button` primaire par écran**, en bas. `size="lg"` pour l'action de la barre basse. Les autres : `secondary` ou `ghost`.
- **Le rouge dit trois choses** : action primaire, intensité, échec. Une catégorie se code par `rank` sur `Chip` (gris), jamais par une teinte.
- **Un nom saisi (séance, exercice) n'est jamais en capitales** : `text.name`, ou `titleRole="name"` sur `Header`.
- Rayon 0, aucune ombre : ce qui se détache le fait par un filet.
- Cible tactile : au moins `layout.touchTarget` (44).
- Les événements sont natifs : `onPress`, `onChangeText`. Pas de `onClick`. `Button` prend `label`, pas d'enfants.

## Un écran type

```jsx
const {
  Button,
  Card,
  Chip,
  Header,
  SafeAreaProvider,
  ScrollView,
  Text,
  ThemeProvider,
  View,
  layout,
  space,
  text,
  themed,
  useStyles,
} = window.Kadens;

const sheets = themed((c) => ({
  screen: { flex: 1, backgroundColor: c.bg },
  page: { padding: space[8], gap: space[8] },
  stack: { gap: space[6] },
  name: { ...text.name, color: c.text },
  caption: { ...text.caption, color: c.textSecondary },
  bar: {
    padding: space[8],
    backgroundColor: c.surfaceRaised,
    borderTopWidth: layout.hairline,
    borderTopColor: c.border,
  },
}));

function Today() {
  const styles = useStyles(sheets);
  return (
    <View style={styles.screen}>
      <Header eyebrow="Lundi 7 décembre" title="Aujourd’hui" />
      <ScrollView contentContainerStyle={styles.page}>
        <Card title="Séance du jour" right={<Chip label="Prévue" tone="planned" dot />}>
          <View style={styles.stack}>
            <Text style={styles.name}>Lower w/ renfo</Text>
            <Text style={styles.caption}>6 exercices, 18 séries</Text>
          </View>
        </Card>
      </ScrollView>
      <View style={styles.bar}>
        <Button label="Démarrer" size="lg" block onPress={() => {}} />
      </View>
    </View>
  );
}

const metrics = {
  insets: { top: 0, right: 0, bottom: 0, left: 0 },
  frame: { x: 0, y: 0, width: 390, height: 844 },
};
ReactDOM.createRoot(document.getElementById('ds-root')).render(
  <SafeAreaProvider initialMetrics={metrics}>
    <ThemeProvider>
      <Today />
    </ThemeProvider>
  </SafeAreaProvider>,
);
```

# Site web

Tout va dans `<Site>`, qui tient lieu de `<body>` ; sans lui, ni fond papier ni Barlow. Pas de `ThemeProvider`. Ne pas utiliser `Button`, `Card` ou `Field` ici : écrire le HTML, il repart tel quel en Twig. `<SiteIcon name="lucide:dumbbell" />` est le `ux_icon()` du site ; les noms sont dans `guidelines/site-icons.md`.

| Besoin        | Classes                                                                                                                               |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Page          | `kd-header`, `kd-nav__link` (`is-active`), `kd-page`, `kd-pagehead`, `kd-eyebrow`, `kd-title`, `kd-lead`                              |
| Grille, carte | `kd-grid kd-grid--2` (à `--4`), `kd-card`, `kd-card__head`, `kd-card__title`, `kd-libcard`, `kd-empty`                                |
| Bouton        | `kd-btn` avec `--primary`, `--secondary`, `--ghost`, `--danger`, et `--sm`, `--block`                                                 |
| Formulaire    | `kd-form`, `kd-field`, `kd-label`, `kd-input` (`--area`), `kd-select`, `kd-help`, `kd-errors`, `kd-formactions`                       |
| Marque        | `kd-badge` avec `--done`, `--planned`, `--missed` ; `kd-flash`, `kd-flash--error`                                                     |
| Activité      | `kd-act--gym`, `--run`, `--swim`, `--bike`, `--mobility` sur l'élément, avec `kd-badge--act`, `kd-libcard--act` ou `kd-wk__hero--act` |
| Séance        | `kd-wk__hero`, `kd-wk__kpis`, `kd-settable`, `kd-calevent`                                                                            |

Pour ce qu'aucune classe ne couvre : `var(--color-text)`, `var(--color-surface-raised)`, `var(--color-border)`, `var(--font-display)`, `var(--kd-space-6)`. Jamais une valeur en dur. Les règles ci-dessus (un primaire, trois sens du rouge, casse des noms, rayon 0) valent aussi ; seule la palette d'activité s'ajoute. Les menus, modales et filtres sont des `<details>` et `<dialog>` natifs.

```jsx
const { Site, SiteIcon } = window.Kadens;

<Site>
  <main className="kd-page">
    <div className="kd-pagehead">
      <div>
        <p className="kd-eyebrow">Planification</p>
        <h1 className="kd-title">Mes plans</h1>
      </div>
      <button type="button" className="kd-btn kd-btn--primary">
        <SiteIcon name="lucide:plus" /> Nouveau plan
      </button>
    </div>
  </main>
</Site>;
```

# Où lire la suite

- `components/Site/README.md` : le balisage réel des motifs du site, à recopier.
- `components/<Name>/README.md` et `components/index.d.ts` : les composants mobiles.
- `guidelines/design-system.md` : l'identité et chaque motif du site, en détail. Ses classes `.kd-*` ne valent que pour le site.
- `guidelines/logos.md` : les logos du site, de Live, de Watch et de Plan, avec leurs tracés SVG, leurs couleurs et la taille de la lettre. À lire avant de poser un logo ; ne jamais en redessiner un.
- `components/bundle.css` : toutes les classes. `tokens.json` et `tokens.css` : les valeurs.
