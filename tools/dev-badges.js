/**
 * Tous les badges du catalogue, comme si on venait de les gagner (#145), pour
 * l'écran `dev-badges` de l'app.
 *
 * Metro les lit **dans le dépôt voisin** à chaque appel et les sert en
 * développement seulement. Les secrets (`var/badges`, hors dépôt) ne passent
 * donc ni par ce dépôt, ni par le bundle, ni par l'APK. Un badge ajouté au
 * catalogue apparaît au rechargement de l'écran.
 *
 * Le dépôt serveur se cherche dans `../kadens` ; `KADENS_DIR` le change.
 */

const fs = require('node:fs');
const path = require('node:path');

const ROUTE = '/_kadens/badges';
const METALS = ['Bronze', 'Argent', 'Or', 'Légende'];

/** Une valeur de titre plausible par unité, écrite comme `BadgeLabels::titleValue`. */
const TITLE_VALUES = {
  kg: '140 kg',
  s: '1:12:05',
  km: '21,1 km',
  reps: '32 reps',
  exos: '14 exos',
  séances: '22 séances',
  'm D+': '1 250 m D+',
};

function amount(badge, raw) {
  const value = raw / (badge.unitScale ?? 1);
  const number = value.toLocaleString('fr-FR', {
    maximumFractionDigits: value < 10 ? 2 : value < 100 ? 1 : 0,
  });

  return badge.unit ? `${number} ${badge.unit}` : number;
}

function tierLabel(badge, level) {
  return `${METALS[level - 1] ?? `Niveau ${level}`} · ${amount(badge, badge.tiers[level - 1])}`;
}

function levelsOf(badge) {
  if (badge.family === 'tier') {
    return badge.tiers.map((_, i) => i + 1);
  }

  // Un et deux chiffres : le nombre d'années est écrit dans le dessin.
  return badge.rule === 'anniversary' ? [1, 10] : [1];
}

function labelOf(badge, level) {
  if (badge.family === 'tier') {
    return tierLabel(badge, level);
  }
  if (badge.rule === 'anniversary') {
    return `${level} ${level > 1 ? 'ans' : 'an'}`;
  }

  return badge.family === 'title' ? (TITLE_VALUES[badge.unit] ?? null) : null;
}

/** Une valeur un peu plus basse, pour voir l'ancien record se rayer. */
const BEATEN_VALUES = {
  kg: '135 kg',
  s: '1:04:52',
  km: '19 km',
  reps: '29 reps',
  exos: '13 exos',
  séances: '20 séances',
  'm D+': '1 125 m D+',
};

function readCatalogue(dir, secret, now, seal) {
  const file = path.join(dir, 'catalogue.json');
  if (!fs.existsSync(file)) {
    return [];
  }

  const date = [now.getDate(), now.getMonth() + 1]
    .map((n) => String(n).padStart(2, '0'))
    .concat(String(now.getFullYear()))
    .join(' · ');

  return JSON.parse(fs.readFileSync(file, 'utf8')).badges.flatMap((badge) =>
    levelsOf(badge).map((level) => {
      const tiered = badge.family === 'tier';
      const artOf = (n) => path.join(dir, 'art', `${badge.key}${tiered ? `-${n}` : ''}.svg`);
      const art = artOf(level);
      const previous = tiered && level > 1 ? artOf(level - 1) : null;
      let before = null;
      if (previous !== null) {
        before = fs.existsSync(previous)
          ? { kind: 'upgrade', svg: fs.readFileSync(previous, 'utf8').trim() }
          : null;
      } else if (secret && seal !== null) {
        before = { kind: 'seal', svg: seal };
      }

      return {
        key: badge.key,
        family: badge.family,
        name: badge.name,
        description: badge.description,
        level,
        levelLabel: labelOf(badge, level),
        ...(badge.family === 'title' ? { league: 'Ligue de test' } : {}),
        secret,
        awardedAt: now.toISOString(),
        svg: fs.existsSync(art)
          ? fs
              .readFileSync(art, 'utf8')
              .trim()
              .replaceAll('{{date}}', date)
              .replaceAll('{{level}}', String(level))
          : null,
        before,
        beaten: badge.family === 'title' ? (BEATEN_VALUES[badge.unit] ?? null) : null,
        next:
          tiered && level < badge.tiers.length
            ? { level: level + 1, label: tierLabel(badge, level + 1), progress: 0.4 }
            : null,
      };
    }),
  );
}

/** Tout le catalogue en déblocages, publics puis secrets. */
function badgeUnlocks(root, now = new Date()) {
  const sealFile = path.join(root, 'data/badges/art/_seal.svg');
  const seal = fs.existsSync(sealFile) ? fs.readFileSync(sealFile, 'utf8').trim() : null;

  return [
    ...readCatalogue(path.join(root, 'data/badges'), false, now, seal),
    ...readCatalogue(path.join(root, 'var/badges'), true, now, seal),
  ];
}

/** Pose la route de test devant Metro. */
function withDevBadges(middleware) {
  const root = path.resolve(__dirname, '..', process.env.KADENS_DIR ?? '../kadens');

  return (req, res, next) => {
    if (req.url?.split('?')[0] !== ROUTE) {
      return middleware(req, res, next);
    }

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    try {
      res.end(JSON.stringify(badgeUnlocks(root)));
    } catch (error) {
      res.statusCode = 500;
      res.end(JSON.stringify({ error: String(error) }));
    }
  };
}

module.exports = { badgeUnlocks, withDevBadges };
