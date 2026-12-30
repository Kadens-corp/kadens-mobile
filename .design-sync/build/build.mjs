/**
 * Construit `dist/design-system/`, le paquet que lit le convertisseur de
 * /design-sync : `src/components` et `src/theme` compilés pour le navigateur par
 * react-native-web, leurs types, les polices, et les tokens et le guide du dépôt
 * web voisin.
 *
 *   node .design-sync/build/build.mjs [--web=../kadens]
 *
 * esbuild vient de `.ds-sync/node_modules` (installé par la synchro).
 */

import { execFileSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const out = join(root, 'dist/design-system');
const webArg = process.argv.find((arg) => arg.startsWith('--web='));
const web = resolve(root, webArg ? webArg.slice('--web='.length) : '../kadens');
const { build, transformSync } = createRequire(join(root, '.ds-sync/package.json'))('esbuild');

const tokensCss = join(web, 'assets/styles/tokens.css');
const guide = join(web, 'docs/design-system.md');
const logos = join(web, 'docs/logos.md');
const siteCss = ['base.css', 'components.css'].map((file) => join(web, 'assets/styles', file));
for (const file of [tokensCss, guide, logos, ...siteCss]) {
  if (!existsSync(file)) {
    throw new Error(`${file} introuvable : donner le dépôt web avec --web=<chemin>`);
  }
}

rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'fonts'), { recursive: true });

// --- Icônes du site ---------------------------------------------------------
const siteIcons = {};
for (const set of ['lucide', 'kadens']) {
  const dir = join(web, 'assets/icons', set);
  for (const file of readdirSync(dir)
    .filter((f) => f.endsWith('.svg'))
    .sort()) {
    const svg = readFileSync(join(dir, file), 'utf8');
    siteIcons[`${set}:${file.slice(0, -'.svg'.length)}`] = {
      viewBox: svg.match(/viewBox="([^"]+)"/)[1],
      body: svg.slice(svg.indexOf('>', svg.indexOf('<svg')) + 1, svg.lastIndexOf('</svg>')).trim(),
    };
  }
}

const siteLogo = `data:image/png;base64,${readFileSync(join(web, 'public/pwa/favicon-48.png')).toString('base64')}`;

