import * as ort from 'onnxruntime-web/wasm';

const result = document.querySelector('#result');

function report(label, value) {
  const text = `${label}: ${JSON.stringify(value)}`;

  result.textContent += `\n${text}`;

  console.log(text);
}

async function main() {
  result.textContent = 'CNN smoke test started';

  ort.env.wasm.numThreads = 1;
  ort.env.wasm.proxy = false;

  ort.env.wasm.wasmPaths = new URL(
    './ort/',
    document.baseURI
  ).href;

  const modelUrl = new URL(
    './models/minifasnet-v2-se.onnx',
    document.baseURI
  ).href;

  const loadStart = performance.now();

  const session = await ort.InferenceSession.create(
    modelUrl,
    {
      executionProviders: ['wasm'],
      graphOptimizationLevel: 'all',
    }
  );

  report(
    'Load time ms',
    performance.now() - loadStart
  );

  report('Input names', session.inputNames);
  report('Output names', session.outputNames);
  report('Input metadata', session.inputMetadata);
  report('Output metadata', session.outputMetadata);

  const shape = [1, 3, 128, 128];

  const input = new ort.Tensor(
    'float32',
    new Float32Array(3 * 128 * 128),
    shape
  );

  const feeds = {
    [session.inputNames[0]]: input,
  };

  const start = performance.now();

  const outputs = await session.run(feeds);

  report(
    'First inference ms',
    performance.now() - start
  );

  for (const name of session.outputNames) {
    const output = outputs[name];

    report(name, {
      type: output.type,
      shape: output.dims,
      values: Array.from(output.data),
    });

    if (!Array.from(output.data).every(Number.isFinite)) {
      throw new Error('Non-finite model output.');
    }
  }

  const timings = [];

  for (let i = 0; i < 10; i++) {
    const begin = performance.now();

    const prediction = await session.run(feeds);

    timings.push(performance.now() - begin);

    for (const tensor of Object.values(prediction)) {
      tensor.dispose();
    }
  }

  report('Repeated inference', {
    runs: timings.length,
    meanMs: timings.reduce((a, b) => a + b, 0)
      / timings.length,
    minMs: Math.min(...timings),
    maxMs: Math.max(...timings),
  });

  for (const tensor of Object.values(outputs)) {
    tensor.dispose();
  }

  input.dispose();
  await session.release();

  report('Smoke test', 'PASS');
}

main().catch((error) => {
  report('Smoke test', 'FAIL');
  report('Error', error.message);

  console.error(error);
});
