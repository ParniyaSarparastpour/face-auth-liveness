import * as ort from 'onnxruntime-web/wasm';

import {
  loadCnnModel,
  prepareCnnInput,
} from './cnnModel.js';

const result = document.querySelector('#result');

result.textContent = '';

function report(label, value) {
  const line = `${label}: ${JSON.stringify(value)}`;

  result.textContent += line + '\n';

  console.info(line);
}

function createSyntheticFrame(test) {
  const { width, height, pattern } = test;

  const frame = new ImageData(width, height);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;

      let r, g, b;

      if (pattern === 'constant') {
        r = 32;
        g = 128;
        b = 224;
      } else if (pattern === 'gradient') {
        r = x % 256;
        g = y % 256;
        b = (x + y) % 256;
      } else if (pattern === 'checker') {
        const p = (
          (Math.floor(x / 8) +
           Math.floor(y / 8)) % 2
        ) * 255;

        r = p;
        g = 255 - p;
        b = p;
      } else {
        throw new Error(
          `Unknown pattern: ${pattern}`
        );
      }

      frame.data[i] = r;
      frame.data[i + 1] = g;
      frame.data[i + 2] = b;
      frame.data[i + 3] = 255;
    }
  }

  return frame;
}

function compareArrays(actual, expected) {
  if (
    actual.length !== expected.length ||
    actual.length === 0
  ) {
    throw new Error('Array length mismatch.');
  }

  let sum = 0;
  let squaredSum = 0;
  let max = 0;
  let changed = 0;

  for (let i = 0; i < actual.length; i++) {
    if (
      !Number.isFinite(actual[i]) ||
      !Number.isFinite(expected[i])
    ) {
      throw new Error('Non-finite comparison value.');
    }

    const difference = Math.abs(
      actual[i] - expected[i]
    );

    sum += difference;

    squaredSum += difference * difference;

    max = Math.max(max, difference);

    if (difference > 1e-6) {
      changed++;
    }
  }

  return {
    mae: sum / actual.length,
    rmse: Math.sqrt(
      squaredSum / actual.length
    ),
    maxError: max,
    changedPercent:
      changed * 100 / actual.length,
  };
}

async function infer(session, values) {
  const tensor = new ort.Tensor(
    'float32',
    Float32Array.from(values),
    [1, 3, 128, 128]
  );

  let outputs;

  try {
    outputs = await session.run({
      input: tensor,
    });

    const output = outputs.output;

    if (
      output?.dims.length !== 2 ||
      output.dims[0] !== 1 ||
      output.dims[1] !== 2
    ) {
      throw new Error('Unexpected output shape.');
    }

    const logits = Array.from(output.data);

    if (!logits.every(Number.isFinite)) {
      throw new Error('Non-finite logits.');
    }

    const score = 1 / (
      1 + Math.exp(-(logits[0] - logits[1]))
    );

    return { logits, score };
  } finally {
    tensor.dispose();

    if (outputs) {
      for (const output of Object.values(outputs)) {
        output.dispose();
      }
    }
  }
}

async function main() {
  const response = await fetch(
    './cnn-parity-reference.json',
    { cache: 'no-store' }
  );

  if (!response.ok) {
    throw new Error(
      `Reference fetch failed: ${response.status}`
    );
  }

  const reference = await response.json();

  if (reference.cases?.length !== 6) {
    throw new Error('Expected six reference cases.');
  }

  const session = await loadCnnModel();

  let agreement = 0;

  for (const test of reference.cases) {
    const frame = createSyntheticFrame(test);

    const start = performance.now();

    const actualTensor = prepareCnnInput(
      frame,
      test.bbox
    );

    const preprocessMs = performance.now() - start;

    const tensorError = compareArrays(
      actualTensor,
      test.expectedTensor
    );

    // Same Python tensor, different runtime.
    const referencePrediction = await infer(
      session,
      test.expectedTensor
    );

    // Our JavaScript preprocessing and WASM.
    const actualPrediction = await infer(
      session,
      actualTensor
    );

    const runtimeError = compareArrays(
      referencePrediction.logits,
      test.expectedLogits
    );

    const totalLogitError = compareArrays(
      actualPrediction.logits,
      test.expectedLogits
    );

    const classAgreement =
      (actualPrediction.score >= 0.5) ===
      (test.expectedScore >= 0.5);

    if (classAgreement) {
      agreement++;
    }

    report(test.id, {
      pattern: test.pattern,

      tensorMAE: tensorError.mae,
      tensorRMSE: tensorError.rmse,
      tensorMaxError: tensorError.maxError,
      changedPercent: tensorError.changedPercent,

      runtimeLogitMaxError:
        runtimeError.maxError,

      totalLogitMaxError:
        totalLogitError.maxError,

      pythonScore: test.expectedScore,

      wasmReferenceScore:
        referencePrediction.score,

      browserScore: actualPrediction.score,

      scoreDifference: Math.abs(
        actualPrediction.score -
        test.expectedScore
      ),

      classAgreement,
      preprocessMs,
    });
  }

  report('Class agreement', `${agreement}/6`);

  report('Test execution', 'COMPLETE');
}

main().catch((error) => {
  report('ERROR', error.message);
  console.error(error);
});
