import { isValidFaceBox } from './bbox.js';

export const THRESHOLDS = {
  minFaceRatio: 0.18,
  maxFaceRatio: 0.7,
  maxYaw: 15,
  maxPitch: 15,
  maxRoll: 15,
  minBrightness: 70,
  maxBrightness: 200,
  minSharpness: 50,
};


export function measureImage(imageData) {
  const { data, width, height } = imageData;
  const gray = new Float32Array(width * height);
  let sum = 0;
  for (let i = 0; i < gray.length; i++) {

    const g = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
    gray[i] = g;
    sum += g;
  }


  let lapSum = 0;
  let lapSqSum = 0;
  let count = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      const lap = 4 * gray[i] - gray[i - 1] - gray[i + 1] - gray[i - width] - gray[i + width];
      lapSum += lap;
      lapSqSum += lap * lap;
      count++;
    }
  }
  const lapMean = lapSum / count;

  return {
    brightness: sum / gray.length,
    sharpness: lapSqSum / count - lapMean * lapMean,
  };
}


export function checkQuality(m, t = THRESHOLDS) {
  const oneFace = m.faceCount === 1;
  const inRange = (v, min, max) => v !== null && v >= min && v <= max;
  const within = (v, limit) => v !== null && Math.abs(v) <= limit;
  const value = (v) => (oneFace ? v : null);

  const bboxOk = oneFace && isValidFaceBox(
    m.bbox,
    m.frameWidth,
    m.frameHeight
  );

  const checks = [
    { label: 'Faces', value: m.faceCount, ok: oneFace },
    {
      label: 'BoundingBox',
      value: oneFace ? bboxOk : null,
      ok: bboxOk,
    },
    { label: 'Size', value: value(m.faceRatio), ok: inRange(value(m.faceRatio), t.minFaceRatio, t.maxFaceRatio) },
    { label: 'Yaw', value: value(m.pose?.yaw), ok: within(value(m.pose?.yaw), t.maxYaw) },
    { label: 'Pitch', value: value(m.pose?.pitch), ok: within(value(m.pose?.pitch), t.maxPitch) },
    { label: 'Roll', value: value(m.pose?.roll), ok: within(value(m.pose?.roll), t.maxRoll) },
    { label: 'Brightness', value: value(m.brightness), ok: inRange(value(m.brightness), t.minBrightness, t.maxBrightness) },
    { label: 'Sharpness', value: value(m.sharpness), ok: inRange(value(m.sharpness), t.minSharpness, Infinity) },
  ];

  return { ok: checks.every((c) => c.ok), checks, message: messageFor(m, checks, t) };
}



function messageFor(m, checks, t) {
  const failed = checks.find((c) => !c.ok);
  if (!failed) return 'q.ok';
  switch (failed.label) {
    case 'Faces':
      return m.faceCount === 0 ? 'q.noFace' : 'q.manyFaces';
    case 'BoundingBox':
      return 'q.bbox';
    case 'Size':
      return failed.value < t.minFaceRatio ? 'q.closer' : 'q.back';
    case 'Yaw':
    case 'Pitch':
    case 'Roll':
      return 'q.straight';
    case 'Brightness':
      return failed.value < t.minBrightness ? 'q.dark' : 'q.bright';
    case 'Sharpness':
      return 'q.blurry';
    default:
      return 'q.adjust';
  }
}