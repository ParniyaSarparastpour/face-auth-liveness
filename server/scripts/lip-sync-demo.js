import { analyzeLipSync } from '../src/lipSync.js';

// Repeatable random numbers, so the output is the same every time.
let seed = 1;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const STEPS = 120; // 6 seconds, one value every 50 ms
const REVEAL = 20; // the digits appear after 1 second

// Syllables: short bumps (200-350 ms) with small pauses, after the reveal.
function syllables() {
  const e = new Array(STEPS).fill(0);
  let t = REVEAL + 6;
  while (t < STEPS - 7) {
    const length = 4 + Math.floor(random() * 3);
    for (let i = 0; i < length; i++) e[t + i] = Math.sin((Math.PI * (i + 0.5)) / length);
    t += length + 1 + Math.floor(random() * 4);
  }
  return e;
}

const later = (xs, steps) => xs.map((_, i) => xs[i - steps] ?? 0);
const mouthFrom = (e) => e.map((v) => 0.03 + 0.3 * v + 0.01 * random());
const voiceFrom = (e) => e.map((v) => 0.001 + 0.002 * random() + 0.08 * v * (0.6 + 0.4 * random()));

const speech = syllables();
const otherSpeech = syllables();
const cases = {
  'real person': { mouth: mouthFrom(speech), audio: voiceFrom(later(speech, 2)) },
  'photo + recorded voice': { mouth: mouthFrom(speech.map(() => 0)), audio: voiceFrom(speech) },
  'moving lips, no sound': { mouth: mouthFrom(speech), audio: voiceFrom(speech.map(() => 0)) },
  'lips and an unrelated voice': { mouth: mouthFrom(speech), audio: voiceFrom(otherSpeech) },
};

for (const [name, signals] of Object.entries(cases)) {
  const r = analyzeLipSync({ ...signals, revealIndex: REVEAL });
  console.log(
    `${name.padEnd(28)} ${r.live ? 'LIVE  ' : 'ATTACK'}  correlation ${r.correlation.toFixed(2)}, ` +
      `speech ${(r.speechRatio * 100).toFixed(0)}%, mouth motion ${r.mouthMotion.toFixed(3)}` +
      (r.reason ? `  (${r.reason})` : ''),
  );
}