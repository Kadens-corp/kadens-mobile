/**
 * Les sons du déblocage d'un badge (#145), « La cadence ». Synthétisés, donc
 * libres de droits et rejouables à l'identique :
 *
 *   node tools/badge-sound.mjs
 *
 * ## Ce qu'ils racontent
 *
 * Trois disques qu'on charge pendant que la médaille tombe, la barre qu'on
 * repose à l'impact, puis trois notes : la, ré, mi, soit **A, D, E** en notation
 * anglaise, les lettres au milieu de k-ADE-ns.
 *
 * ## Cinq fichiers, une seule phrase
 *
 * Une séance peut rapporter quatre ou cinq badges, et le même son cinq fois de
 * suite agace, quel qu'il soit. Le premier badge joue donc la signature
 * (`open`), les suivants un pas de deux notes, plus doux et plus court, qui
 * monte (`step-1` à `step-3`), et le dernier la referme (`close`). Les accords
 * se suivent dans cet ordre : I, vi, iii, IV, puis V-I, une cadence au sens
 * musical. Un badge seul joue `open`, qui se tient sans la suite. Qui joue quoi
 * se décide dans `src/session/badgeFeedback.ts`.
 *
 * ## Ils sont calés sur la scène
 *
 * Entre l'impact (1,2 s) et le ruban (1,7 s) de `BadgeUnlock`, il y a un temps à
 * 120 à la noire. Tout tombe sur cette grille, et chaque fichier part à
 * `T.sound`, soit `HIT` avant l'impact. Bouger l'un sans l'autre désynchronise
 * la scène.
 *
 * ## Ils restent discrets
 *
 * On les entend à chaque badge, souvent au casque et par-dessus de la musique :
 * peu de métal, rien au-dessus de 7 kHz, et des pas nettement sous l'ouverture
 * (`peak`). Le choc grave est saturé pour garder des harmoniques sur un
 * haut-parleur de téléphone, qui ne rend presque rien sous 400 Hz.
 */
import { mkdirSync, writeFileSync } from 'node:fs';

const RATE = 44100;
const TAU = 2 * Math.PI;

/** L'impact dans le fichier, et la durée d'un temps (120 à la noire). */
const HIT = 0.8;
const BEAT = 0.5;
const RIBBON = HIT + BEAT;
const LETTERS = RIBBON + BEAT / 2;

const NOTE = {
  Fs2: 92.5,
  G2: 98,
  A2: 110,
  B2: 123.47,
  Cs3: 138.59,
  D3: 146.83,
  E3: 164.81,
  Fs3: 185,
  G3: 196,
  A3: 220,
  B3: 246.94,
  D4: 293.66,
  Fs4: 369.99,
  A4: 440,
  D5: 587.33,
  E5: 659.26,
  Fs5: 739.99,
  A5: 880,
  B5: 987.77,
  D6: 1174.66,
};

const DOMINANT = { at: HIT, notes: ['A2', 'E3', 'A3'], level: 0.5, decay: 4.5 };
const TONIC = { at: RIBBON, notes: ['D3', 'A3', 'D4', 'Fs4'], level: 1, decay: 2 };

/** Un pas : la barre à peine posée, deux notes qui montent, un accord. */
const step = (low, high, notes, peak) => ({
  plates: [],
  weight: 0.42,
  melody: [
    [HIT, low],
    [HIT + BEAT / 2, high],
  ],
  chords: [{ at: HIT, notes, level: 0.7, decay: 2 }],
  seconds: 2.1,
  peak,
});

const SCORE = {
  open: {
    plates: [0, 1, 2],
    weight: 1,
    melody: [
      [HIT, 'A4'],
      [RIBBON, 'D5'],
      [LETTERS, 'E5'],
    ],
    chords: [DOMINANT, TONIC],
    seconds: 2.9,
    peak: 0.391,
  },
  'step-1': step('D5', 'Fs5', ['B2', 'Fs3', 'B3', 'D4'], 0.198),
  'step-2': step('E5', 'A5', ['Fs2', 'Cs3', 'A3'], 0.196),
  'step-3': step('Fs5', 'B5', ['G2', 'D3', 'G3', 'B3'], 0.175),
  close: {
    plates: [2],
    weight: 0.6,
    melody: [
      [HIT, 'E5'],
      [RIBBON, 'A5'],
      [LETTERS, 'D6'],
    ],
    chords: [DOMINANT, TONIC],
    seconds: 2.9,
    peak: 0.29,
  },
};

/** Un filtre à variable d'état. */
function filter(kind, frequency, q = 0.7) {
  const g = Math.tan((Math.PI * frequency) / RATE);
  const k = 1 / q;
  let low = 0;
  let band = 0;

  return (input) => {
    const high = (input - (k + g) * band - low) / (1 + g * (g + k));
    const nextBand = band + g * high;
    const nextLow = low + g * nextBand;
    band = nextBand + g * high;
    low = nextLow + g * nextBand;

    return kind === 'low' ? nextLow : high;
  };
}

