import { Site, SiteIcon, siteIconNames } from 'kadens-mobile';

export const Activites = () => (
  <Site>
    <div style={{ display: 'flex', gap: 24, padding: 20, fontSize: 28 }}>
      <SiteIcon name="lucide:dumbbell" />
      <SiteIcon name="lucide:footprints" />
      <SiteIcon name="lucide:waves" />
      <SiteIcon name="lucide:bike" />
      <SiteIcon name="lucide:person-standing" />
      <SiteIcon name="lucide:circle-dot" />
    </div>
  </Site>
);

export const JeuComplet = () => (
  <Site>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 16, padding: 20 }}>
      {siteIconNames.map((name) => (
        <div key={name} style={{ textAlign: 'center', fontSize: 22 }}>
          <SiteIcon name={name} />
          <p className="kd-lead" style={{ fontSize: 11 }}>
            {name}
          </p>
        </div>
      ))}
    </div>
  </Site>
);
