import { Site, SiteIcon, siteLogo } from 'kadens-mobile';

const STEPS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

const EVENTS = [
  { status: 'done', label: 'Faite', icon: 'lucide:check', act: 'gym', title: 'Upper A' },
  { status: 'planned', label: 'Prévue', icon: 'lucide:circle-dot', act: 'run', title: 'Seuil' },
  { status: 'missed', label: 'Manquée', icon: 'lucide:x', act: 'bike', title: 'Sortie longue' },
];

export const Navigation = () => (
  <Site>
    <header className="kd-header">
      <div className="kd-header__inner">
        <a href="#accueil" className="kd-brand">
          <img src={siteLogo} alt="" width="32" height="32" />
          <span className="kd-brand__name">Kadens</span>
        </a>
        <nav className="kd-nav" aria-label="Navigation principale">
          <a href="#accueil" className="kd-nav__link">
            <SiteIcon name="lucide:calendar-check" />
            <span>Accueil</span>
          </a>
          <a href="#seances" className="kd-nav__link is-active" aria-current="page">
            <SiteIcon name="lucide:clipboard-list" />
            <span>Séances</span>
          </a>
          <a href="#plans" className="kd-nav__link">
            <SiteIcon name="lucide:layers" />
            <span>Plans</span>
          </a>
          <a href="#calendrier" className="kd-nav__link">
            <SiteIcon name="lucide:calendar-days" />
            <span>Calendrier</span>
          </a>
          <a href="#progres" className="kd-nav__link">
            <SiteIcon name="lucide:chart-column" />
            <span>Progrès</span>
          </a>
        </nav>
        <div className="kd-header__end">
          <details className="kd-usermenu">
            <summary className="kd-usermenu__trigger" aria-label="Menu du compte">
              <span className="kd-usermenu__avatar" aria-hidden="true">
                A
              </span>
              <SiteIcon name="lucide:chevron-down" />
            </summary>
          </details>
        </div>
      </div>
    </header>
  </Site>
);

export const BibliothequeDeSeances = () => (
  <Site>
    <main className="kd-page">
      <div className="kd-pagehead">
        <div>
          <p className="kd-eyebrow">Planification</p>
          <h1 className="kd-title">Mes séances</h1>
          <p className="kd-lead">
            Tes séances : blocs, exercices et paramètres. La brique assemblée dans les plans et le
            calendrier.
          </p>
        </div>
        <button type="button" className="kd-btn kd-btn--primary">
          <SiteIcon name="lucide:plus" /> Nouvelle séance
        </button>
      </div>

      <details className="kd-filterbar" open>
        <summary className="kd-filterbar__toggle">
          <SiteIcon name="lucide:sliders-horizontal" />
          <span>Filtres et tri</span>
          <SiteIcon name="lucide:chevron-down" />
        </summary>
        <div className="kd-filterbar__row">
          <div className="kd-search">
            <SiteIcon name="lucide:search" />
            <input type="search" className="kd-input" placeholder="Rechercher une séance…" />
          </div>
          <span className="kd-count">2 séances</span>
        </div>
        <div className="kd-libfilters">
          <button type="button" className="kd-libfilter kd-libfilter--on">
            Toutes activités · 2
          </button>
          <button type="button" className="kd-libfilter">
            Salle de sport · 1
          </button>
          <button type="button" className="kd-libfilter">
            Course à pied · 1
          </button>
        </div>
      </details>

      <div className="kd-grid kd-grid--3">
        <article className="kd-libcard kd-libcard--act kd-act--gym">
          <div className="kd-libcard__head">
            <span className="kd-libcard__icon">
              <SiteIcon name="lucide:dumbbell" />
            </span>
            <div className="kd-libcard__body">
              <a className="kd-libcard__name" href="#upper">
                Upper A
              </a>
              <div className="kd-libcard__meta">
                <SiteIcon name="lucide:layers" /> 3 blocs<span className="kd-dot">·</span>
                <SiteIcon name="lucide:clock" /> 65 min
              </div>
            </div>
          </div>
          <div className="kd-libcard__foot">
            <a href="#upper" className="kd-btn kd-btn--ghost kd-btn--sm">
              <SiteIcon name="lucide:arrow-right" /> Voir
            </a>
            <a href="#upper-edit" className="kd-btn kd-btn--ghost kd-btn--sm kd-libcard__foot-sep">
              <SiteIcon name="lucide:square-pen" /> Éditer
            </a>
          </div>
        </article>
        <article className="kd-libcard kd-libcard--act kd-act--run">
          <div className="kd-libcard__head">
            <span className="kd-libcard__icon">
              <SiteIcon name="lucide:footprints" />
            </span>
            <div className="kd-libcard__body">
              <a className="kd-libcard__name" href="#seuil">
                Seuil 3 × 10 min
              </a>
              <div className="kd-libcard__meta">
                <SiteIcon name="lucide:layers" /> 3 blocs<span className="kd-dot">·</span>
                <SiteIcon name="lucide:clock" /> 55 min
              </div>
            </div>
          </div>
          <div className="kd-libcard__foot">
            <a href="#seuil" className="kd-btn kd-btn--ghost kd-btn--sm">
              <SiteIcon name="lucide:arrow-right" /> Voir
            </a>
            <a href="#seuil-edit" className="kd-btn kd-btn--ghost kd-btn--sm kd-libcard__foot-sep">
              <SiteIcon name="lucide:square-pen" /> Éditer
            </a>
          </div>
        </article>
      </div>
    </main>
  </Site>
);

