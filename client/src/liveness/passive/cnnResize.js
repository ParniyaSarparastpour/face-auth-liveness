export function resizeArea(
  source,
  srcWidth,
  srcHeight,
  dstWidth,
  dstHeight
) {
  if (
    ![srcWidth, srcHeight, dstWidth, dstHeight]
      .every(v => Number.isInteger(v) && v > 0) ||
    source.length !== srcWidth * srcHeight * 4 ||
    dstWidth > srcWidth ||
    dstHeight > srcHeight
  ) {
    throw new Error('Invalid area resize dimensions.');
  }

  const output = new Uint8ClampedArray(
    dstWidth * dstHeight * 4
  );

  const scaleX = srcWidth / dstWidth;
  const scaleY = srcHeight / dstHeight;

  for (let dy = 0; dy < dstHeight; dy++) {
    const top = dy * scaleY;
    const bottom = (dy + 1) * scaleY;

    for (let dx = 0; dx < dstWidth; dx++) {
      const left = dx * scaleX;
      const right = (dx + 1) * scaleX;

      let r = 0;
      let g = 0;
      let b = 0;
      let totalWeight = 0;

      for (
        let sy = Math.floor(top);
        sy < Math.min(srcHeight, Math.ceil(bottom));
        sy++
      ) {
        const wy = Math.max(
          0,
          Math.min(bottom, sy + 1) -
          Math.max(top, sy)
        );

        for (
          let sx = Math.floor(left);
          sx < Math.min(srcWidth, Math.ceil(right));
          sx++
        ) {
          const wx = Math.max(
            0,
            Math.min(right, sx + 1) -
            Math.max(left, sx)
          );

          const weight = wx * wy;

          const index = (sy * srcWidth + sx) * 4;

          r += source[index] * weight;
          g += source[index + 1] * weight;
          b += source[index + 2] * weight;

          totalWeight += weight;
        }
      }

      const target = (dy * dstWidth + dx) * 4;

      output[target] = r / totalWeight;
      output[target + 1] = g / totalWeight;
      output[target + 2] = b / totalWeight;
      output[target + 3] = 255;
    }
  }

  return output;
}

function sinc(x) {
  if (Math.abs(x) < 1e-12) {
    return 1;
  }

  const p = Math.PI * x;

  return Math.sin(p) / p;
}

function lanczos4(x) {
  if (Math.abs(x) >= 4) {
    return 0;
  }

  return sinc(x) * sinc(x / 4);
}

function clampIndex(index, length) {
  return Math.max(
    0,
    Math.min(length - 1, index)
  );
}

function buildWeights(srcSize, dstSize) {
  const scale = srcSize / dstSize;
  const result = [];

  for (let d = 0; d < dstSize; d++) {
    const position = (d + 0.5) * scale - 0.5;

    const base = Math.floor(position);

    const indices = [];
    const weights = [];

    let sum = 0;

    for (let k = -3; k <= 4; k++) {
      const index = base + k;

      const weight = lanczos4(
        position - index
      );

      indices.push(
        clampIndex(index, srcSize)
      );

      weights.push(weight);

      sum += weight;
    }

    result.push({
      indices,
      weights: weights.map(w => w / sum),
    });
  }

  return result;
}

export function resizeLanczos4(
  source,
  srcWidth,
  srcHeight,
  dstWidth,
  dstHeight
) {
  if (
    ![srcWidth, srcHeight, dstWidth, dstHeight]
      .every(v => Number.isInteger(v) && v > 0) ||
    source.length !== srcWidth * srcHeight * 4 ||
    dstWidth < srcWidth ||
    dstHeight < srcHeight
  ) {
    throw new Error(
      'Invalid Lanczos resize dimensions.'
    );
  }

  const horizontal = buildWeights(
    srcWidth,
    dstWidth
  );

  const vertical = buildWeights(
    srcHeight,
    dstHeight
  );

  const intermediate = new Float64Array(
    dstWidth * srcHeight * 3
  );

  for (let y = 0; y < srcHeight; y++) {
    for (let x = 0; x < dstWidth; x++) {
      const { indices, weights } = horizontal[x];

      for (let c = 0; c < 3; c++) {
        let value = 0;

        for (let k = 0; k < 8; k++) {
          const index =
            (y * srcWidth + indices[k]) * 4 + c;

          value += source[index] * weights[k];
        }

        intermediate[
          (y * dstWidth + x) * 3 + c
        ] = value;
      }
    }
  }

  const output = new Uint8ClampedArray(
    dstWidth * dstHeight * 4
  );

  for (let y = 0; y < dstHeight; y++) {
    const { indices, weights } = vertical[y];

    for (let x = 0; x < dstWidth; x++) {
      const target = (y * dstWidth + x) * 4;

      for (let c = 0; c < 3; c++) {
        let value = 0;

        for (let k = 0; k < 8; k++) {
          const index =
            (indices[k] * dstWidth + x) * 3 + c;

          value += intermediate[index] * weights[k];
        }

        output[target + c] = value;
      }

      output[target + 3] = 255;
    }
  }

  return output;
}