// --- JS --------------------------------------------------------------------
await build({
  entryPoints: [join(here, 'entry.ts')],
  outfile: join(out, 'index.js'),
  absWorkingDir: root,
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2022',
  jsx: 'automatic',
  // Chaque fichier publié est relu en entier avant l'envoi : autant l'alléger.
  minify: true,
  legalComments: 'none',
  tsconfig: join(root, 'tsconfig.json'),
  external: ['react', 'react-dom', 'react/*', 'react-dom/*'],
  alias: { 'react-native': 'react-native-web' },
  resolveExtensions: ['.web.tsx', '.web.ts', '.web.js', '.tsx', '.ts', '.mjs', '.js', '.json'],
  mainFields: ['browser', 'module', 'main'],
  loader: { '.js': 'jsx', '.ttf': 'empty', '.png': 'empty' },
  define: {
    __DEV__: 'false',
    __SITE_ICONS__: JSON.stringify(siteIcons),
    __SITE_LOGO__: JSON.stringify(siteLogo),
    global: 'globalThis',
    'process.env.NODE_ENV': '"production"',
    'process.env.EXPO_OS': '"web"',
  },
  plugins: [
    {
      name: 'stubs',
      setup(b) {
        const stub = (file) => () => ({ path: join(here, file) });
        b.onResolve({ filter: /^@\/db$/ }, stub('db-stub.ts'));
        b.onResolve({ filter: /^expo-font$/ }, stub('expo-font-stub.ts'));
        // Le canevas de Claude Design fournit React 18, où ni `use()` ni
        // `<Context value>` n'existent. Les formes d'avant marchent dans les deux.
        b.onLoad({ filter: /\/src\/theme\/theme\.tsx$/ }, ({ path }) => {
          const source = readFileSync(path, 'utf8');
          const contents = source
            .replace('import { createContext, use, ', 'import { createContext, useContext, ')
            .replaceAll('use(ThemeContext)', 'useContext(ThemeContext)')
            .replace('<ThemeContext value=', '<ThemeContext.Provider value=')
            .replace('</ThemeContext>', '</ThemeContext.Provider>');
          if (/\buse\(|<ThemeContext[ >]/.test(contents.replace(/\/\*[\s\S]*?\*\//g, ''))) {
            throw new Error('theme.tsx a changé : la version React 18 est à revoir dans build.mjs');
          }
          return { contents, loader: 'tsx' };
        });
        // Facultatif pour Gesture Handler, qui s'en passe s'il est vide : 650 Ko.
        b.onResolve({ filter: /^react-native-reanimated$/ }, stub('reanimated-stub.cjs'));
      },
    },
  ],
  logLevel: 'warning',
});

// --- Types -----------------------------------------------------------------
const types = join(out, 'types');
const tsconfig = join(out, 'tsconfig.json');
writeFileSync(
  tsconfig,
  JSON.stringify({
    extends: relative(out, join(root, 'tsconfig.json')),
    compilerOptions: {
      noEmit: false,
      declaration: true,
      emitDeclarationOnly: true,
      rootDir: root,
      outDir: types,
      paths: { '@/*': [`${root}/src/*`], '@/assets/*': [`${root}/assets/*`] },
    },
    include: [join(here, 'entry.ts'), join(root, 'expo-env.d.ts')],
  }),
);
execFileSync(join(root, 'node_modules/.bin/tsc'), ['-p', tsconfig], { stdio: 'inherit' });
rmSync(tsconfig);

// Les `.d.ts` gardent l'alias `@/` : on le rend relatif, pour qu'ils se lisent
// sans le tsconfig de l'app.
for (const entry of readdirSync(types, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile() || !entry.name.endsWith('.d.ts')) {
    continue;
  }
  const file = join(entry.parentPath, entry.name);
  const source = readFileSync(file, 'utf8');
  const fixed = source.replace(/(['"])@\/([^'"]+)\1/g, (_, quote, path) => {
    const target = relative(dirname(file), join(types, 'src', path));
    return `${quote}${target.startsWith('.') ? target : `./${target}`}${quote}`;
  });
  if (fixed !== source) {
    writeFileSync(file, fixed);
  }
}

// --- Polices, tokens, guide --------------------------------------------------
// Chaque fichier est déclaré sous deux noms : celui que demandent les composants
// (`barlow-600`, une police par graisse) et celui des piles de `tokens.css`.
const FAMILIES = {
  'barlow-condensed': 'Barlow Condensed',
  barlow: 'Barlow',
  'ibm-plex-mono': 'IBM Plex Mono',
};
const faces = [];
for (const file of readdirSync(join(root, 'assets/fonts'))
  .filter((f) => f.endsWith('.ttf'))
  .sort()) {
  const [, slug, weight] = file.match(/^(.+)-(\d{3})\.ttf$/);
  cpSync(join(root, 'assets/fonts', file), join(out, 'fonts', file));
  for (const family of [`${slug}-${weight}`, FAMILIES[slug]]) {
    faces.push(
      `@font-face {\n  font-family: '${family}';\n  src: url('./fonts/${file}') format('truetype');\n  font-weight: ${weight};\n  font-style: normal;\n  font-display: swap;\n}`,
    );
  }
}

// Un TextInput natif prend la largeur de son contenu ; un `<input>` s'en réserve
// une vingtaine de caractères et poussait l'unité de NumberStepper hors du cadre.
const webFixes = `input[class^='css-'][inputmode='decimal'] {
  field-sizing: content;
  min-width: 1ch;
}`;

// Ce qu'`app.css` pose sur `body` et `a`, ramené à l'enveloppe `Site`. `:where()`
// garde la spécificité d'origine : sans lui, un lien-bouton deviendrait rouge.
const siteRoot = `.kd-site {
  background-color: var(--color-bg);
  color: var(--color-text);
  font-family: var(--font-body);
  -webkit-font-smoothing: antialiased;
  text-rendering: optimizeLegibility;
}
:where(.kd-site) a {
  color: var(--color-primary);
}
:where(.kd-site) a:hover {
  color: var(--color-primary-hover);
}`;

// Les feuilles du site telles quelles, commentaires retirés. Une seule retouche :
// le héros d'activité redéfinit des tokens pour lui-même, et le convertisseur y
// lisait un troisième thème. `:where(*)` ne change ni la portée ni la spécificité.
const site = siteCss.map((file) =>
  transformSync(readFileSync(file, 'utf8'), {
    loader: 'css',
    legalComments: 'none',
  }).code.replace(/^\.kd-wk__hero--act \{/m, '.kd-wk__hero--act:where(*) {'),
);

writeFileSync(
  join(out, 'styles.css'),
  [...faces, readFileSync(tokensCss, 'utf8'), siteRoot, ...site, webFixes].join('\n') + '\n',
);
writeFileSync(
  join(out, 'site-icons.md'),
  `# Icônes du site\n\nLes noms que prend \`SiteIcon\` dans une maquette, et \`ux_icon()\` dans Twig. Aucune autre n'est disponible hors ligne.\n\n${Object.keys(
    siteIcons,
  )
    .map((name) => `- \`${name}\``)
    .join('\n')}\n`,
);
cpSync(guide, join(out, 'design-system.md'));
cpSync(logos, join(out, 'logos.md'));

const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
writeFileSync(
  join(out, 'package.json'),
  `${JSON.stringify(
    {
      name: 'kadens-mobile',
      version,
      private: true,
      type: 'module',
      module: './index.js',
      main: './index.js',
      types: './types/.design-sync/build/entry.d.ts',
      style: './styles.css',
    },
    null,
    2,
  )}\n`,
);
console.log(`dist/design-system : ${version}`);