export const Boutons = () => (
  <Site>
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, padding: 24 }}>
      <button type="button" className="kd-btn kd-btn--primary">
        <SiteIcon name="lucide:check" /> Enregistrer
      </button>
      <button type="button" className="kd-btn kd-btn--secondary">
        Dupliquer
      </button>
      <button type="button" className="kd-btn kd-btn--ghost">
        Annuler
      </button>
      <button type="button" className="kd-btn kd-btn--danger">
        <SiteIcon name="lucide:trash-2" /> Supprimer
      </button>
      <button type="button" className="kd-btn kd-btn--secondary kd-btn--sm">
        Petit
      </button>
    </div>
  </Site>
);

export const Badges = () => (
  <Site>
    <div style={{ display: 'grid', gap: 16, padding: 24 }}>
      <div className="kd-cellbadges">
        <span className="kd-badge kd-badge--act kd-act--gym">
          <SiteIcon name="lucide:dumbbell" /> Salle de sport
        </span>
        <span className="kd-badge kd-badge--act kd-act--run">
          <SiteIcon name="lucide:footprints" /> Course à pied
        </span>
        <span className="kd-badge kd-badge--act kd-act--swim">
          <SiteIcon name="lucide:waves" /> Natation
        </span>
        <span className="kd-badge kd-badge--act kd-act--bike">
          <SiteIcon name="lucide:bike" /> Cyclisme
        </span>
        <span className="kd-badge kd-badge--act kd-act--mobility">
          <SiteIcon name="lucide:person-standing" /> Mobilité
        </span>
      </div>
      <div className="kd-cellbadges">
        <span className="kd-badge kd-badge--done">
          <span className="kd-badge__dot" />
          Faite
        </span>
        <span className="kd-badge kd-badge--planned">
          <span className="kd-badge__dot" />
          Prévue
        </span>
        <span className="kd-badge kd-badge--missed">
          <span className="kd-badge__dot" />
          Manquée
        </span>
      </div>
    </div>
  </Site>
);

export const Cartes = () => (
  <Site>
    <div className="kd-grid kd-grid--2" style={{ padding: 24 }}>
      <section className="kd-card">
        <div className="kd-card__head">
          <h2 className="kd-card__title">Cette semaine</h2>
          <span className="kd-badge">3 séances</span>
        </div>
        <p className="kd-lead" style={{ margin: 0 }}>
          Deux séances de salle et un seuil. Prochaine : jeudi, <a href="#upper">Upper A</a>.
        </p>
      </section>
      <div className="kd-card kd-empty">
        <SiteIcon name="lucide:clipboard-list" />
        <div>Aucune séance pour l’instant.</div>
        <button
          type="button"
          className="kd-btn kd-btn--secondary kd-btn--sm"
          style={{ marginTop: 'var(--kd-space-6)' }}
        >
          Créer la première
        </button>
      </div>
    </div>
  </Site>
);

