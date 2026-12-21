/**
 * La phrase que joue une série de badges (#145) : elle s'ouvre une fois, se
 * referme une fois, et le pas qui précède la fermeture est toujours le même.
 */

import { badgeCue } from '../badgeFeedback';

const series = (count: number) =>
  Array.from({ length: count }, (_, i) => badgeCue({ first: i === 0, remaining: count - 1 - i }));

describe('badgeCue', () => {
  it('joue la signature seule pour un seul badge', () => {
    expect(series(1)).toEqual(['open']);
  });

  it('ouvre puis referme, avec des pas qui montent entre les deux', () => {
    expect(series(2)).toEqual(['open', 'close']);
    expect(series(3)).toEqual(['open', 'step-3', 'close']);
    expect(series(4)).toEqual(['open', 'step-2', 'step-3', 'close']);
    expect(series(5)).toEqual(['open', 'step-1', 'step-2', 'step-3', 'close']);
  });

  it('fait tourner les pas au-delà de cinq, sans jamais répéter deux fois le même', () => {
    const long = series(9);

    expect(long.filter((cue) => cue === 'open')).toHaveLength(1);
    expect(long.slice(-2)).toEqual(['step-3', 'close']);
    expect(long.every((cue, i) => cue !== long[i - 1])).toBe(true);
  });
});
