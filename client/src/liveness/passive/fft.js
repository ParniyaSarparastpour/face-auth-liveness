function fft1d(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let size = 2; size <= n; size <<= 1) {
    const angle = (-2 * Math.PI) / size;
    for (let start = 0; start < n; start += size) {
      for (let k = 0; k < size / 2; k++) {
        const cos = Math.cos(angle * k);
        const sin = Math.sin(angle * k);
        const a = start + k;
        const b = a + size / 2;
        const tre = re[b] * cos - im[b] * sin;
        const tim = re[b] * sin + im[b] * cos;
        re[b] = re[a] - tre;
        im[b] = im[a] - tim;
        re[a] += tre;
        im[a] += tim;
      }
    }
  }
}


function powerSpectrum(block, size) {
  const re = Float64Array.from(block);
  const im = new Float64Array(size * size);
  const rowRe = new Float64Array(size);
  const rowIm = new Float64Array(size);

  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < size; i++) {
      // pass 0: row i; pass 1: column i
      for (let j = 0; j < size; j++) {
        const idx = pass === 0 ? i * size + j : j * size + i;
        rowRe[j] = re[idx];
        rowIm[j] = im[idx];
      }
      fft1d(rowRe, rowIm);
      for (let j = 0; j < size; j++) {
        const idx = pass === 0 ? i * size + j : j * size + i;
        re[idx] = rowRe[j];
        im[idx] = rowIm[j];
      }
    }
  }
  return re.map((r, i) => r * r + im[i] * im[i]);
}


export function frequencyFeatures(gray, width, height, size = 128) {
  const offsetX = Math.floor((width - size) / 2);
  const offsetY = Math.floor((height - size) / 2);

  const block = new Float64Array(size * size);
  let mean = 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const v = gray[(y + offsetY) * width + (x + offsetX)];
      block[y * size + x] = v;
      mean += v;
    }
  }
  mean /= size * size;
  for (let y = 0; y < size; y++) {
    const wy = 0.5 - 0.5 * Math.cos((2 * Math.PI * y) / (size - 1));
    for (let x = 0; x < size; x++) {
      const wx = 0.5 - 0.5 * Math.cos((2 * Math.PI * x) / (size - 1));
      block[y * size + x] = (block[y * size + x] - mean) * wx * wy;
    }
  }

  const power = powerSpectrum(block, size);
  let total = 0;
  let mid = 0;
  let high = 0;
  let peak = 0;
  let outerSum = 0;
  let outerCount = 0;
  for (let v = 0; v < size; v++) {
    for (let u = 0; u < size; u++) {
      if (u === 0 && v === 0) continue; 

      const fu = (u < size / 2 ? u : u - size) / size;
      const fv = (v < size / 2 ? v : v - size) / size;
      const radius = Math.hypot(fu, fv);
      const p = power[v * size + u];
      total += p;
      if (radius > 0.25) high += p;
      else if (radius > 0.1) mid += p;
      if (radius > 0.15) {
        peak = Math.max(peak, p);
        outerSum += p;
        outerCount++;
      }
    }
  }
  const outerMean = outerSum / outerCount;
  return {
    highRatio: high / total,
    midRatio: mid / total,
    peakiness: Math.log10((peak + 1e-9) / (outerMean + 1e-9)),
  };
}