export const Formulaire = () => (
  <Site>
    <form className="kd-form" style={{ padding: 24, maxWidth: 520 }}>
      <div className="kd-field">
        <label className="kd-label" htmlFor="ex-name">
          Nom
        </label>
        <input id="ex-name" type="text" className="kd-input" defaultValue="Développé couché" />
      </div>
      <div className="kd-field">
        <label className="kd-label" htmlFor="ex-activity">
          Activité
        </label>
        <select id="ex-activity" className="kd-input kd-select" defaultValue="gym">
          <option value="gym">Salle de sport</option>
          <option value="running">Course à pied</option>
        </select>
      </div>
      <div className="kd-field">
        <label className="kd-label" htmlFor="ex-desc">
          Description
        </label>
        <textarea id="ex-desc" rows={3} className="kd-input kd-input--area" />
        <div className="kd-help">Les points de technique à garder en tête.</div>
      </div>
      <div className="kd-field">
        <label className="kd-label" htmlFor="ex-url">
          Vidéo
        </label>
        <input id="ex-url" type="url" className="kd-input" defaultValue="youtube" />
        <ul className="kd-errors">
          <li>Cette adresse n’est pas valide.</li>
        </ul>
      </div>
      <div className="kd-formactions">
        <button type="button" className="kd-btn kd-btn--primary">
          <SiteIcon name="lucide:check" /> Enregistrer
        </button>
        <a href="#annuler" className="kd-btn kd-btn--ghost">
          Annuler
        </a>
      </div>
    </form>
  </Site>
);

export const Messages = () => (
  <Site>
    <div style={{ padding: 24, maxWidth: 460 }}>
      <p className="kd-flash" role="status">
        <SiteIcon name="lucide:circle-check" /> Séance déplacée.
        <button type="button" className="kd-flash__close" aria-label="Fermer">
          <SiteIcon name="lucide:x" />
        </button>
      </p>
      <p className="kd-flash kd-flash--error" role="alert">
        <SiteIcon name="lucide:x" /> Ce plan est déjà posé au calendrier.
        <button type="button" className="kd-flash__close" aria-label="Fermer">
          <SiteIcon name="lucide:x" />
        </button>
      </p>
    </div>
  </Site>
);

export const PageDeSeance = () => (
  <Site>
    <main className="kd-page">
      <article className="kd-wk">
        <header className="kd-wk__hero kd-wk__hero--act kd-act--gym">
          <div className="kd-wk__heroinner">
            <div className="kd-wk__herobody">
              <div className="kd-wk__herotitle">
                <p className="kd-wk__eyebrow">Séance</p>
                <h1 className="kd-wk__title">Upper A</h1>
                <p className="kd-wk__desc">Poussée lourde, tirage en volume.</p>
              </div>
              <dl className="kd-wk__herostats">
                <div className="kd-wk__herostat">
                  <dt>Durée</dt>
                  <dd>
                    65<span className="kd-wk__unit"> min</span>
                  </dd>
                </div>
                <div className="kd-wk__herostat">
                  <dt>Blocs</dt>
                  <dd>3</dd>
                </div>
                <div className="kd-wk__herostat">
                  <dt>Exercices</dt>
                  <dd>6</dd>
                </div>
              </dl>
            </div>
            <ul className="kd-wk__heroacts">
              <li>
                <span className="kd-badge kd-badge--act kd-act--gym">
                  <SiteIcon name="lucide:dumbbell" /> Salle de sport
                </span>
              </li>
            </ul>
          </div>
        </header>
        <dl className="kd-wk__kpis">
          <div className="kd-wk__kpi">
            <dt>Volume total</dt>
            <dd>
              8 240<span className="kd-wk__unit"> kg</span>
            </dd>
            <p className="kd-wk__kpimeta">18 séries de travail</p>
          </div>
          <div className="kd-wk__kpi">
            <dt>Enchaînements</dt>
            <dd>2</dd>
            <p className="kd-wk__kpimeta">2 supersets</p>
          </div>
          <div className="kd-wk__kpi kd-wk__kpi--accent">
            <dt>Intensité moyenne</dt>
            <dd>RPE 7,5</dd>
            <p className="kd-wk__gauge" role="img" aria-label="RPE moyen 7,5 sur 10">
              {STEPS.map((step) => (
                <span
                  key={step}
                  className={`kd-wk__gaugetick kd-step${step <= 8 ? ' is-on' : ''}`}
                  data-step={step}
                />
              ))}
            </p>
          </div>
          <div className="kd-wk__kpi">
            <dt>Charge la plus lourde</dt>
            <dd>
              100<span className="kd-wk__unit"> kg</span>
            </dd>
            <p className="kd-wk__kpimeta">Développé couché</p>
          </div>
        </dl>
      </article>
    </main>
  </Site>
);

