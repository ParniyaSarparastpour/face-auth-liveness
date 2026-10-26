function meanAndStd(values) {
  let sum = 0;
  let sumSq = 0;
  for (const v of values) {
    sum += v;
    sumSq += v * v;
  }
  const mean = sum / values.length;
  return { mean, std: Math.sqrt(Math.max(0, sumSq / values.length - mean * mean)) };
}


export function colorFeatures(rgba, pixelCount) {
  const gray = new Float32Array(pixelCount);
  const cb = new Float32Array(pixelCount);
  const cr = new Float32Array(pixelCount);
  const saturation = new Float32Array(pixelCount);
  let specular = 0;

  for (let i = 0; i < pixelCount; i++) {
    const r = rgba[i * 4];
    const g = rgba[i * 4 + 1];
    const b = rgba[i * 4 + 2];

    gray[i] = 0.299 * r + 0.587 * g + 0.114 * b;
    cb[i] = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
    cr[i] = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
    // HSV saturation and value.
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    saturation[i] = max === 0 ? 0 : (max - min) / max;

    if (max / 255 > 0.9 && saturation[i] < 0.15) specular++;
  }

  const y = meanAndStd(gray);
  const cbStats = meanAndStd(cb);
  const crStats = meanAndStd(cr);
  const sStats = meanAndStd(saturation);

  return {
    gray,
    features: {
      cbMean: cbStats.mean,
      cbStd: cbStats.std,
      crMean: crStats.mean,
      crStd: crStats.std,
      satMean: sStats.mean,
      satStd: sStats.std,
      specularRatio: specular / pixelCount,
      contrast: y.std / (y.mean + 1e-9),
    },
  };
}