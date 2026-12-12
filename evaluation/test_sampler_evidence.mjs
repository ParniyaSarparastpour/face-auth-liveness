import assert from 'node:assert/strict';

import {
  EmbeddingSampler,
} from '../client/src/recognition/sampler.js';

// Simulated browser canvas.
globalThis.document = {
  createElement() {
    return {
      width: 0,
      height: 0,

      getContext() {
        return {
          drawImage() {},
        };
      },
    };
  },
};

const canvas = {
  width: 160,
  height: 160,
};

let passed = 0;

async function test(name, fn) {
  await fn();
  passed++;
  console.log(`PASS: ${name}`);
}

// 1. Preserve evidence during asynchronous embedding.

await test('Capture-time evidence preserved', async () => {
  let finishEmbedding;

  const pending = new Promise((resolve) => {
    finishEmbedding = resolve;
  });

  const sampler = new EmbeddingSampler(
    () => pending
  );

  const scores = [];

  const collected = sampler.collect(1, {
    gapMs: 0,

    onProgress(done, total, evidence) {
      if (done > 0) {
        scores.push(evidence);
      }
    },
  });

  let currentScore = 0.9;

  const offered = sampler.offer(
    canvas,
    true,
    currentScore
  );

  currentScore = 0.1;

  finishEmbedding([1, 2, 3]);

  await offered;

  const embeddings = await collected;

  assert.deepEqual(scores, [0.9]);
  assert.deepEqual(embeddings, [[1, 2, 3]]);
});

// 2. Invalid scores become null.

await test('Invalid evidence normalized to null', async () => {
  for (const score of [
    NaN,
    Infinity,
    -0.1,
    1.1,
    undefined,
    null,
  ]) {
    const sampler = new EmbeddingSampler(
      async () => [1, 2, 3]
    );

    const scores = [];

    const collected = sampler.collect(1, {
      gapMs: 0,

      onProgress(done, total, evidence) {
        if (done > 0) {
          scores.push(evidence);
        }
      },
    });

    await sampler.offer(canvas, true, score);

    await collected;

    assert.deepEqual(scores, [null]);
  }
});

// 3. Low scores must not be discarded.

await test('Low evidence preserved', async () => {
  const sampler = new EmbeddingSampler(
    async () => [1, 2, 3]
  );

  const scores = [];

  const collected = sampler.collect(1, {
    gapMs: 0,

    onProgress(done, total, evidence) {
      if (done > 0) {
        scores.push(evidence);
      }
    },
  });

  await sampler.offer(canvas, true, 0.1);

  await collected;

  assert.deepEqual(scores, [0.1]);
});

// 4. Invalid quality still blocks sampling.

await test('Invalid quality blocks sampling', async () => {
  let calls = 0;

  const sampler = new EmbeddingSampler(async () => {
    calls++;
    return [1, 2, 3];
  });

  const collected = sampler.collect(1, {
    gapMs: 0,
  });

  await sampler.offer(canvas, false, 0.9);

  assert.equal(calls, 0);

  await sampler.offer(canvas, true, 0.9);

  await collected;

  assert.equal(calls, 1);
});

// 5. Evidence becomes invalid during embedding.

await test('Invalidated evidence is discarded and retried', async () => {
  let finishEmbedding;
  let valid = true;

  const pending = new Promise((resolve) => {
    finishEmbedding = resolve;
  });

  const sampler = new EmbeddingSampler(
    () => pending
  );

  const scores = [];

  const collected = sampler.collect(1, {
    gapMs: 0,

    onProgress(done, total, evidence) {
      if (done > 0) scores.push(evidence);
    },
  });

  const offered = sampler.offer(
    canvas,
    true,
    0.98,
    () => valid
  );

  valid = false;

  finishEmbedding([1, 2, 3]);

  await offered;
  assert.equal(sampler.job.embeddings.length, 0);
  assert.deepEqual(scores, []);

  await sampler.offer(canvas, true, 0.85, () => true);

  const embeddings = await collected;

  assert.deepEqual(embeddings, [[1, 2, 3]]);
  assert.deepEqual(scores, [0.85]);
});

// 6. Evidence remains valid.

await test('Current evidence remains unchanged', async () => {
  const sampler = new EmbeddingSampler(
    async () => [1, 2, 3]
  );

  const scores = [];

  const collected = sampler.collect(1, {
    gapMs: 0,

    onProgress(done, total, evidence) {
      if (done > 0) scores.push(evidence);
    },
  });

  await sampler.offer(
    canvas,
    true,
    0.91,
    () => true
  );

  await collected;

  assert.deepEqual(scores, [0.91]);
});

// 7. Non-boolean validity must fail closed.

await test('Invalid validity response rejected', async () => {
  const sampler = new EmbeddingSampler(
    async () => [1, 2, 3]
  );

  const scores = [];

  const collected = sampler.collect(1, {
    gapMs: 0,

    onProgress(done, total, evidence) {
      if (done > 0) scores.push(evidence);
    },
  });

  await sampler.offer(
    canvas,
    true,
    0.99,
    () => undefined
  );

  assert.equal(sampler.job.embeddings.length, 0);
  assert.deepEqual(scores, []);

  await sampler.offer(canvas, true, 0.85, () => true);

  const embeddings = await collected;

  assert.deepEqual(embeddings, [[1, 2, 3]]);
  assert.deepEqual(scores, [0.85]);
});

console.log(
  `All ${passed} sampler evidence tests passed.`
);
