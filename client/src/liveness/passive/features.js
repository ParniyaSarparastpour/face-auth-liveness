import { lbpHistogram } from './lbp.js';
import { frequencyFeatures } from './fft.js';
import { colorFeatures } from './colorFeatures.js';


export const FEATURE_NAMES = [
  ...Array.from({ length: 10 }, (_, i) => `lbp${i}`),
  'highRatio',
  'midRatio',
  'peakiness',
  'cbMean',
  'cbStd',
  'crMean',
  'crStd',
  'satMean',
  'satStd',
  'specularRatio',
  'contrast',
  'sharpness',
];

function sharpness(gray, width, height) {
  let sum = 0;
  let sumSq = 0;
  let count = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      const lap = 4 * gray[i] - gray[i - 1] - gray[i + 1] - gray[i - width] - gray[i + width];
      sum += lap;
      sumSq += lap * lap;
      count++;
    }
  }
  const mean = sum / count;
  return Math.log10(sumSq / count - mean * mean + 1);
}


export function extractPassiveFeatures(imageData) {
  const { data, width, height } = imageData;
  const { gray, features: color } = colorFeatures(data, width * height);
  const lbp = lbpHistogram(gray, width, height);
  const freq = frequencyFeatures(gray, width, height);

  const named = { ...color, ...freq, sharpness: sharpness(gray, width, height) };
  lbp.forEach((v, i) => (named[`lbp${i}`] = v));
  return FEATURE_NAMES.map((name) => named[name]);
}