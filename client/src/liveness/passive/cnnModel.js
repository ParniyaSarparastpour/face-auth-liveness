import { isValidFaceBox } from '../../detection/bbox.js';
import { resizeArea, resizeLanczos4 } from './cnnResize.js';
import * as ort from 'onnxruntime-web/wasm';

const IMAGE_SIZE = 128;
const EXPANSION = 1.5;
const BASE = import.meta.env.BASE_URL;

let sessionPromise = null;

export function loadCnnModel() {
  if (!sessionPromise) {
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.proxy = false;

    ort.env.wasm.wasmPaths = new URL(
      `${BASE}ort/`,
      document.baseURI
    ).href;

    const modelUrl = new URL(
      `${BASE}models/minifasnet-v2-se.onnx`,
      document.baseURI
    ).href;

    sessionPromise = ort.InferenceSession.create(
      modelUrl,
      {
        executionProviders: ['wasm'],
        graphOptimizationLevel: 'all',
      }
    ).catch((error) => {
      sessionPromise = null;
      throw error;
    });
  }

  return sessionPromise;
}

function reflect101(index, length) {
  if (length <= 1) return 0;

  const period = 2 * (length - 1);

  const value = (
    (index % period) + period
  ) % period;

  return value < length
    ? value
    : period - value;
}

export function prepareCnnInput(frame, bbox) {
  const { width, height, data } = frame;
  if (!isValidFaceBox(bbox, width, height)) {
    throw new Error('Invalid CNN face bounding box.');
  }

  const { x, y, width: w, height: h } = bbox;

  const side = Math.trunc(
    Math.max(w, h) * EXPANSION
  );

  const startX = Math.trunc(
    x + w / 2 - Math.max(w, h) * EXPANSION / 2
  );

  const startY = Math.trunc(
    y + h / 2 - Math.max(w, h) * EXPANSION / 2
  );

  if (side < 2) {
    throw new Error('CNN face crop is too small.');
  }

  const crop = document.createElement('canvas');
  crop.width = side;
  crop.height = side;

  const context = crop.getContext('2d');
  const pixels = context.createImageData(side, side);

  const x1 = Math.max(0, startX);
  const y1 = Math.max(0, startY);

  const x2 = Math.min(width, startX + side);
  const y2 = Math.min(height, startY + side);

  const innerWidth = x2 - x1;
  const innerHeight = y2 - y1;

  if (innerWidth <= 0 || innerHeight <= 0) {
    throw new Error('Empty CNN face crop.');
  }

  for (let row = 0; row < side; row++) {
    for (let col = 0; col < side; col++) {
      const sx = x1 + reflect101(
        startX + col - x1,
        innerWidth
      );

      const sy = y1 + reflect101(
        startY + row - y1,
        innerHeight
      );

      const source = (sy * width + sx) * 4;
      const target = (row * side + col) * 4;

      pixels.data[target] = data[source];
      pixels.data[target + 1] = data[source + 1];
      pixels.data[target + 2] = data[source + 2];
      pixels.data[target + 3] = 255;
    }
  }

  let rgba;

  if (side >= IMAGE_SIZE) {
    rgba = resizeArea(
      pixels.data,
      side,
      side,
      IMAGE_SIZE,
      IMAGE_SIZE
    );
  } else {
    rgba = resizeLanczos4(
      pixels.data,
      side,
      side,
      IMAGE_SIZE,
      IMAGE_SIZE
    );
  }

  const plane = IMAGE_SIZE * IMAGE_SIZE;
  const input = new Float32Array(plane * 3);

  for (let i = 0; i < plane; i++) {
    input[i] = rgba[i * 4] / 255;
    input[plane + i] = rgba[i * 4 + 1] / 255;
    input[plane * 2 + i] = rgba[i * 4 + 2] / 255;
  }

  return input;
}

export async function predictCnn(frame, bbox) {
  const session = await loadCnnModel();

  const preprocessStart = performance.now();

  const values = prepareCnnInput(frame, bbox);

  const preprocessMs =
    performance.now() - preprocessStart;

  const input = new ort.Tensor(
    'float32',
    values,
    [1, 3, IMAGE_SIZE, IMAGE_SIZE]
  );

  let outputs;

  try {
    const start = performance.now();

    outputs = await session.run({
      input,
    });

    const inferenceMs = performance.now() - start;

    const output = outputs.output;

    if (
      !output ||
      output.dims.length !== 2 ||
      output.dims[0] !== 1 ||
      output.dims[1] !== 2
    ) {
      throw new Error('Unexpected CNN output shape.');
    }

    const [realLogit, spoofLogit] = output.data;

    if (
      !Number.isFinite(realLogit) ||
      !Number.isFinite(spoofLogit)
    ) {
      throw new Error('Invalid CNN logits.');
    }

    const difference = realLogit - spoofLogit;

    const score = 1 / (
      1 + Math.exp(-difference)
    );

    return {
      score,
      realLogit,
      spoofLogit,
      preprocessMs,
      inferenceMs,
    };
  } finally {
    input.dispose();

    if (outputs) {
      for (const tensor of Object.values(outputs)) {
        tensor.dispose();
      }
    }
  }
}
