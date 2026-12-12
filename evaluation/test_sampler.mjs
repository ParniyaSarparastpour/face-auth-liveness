import assert from 'node:assert/strict';
import { EmbeddingSampler } from '../client/src/recognition/sampler.js';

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

const embedding = [0.1, 0.2, 0.3];

let passed = 0;

async function test(name, callback) {
  await callback();
  passed++;
  console.log(`PASS: ${name}`);
}

function createJob(embed = async () => embedding) {
  const sampler = new EmbeddingSampler(embed);
  const scores = [];

  const pending = sampler.collect(1, {
    gapMs: 0,
    timeoutMs: 2000,
    onProgress(done, total, evidence) {
      if (done > 0) scores.push(evidence);
    },
  });

  return { sampler, scores, pending };
}

await test('Valid CNN evidence preserved', async () => {
  const { sampler, scores, pending } = createJob();

  await sampler.offer(canvas, true, 0.9, () => true);

  assert.deepEqual(await pending, [embedding]);
  assert.deepEqual(scores, [0.9]);
});

await test('Low valid score is not discarded', async () => {
  const { sampler, scores, pending } = createJob();

  await sampler.offer(canvas, true, 0.1, () => true);

  assert.deepEqual(await pending, [embedding]);
  assert.deepEqual(scores, [0.1]);
});

await test('Expired CNN sample is retried', async () => {
  const { sampler, scores, pending } = createJob();

  await sampler.offer(canvas, true, 0.9, () => false);

  assert.equal(sampler.job.embeddings.length, 0);
  assert.deepEqual(scores, []);

  await sampler.offer(canvas, true, 0.8, () => true);

  assert.deepEqual(await pending, [embedding]);
  assert.deepEqual(scores, [0.8]);
});

await test('Evidence expiring during embedding is discarded', async () => {
  let release;
  let current = true;

  const { sampler, scores, pending } = createJob(
    () => new Promise((resolve) => {
      release = resolve;
    })
  );

  const operation = sampler.offer(
    canvas, true, 0.9, () => current
  );

  current = false;
  release(embedding);

  await operation;

  assert.equal(sampler.job.embeddings.length, 0);
  assert.deepEqual(scores, []);

  sampler.embed = async () => embedding;
  current = true;

  await sampler.offer(canvas, true, 0.8, () => current);

  assert.deepEqual(await pending, [embedding]);
  assert.deepEqual(scores, [0.8]);
});

await test('Invalid CNN scores are discarded', async () => {
  const { sampler, scores, pending } = createJob();

  for (const score of [null, NaN, Infinity, -1, 1.1]) {
    await sampler.offer(canvas, true, score, () => true);
    assert.equal(sampler.job.embeddings.length, 0);
  }

  await sampler.offer(canvas, true, 0.8, () => true);

  assert.deepEqual(await pending, [embedding]);
  assert.deepEqual(scores, [0.8]);
});

await test('LR behavior remains unchanged', async () => {
  const { sampler, scores, pending } = createJob();

  await sampler.offer(canvas, true, null);

  assert.deepEqual(await pending, [embedding]);
  assert.deepEqual(scores, [null]);
});

await test('Poor quality blocks sampling', async () => {
  const { sampler, scores, pending } = createJob();

  await sampler.offer(canvas, false, 0.9, () => true);

  assert.equal(sampler.job.embeddings.length, 0);

  await sampler.offer(canvas, true, 0.9, () => true);

  assert.deepEqual(await pending, [embedding]);
  assert.deepEqual(scores, [0.9]);
});

await test('Repeated invalid evidence times out', async () => {
  const sampler = new EmbeddingSampler(async () => embedding);

  const pending = sampler.collect(1, {
    gapMs: 0,
    timeoutMs: 50,
  });

  const rejection = assert.rejects(
    pending,
    (error) => error.code === 'timeout'
  );

  await sampler.offer(canvas, true, 0.9, () => false);

  await rejection;
  assert.equal(sampler.job, null);
});

console.log(`All ${passed} sampler tests passed.`);