const loudest = (channels) =>
  channels.reduce((max, channel) => channel.reduce((m, v) => Math.max(m, Math.abs(v)), max), 0);

/** Joue une partition et rend ses deux voies, à `peak` près. */
function perform({ plates, weight, melody, chords, seconds, peak }) {
  const samples = Math.round(RATE * seconds);
  const stereo = () => [new Float64Array(samples), new Float64Array(samples)];
  const dry = stereo();
  const wet = stereo();

  // Remis à zéro à chaque son : un fichier ne dépend pas de ceux d'avant.
  let seed = 145;
  const random = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const noise = () => random() * 2 - 1;

  /** Pose un son à `at` ; `wave(t)` compte depuis son départ, `send` est sa part de salle. */
  function put(at, duration, wave, { gain, pan = 0, send }) {
    const start = Math.round(at * RATE);
    const end = Math.min(samples, start + Math.round(duration * RATE));
    const angle = ((pan + 1) * Math.PI) / 4;
    const sides = [Math.cos(angle) * Math.SQRT2, Math.sin(angle) * Math.SQRT2];

    for (let i = start; i < end; i++) {
      const t = (i - start) / RATE;
      const value = wave(t) * gain * Math.min(1, (duration - t) / 0.01);

      sides.forEach((side, c) => {
        dry[c][i] += value * side;
        wet[c][i] += value * side * send;
      });
    }
  }

  /** La fonte : des modes de plaque sans rapport entier, vite étouffés, et un clic. */
  function iron(at, { pitch, gain, damp, click, pan = 0 }) {
    const modes = [1, 1.47, 2.09, 2.56, 3.39, 4.16, 5.43, 6.81, 8.7].map((ratio, i) => ({
      frequency: pitch * ratio,
      level: 1 / (1 + i * 0.28),
      speed: damp * (0.7 + i * 0.28),
      phase: random() * 0.6,
    }));
    const highpass = filter('high', 2500);
    const wave = (t) => {
      const ring = modes.reduce(
        (sum, { frequency, level, speed, phase }) =>
          sum + level * Math.exp(-speed * t) * Math.sin(TAU * frequency * t + phase),
        0,
      );
      const tick = click * Math.exp(-240 * t) * highpass(noise());

      return (ring * 0.32 + tick) * Math.min(1, t / 0.0006);
    };
    put(at, 1.2, wave, { gain, pan, send: 0.25 });
  }

  /** Le poids qui touche le sol : un grave qui plonge, saturé. */
  function thump(at, { gain, from, to, decay }) {
    let phase = 0;
    const wave = (t) => {
      phase += (TAU * (to + (from - to) * Math.exp(-32 * t))) / RATE;

      return Math.tanh(2.4 * Math.sin(phase) * Math.exp(-decay * t)) * Math.min(1, t / 0.0015);
    };
    put(at, 0.7, wave, { gain, send: 0.12 });

    const lowpass = filter('low', 900);
    put(at, 0.2, (t) => lowpass(noise()) * Math.exp(-42 * t), { gain: gain * 1.1, send: 0.12 });
  }

  /** Une lame d'acier : l'octave tient, les partiels inharmoniques ne font que l'attaque. */
  function bar(at, frequency, { gain, decay, bright }) {
    const partials = [
      [1, 1, 1],
      [2, 0.32, 1.5],
      [3.98, 0.3 * bright, 2.8],
      [2.756, 0.24 * bright, 9],
      [5.404, 0.2 * bright, 13],
      [9.1, 0.1 * bright, 22],
    ].filter(([ratio]) => frequency * ratio < 15000);

    // Deux voix à peine désaccordées, une par oreille : c'est ce qui la fait vivre.
    for (const side of [-1, 1]) {
      const detuned = frequency * (1 + side * 0.0009);
      const wave = (t) =>
        Math.min(1, t / 0.0012) *
        partials.reduce(
          (sum, [ratio, level, speed]) =>
            sum + level * Math.exp(-decay * speed * t) * Math.sin(TAU * detuned * ratio * t),
          0,
        );
      put(at, 2.4, wave, { gain: gain * 0.5, pan: side * 0.35, send: 0.35 });
    }
  }

  /** L'accord dessous : des cuivres doux, dont le filtre se referme. */
  function chord({ at, notes, level, decay }) {
    notes.forEach((note, n) => {
      for (const voice of [-1, 0, 1]) {
        const frequency = NOTE[note] * (1 + voice * 0.0022);
        const phase = random() * TAU;
        const wave = (t) => {
          const cutoff = 500 + 1300 * Math.exp(-3.2 * t);
          let sum = 0;
          for (let k = 1; k <= 10; k++) {
            sum +=
              Math.sin(TAU * frequency * k * t + phase * k) /
              k /
              (1 + ((frequency * k) / cutoff) ** 2);
          }

          return sum * Math.min(1, t / 0.02) * Math.exp(-decay * t);
        };
        put(at, 2.2, wave, {
          gain: (0.26 * level) / notes.length,
          pan: voice * 0.6 + (n % 2 ? 0.15 : -0.15),
          send: 0.4,
        });
      }
    });
  }

  // La chute : une croche entre chaque disque, de plus en plus haut et fort.
  for (const plate of plates) {
    const at = HIT - ((3 - plate) * BEAT) / 2;
    iron(at, {
      pitch: 400 * [1, 1.122, 1.26][plate],
      gain: 0.2 + 0.06 * plate,
      damp: 34,
      click: 0.2,
      pan: [-0.3, 0.3, 0][plate],
    });
    thump(at, { gain: 0.12, from: 220, to: 110, decay: 34 });
  }

  // L'impact, puis les notes, la dernière un peu plus présente.
  thump(HIT, { gain: 0.62 * weight, from: 190, to: 52, decay: 14 });
  iron(HIT, { pitch: 372, gain: 0.5 * weight, damp: 15, click: 0.3 });
  melody.forEach(([at, note], i) => {
    const level = i === melody.length - 1 ? 1 : 0.85;
    bar(at, NOTE[note], { gain: 0.42 * level, decay: 2.8, bright: 0.45 });
    bar(at, NOTE[note] * 2, { gain: 0.13 * level, decay: 3.6, bright: 0.2 });
  });
  chords.forEach(chord);

  const reverb = room(wet);
  const mix = dry.map((channel, c) => channel.map((v, i) => v + 0.25 * reverb[c][i]));
  const drive = 1.2 / loudest(mix);
  const master = mix.map((channel) => {
    const highpass = filter('high', 38);
    const lowpass = filter('low', 7000, 0.6);

    // Une saturation douce arrondit la crête de l'impact, puis un fondu : il ne
    // reste presque rien quand « Continuer » apparaît, l'écran peut se fermer.
    return channel.map((v, i) => {
      const late = Math.max(0, (i / RATE - (seconds - 0.9)) / 0.9);

      return lowpass(Math.tanh(highpass(v) * drive)) * Math.cos((late * Math.PI) / 2) ** 2;
    });
  });
  const halved = master.map(halve);
  const scale = peak / loudest(halved);

  return halved.map((channel) => channel.map((v) => v * scale));
}