export const TableauDeSeries = () => (
  <Site>
    <div style={{ padding: 24 }}>
      <div className="kd-settable__wrap">
        <table className="kd-settable">
          <thead>
            <tr>
              <th scope="col" className="kd-settable__c-type">
                Type
              </th>
              <th scope="col" className="kd-settable__c-num">
                Série
              </th>
              <th scope="col">Reps</th>
              <th scope="col" className="kd-settable__c-num">
                Charge
              </th>
            </tr>
          </thead>
          <tbody>
            <tr className="kd-setrow kd-setrow--warmup">
              <td className="kd-settable__c-type">
                <span className="kd-setbadge__slot">
                  <span className="kd-setbadge kd-setbadge--warmup" title="Échauffement">
                    W
                  </span>
                </span>
              </td>
              <td className="kd-settable__c-num kd-setrow__rank">01</td>
              <td className="kd-setrow__detail">10</td>
              <td className="kd-settable__c-num">60 kg</td>
            </tr>
            <tr className="kd-setrow kd-setrow--normal">
              <td className="kd-settable__c-type">
                <span className="kd-setbadge__slot" />
              </td>
              <td className="kd-settable__c-num kd-setrow__rank">02</td>
              <td className="kd-setrow__detail">6</td>
              <td className="kd-settable__c-num">100 kg</td>
            </tr>
            <tr className="kd-setrow kd-setrow--to_failure">
              <td className="kd-settable__c-type">
                <span className="kd-setbadge__slot">
                  <span className="kd-setbadge kd-setbadge--to_failure" title="À l’échec">
                    F
                  </span>
                </span>
              </td>
              <td className="kd-settable__c-num kd-setrow__rank">03</td>
              <td className="kd-setrow__detail">8</td>
              <td className="kd-settable__c-num">90 kg</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </Site>
);

export const SeancesAuCalendrier = () => (
  <Site>
    <div className="kd-grid kd-grid--3" style={{ padding: 24 }}>
      {EVENTS.map(({ status, label, icon, act, title }) => (
        <div
          key={title}
          className={`kd-calevent kd-calevent--${status} kd-calevent--act kd-act--${act}`}
        >
          <a href="#seance" className="kd-calevent__open">
            <span className="kd-calevent__title">
              {status === 'done' ? (
                <span className="kd-calevent__check">
                  <SiteIcon name="lucide:check" />
                </span>
              ) : null}
              {title}
            </span>
          </a>
          <div className="kd-calevent__status">
            <button type="button" className="kd-calevent__toggle">
              <SiteIcon name={icon} />
              <span className="kd-calevent__statuslbl">{label}</span>
            </button>
          </div>
          <a href="#voir" className="kd-calevent__eye" aria-label={`Voir « ${title} » en entier`}>
            <SiteIcon name="lucide:eye" />
          </a>
        </div>
      ))}
    </div>
  </Site>
);
