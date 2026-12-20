import { fontFor, prepareBadgeSvg } from '../badgeSvg';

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
