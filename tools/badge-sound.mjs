/**
 * Le son de l'impact d'un badge (#145) : un choc sourd, puis une médaille qui
 * tinte. Synthétisé, donc libre de droits et rejouable :
 *
 *   node tools/badge-sound.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs';

const RATE = 32000;
const SECONDS = 1.1;
const samples = Math.round(RATE * SECONDS);

// Des partiels sans rapport entier : c'est ce qui sonne métal et pas flûte.
const PARTIALS = [
  [1180, 0.5, 6],
  [1187, 0.35, 6.5],
  [2790, 0.38, 8],
  [4410, 0.26, 11],
  [6350, 0.16, 15],
  [8720, 0.09, 22],
];

let seed = 145;
const noise = () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 1073741824 - 1;
};

const wave = Array.from({ length: samples }, (_, i) => {
  const t = i / RATE;
  const ring = PARTIALS.reduce(
    (sum, [f, gain, decay]) => sum + gain * Math.exp(-decay * t) * Math.sin(2 * Math.PI * f * t),
    0,
  );
  const thud =
    1.1 * Math.exp(-28 * t) * Math.sin(2 * Math.PI * (70 * t + 2.2 * (1 - Math.exp(-40 * t))));
  const click = 0.5 * Math.exp(-260 * t) * noise();
  const fadeOut = Math.min(1, (SECONDS - t) / 0.08);

  return (ring * 0.7 + thud + click) * Math.min(1, t / 0.001) * fadeOut;
});

const peak = wave.reduce((max, v) => Math.max(max, Math.abs(v)), 0);
const data = Buffer.alloc(samples * 2);
wave.forEach((v, i) => data.writeInt16LE(Math.round((v / peak) * 0.7 * 32767), i * 2));

const header = Buffer.alloc(44);
header.write('RIFF', 0);
header.writeUInt32LE(36 + data.length, 4);
header.write('WAVEfmt ', 8);
header.writeUInt32LE(16, 16);
header.writeUInt16LE(1, 20);
header.writeUInt16LE(1, 22);
header.writeUInt32LE(RATE, 24);
header.writeUInt32LE(RATE * 2, 28);
header.writeUInt16LE(2, 32);
header.writeUInt16LE(16, 34);
header.write('data', 36);
header.writeUInt32LE(data.length, 40);

mkdirSync('assets/sounds', { recursive: true });
writeFileSync('assets/sounds/badge.wav', Buffer.concat([header, data]));
