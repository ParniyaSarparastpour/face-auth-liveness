import { LIP_SYNC } from './config.js';

const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;

function std(xs) {
  const m = mean(xs);
  return Math.sqrt(mean(xs.map((x) => (x - m) ** 2)));
}

function median(xs) {
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}


function smooth(xs, radius = 1) {
  return xs.map((_, i) => {
    const part = xs.slice(Math.max(0, i - radius), i + radius + 1);
    return mean(part);
  });
}


function syllableRhythm(xs) {
  const slow = smooth(xs, 5);
  return smooth(xs, 1).map((x, i) => x - slow[i]);
}


function pearson(a, b) {
  const ma = mean(a);
  const mb = mean(b);
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < a.length; i++) {
    num += (a[i] - ma) * (b[i] - mb);
    da += (a[i] - ma) ** 2;
    db += (b[i] - mb) ** 2;
  }
  return da === 0 || db === 0 ? 0 : num / Math.sqrt(da * db);
}


export function crossCorrelation(mouth, audio, maxLag) {
  let best = { r: -1, lag: 0 };
  for (let lag = -maxLag; lag <= maxLag; lag++) {
    const m = lag >= 0 ? mouth.slice(0, mouth.length - lag) : mouth.slice(-lag);
    const a = lag >= 0 ? audio.slice(lag) : audio.slice(0, audio.length + lag);
    const r = pearson(m, a);
    if (r > best.r) best = { r, lag };
  }
  return best;
}


export function analyzeLipSync({ mouth, audio, revealIndex }, s = LIP_SYNC) {
  const noise = median(audio.slice(0, revealIndex));
  const mouthRead = mouth.slice(revealIndex);
  const audioRead = audio.slice(revealIndex);

  // 1. Was there speech? 
  const speechLevel = Math.max(noise * s.noiseFactor, s.minRms);
  const speechRatio = audioRead.filter((x) => x > speechLevel).length / audioRead.length;

  // 2. Did the lips move?
  const mouthMotion = std(mouthRead);

  // 3. Do lips and voice move together, syllable by syllable? 
  const loudness = syllableRhythm(audioRead.map((x) => Math.log10(x + 1e-4)));
  const maxLag = Math.round(s.maxLagMs / s.stepMs);
  const { r, lag } = crossCorrelation(syllableRhythm(mouthRead), loudness, maxLag);

  let reason = null;
  if (speechRatio < s.minSpeechRatio) reason = 'no speech detected';
  else if (mouthMotion < s.minMouthMotion) reason = 'lips are not moving';
  else if (r < s.minCorrelation) reason = 'lips and voice are not in sync';

  return {
    live: reason === null,
    reason,
    correlation: r,
    lagMs: lag * s.stepMs,
    speechRatio,
    mouthMotion,
  };
}