import { fontFor, prepareBadgeSvg, SEAM_POINTS, splitSeam } from '../badgeSvg';

describe('prepareBadgeSvg', () => {
  it('translates the CSS of a text into attributes react-native-svg understands', () => {
    const svg =
      '<svg viewBox="0 0 200 250" style="display: block; overflow: visible;">' +
      '<text x="100" y="55" style="font-family: var(--font-mono); font-weight: 600; letter-spacing: .12em; text-transform: uppercase; font-size: 10px; letter-spacing: .3em;" fill="#E3BC45">titre</text>' +
      '</svg>';

    const out = prepareBadgeSvg(svg);

    expect(out).toContain('font-family="ibm-plex-mono-600"');
    expect(out).toContain('font-size="10"');
    expect(out).toContain('letter-spacing="3"');
    expect(out).toContain('>TITRE</text>');
    expect(out).not.toContain('style=');
  });

  it('puts a text path in capitals without breaking entities', () => {
    const svg =
      '<svg><text style="font-family: var(--font-display); font-weight: 800; text-transform: uppercase; font-size: 9.5px;">' +
      '<textPath href="#arc">Assidu · Séances &amp; co</textPath></text></svg>';

    const out = prepareBadgeSvg(svg);

    expect(out).toContain('<textPath href="#arc">ASSIDU · SÉANCES &amp; CO</textPath>');
    expect(out).toContain('font-family="barlow-condensed-800"');
  });

  it('turns a nested svg into a placed and scaled group, keeping what follows', () => {
    const out = prepareBadgeSvg(
      '<svg viewBox="0 0 200 250"><svg x="88" y="129" width="24" height="24" viewBox="0 0 24 24" overflow="visible">' +
        '<circle cx="12" cy="5" r="3"/></svg><text x="100" y="184">50</text></svg>',
    );

    expect(out).toBe(
      '<svg viewBox="0 0 200 250"><g transform="translate(88 129) scale(1 1)"><circle cx="12" cy="5" r="3"/></g>' +
        '<text x="100" y="184">50</text></svg>',
    );
  });

  it('scales a nested svg whose box differs from its size', () => {
    const out = prepareBadgeSvg(
      '<svg><svg x="10" y="20" width="48" height="24" viewBox="2 4 24 12"><path d="M0 0"/></svg></svg>',
    );

    expect(out).toContain(
      '<g transform="translate(10 20) scale(2 2) translate(-2 -4)"><path d="M0 0"/></g>',
    );
  });

  it('cuts a filtered stamp pictogram out of its ink and drops the texture filter', () => {
    const svg =
      '<svg><defs>' +
      '<filter id="e"><feFlood flood-color="#000000"/><feComponentTransfer><feFuncA type="linear" slope="5" intercept="-2.2"/></feComponentTransfer><feFlood flood-color="#B3261E"/></filter>' +
      '<filter id="t"><feTurbulence baseFrequency=".7"/></filter>' +
      '</defs><g filter="url(#t)"><circle stroke="#B3261E"/>' +
      '<g filter="url(#e)"><g><path stroke="#F3EBDD" fill="#141414"/></g><path stroke="#888888"/></g>' +
      '<text>after</text></g></svg>';

    const out = prepareBadgeSvg(svg);

    expect(out).not.toContain('filter');
    expect(out).toContain('<circle stroke="#B3261E"/>');
    // Le clair prend l'encre, le sombre s'y découpe, le gris moyen garde une encre partielle.
    expect(out).toContain(
      '<g><mask id="e-ink" maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="250">' +
        '<g><path stroke="#ffffff" fill="#000000"/></g><path stroke="#777777"/></mask>' +
        '<rect x="0" y="0" width="200" height="250" fill="#B3261E" mask="url(#e-ink)"/></g>',
    );
    expect(out).toContain('<text>after</text>');
  });

  it('centres a text path from its text element', () => {
    const out = prepareBadgeSvg(
      '<svg><text fill="#000"><textPath href="#a" startOffset="50%" text-anchor="middle">x</textPath></text></svg>',
    );

    expect(out).toContain(
      '<text fill="#000" text-anchor="middle"><textPath href="#a" startOffset="50%">x</textPath>',
    );
  });

  it('leaves a text without transform as written', () => {
    const out = prepareBadgeSvg(
      '<svg><text style="font-family: var(--font-display); font-weight: 800; font-size: 40px;">25 t</text></svg>',
    );

    expect(out).toContain('>25 t</text>');
  });
});

describe('fontFor', () => {
  it('picks the closest loaded weight', () => {
    expect(fontFor('var(--font-mono)', 700)).toBe('ibm-plex-mono-600');
    expect(fontFor('var(--font-display)', 400)).toBe('barlow-condensed-500');
  });
});

describe('splitSeam', () => {
  const seam = `<polygon points="${SEAM_POINTS}" fill="none" stroke="#F3EBDD" stroke-width="2.5" stroke-dasharray="5 4"></polygon>`;

  it('sort la couture du dessin et garde sa couleur', () => {
    const split = splitSeam(`<svg><circle r="2"/>${seam}<rect/></svg>`);

    expect(split).toEqual({ svg: '<svg><circle r="2"/><rect/></svg>', color: '#F3EBDD' });
  });

  it('ne touche pas à un dessin sans couture', () => {
    expect(splitSeam('<svg><polygon points="1,1 2,2" stroke="#fff"/></svg>')).toBeNull();
  });
});