/** La salle : huit retards rebouclés les uns dans les autres, amortis dans l'aigu. */
function room(input) {
  const lengths = [1423, 1637, 1867, 2099, 2371, 2609, 2887, 3121];
  const lines = lengths.map((length) => new Float64Array(length));
  const gains = lengths.map((length) => 10 ** ((-3 * length) / RATE / 1.15));
  const damped = new Float64Array(lengths.length);
  const out = input.map((channel) => new Float64Array(channel.length));

  for (let i = 0; i < input[0].length; i++) {
    const read = lines.map((line, j) => line[i % lengths[j]]);
    const shared = read.reduce((sum, value) => sum + value, 0) / 4;

    lines.forEach((line, j) => {
      damped[j] += 0.55 * ((read[j] - shared) * gains[j] - damped[j]);
      line[i % lengths[j]] = damped[j] + input[j % 2][i];
    });
    out[0][i] = read[0] - read[2] + read[4] - read[6];
    out[1][i] = read[1] - read[3] + read[5] - read[7];
  }

  return out;
}

/**
 * Un échantillon sur deux : il ne reste rien à garder au-dessus de 10 kHz, et
 * cinq fichiers non compressés pèsent dans l'APK. Le filtre coupe avant, sinon
 * ce qui dépasse se replierait en fausses notes.
 */
function halve(channel) {
  const reach = 48;
  const cut = 0.23;
  const taps = Array.from({ length: 2 * reach + 1 }, (_, i) => {
    const x = i - reach;
    const sinc = x === 0 ? 2 * cut : Math.sin(TAU * cut * x) / (Math.PI * x);

    return sinc * (0.5 + 0.5 * Math.cos((Math.PI * x) / (reach + 1)));
  });

  return Float64Array.from({ length: Math.floor(channel.length / 2) }, (_, i) =>
    taps.reduce((sum, tap, j) => sum + tap * (channel[2 * i + j - reach] ?? 0), 0),
  );
}

function wav([left, right], rate) {
  const data = Buffer.alloc(left.length * 4);
  left.forEach((v, i) => {
    data.writeInt16LE(Math.round(v * 32767), i * 4);
    data.writeInt16LE(Math.round(right[i] * 32767), i * 4 + 2);
  });

  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(2, 22);
  header.writeUInt32LE(rate, 24);
  header.writeUInt32LE(rate * 4, 28);
  header.writeUInt16LE(4, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);

  return Buffer.concat([header, data]);
}

mkdirSync('assets/sounds', { recursive: true });
for (const [name, part] of Object.entries(SCORE)) {
  writeFileSync(`assets/sounds/badge-${name}.wav`, wav(perform(part), RATE / 2));
}
