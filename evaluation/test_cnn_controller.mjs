import assert from 'node:assert/strict';

import {
  CnnController,
  CNN_THRESHOLD,
} from '../client/src/liveness/passive/cnnController.js';

import {
  CnnEvidence,
} from '../client/src/liveness/passive/cnnEvidence.js';

let passed = 0;

async function test(name, fn) {
  await fn();
  passed++;
  console.log(`PASS: ${name}`);
}

const box = {
  x: 100,
  y: 80,
  width: 200,
  height: 240,
};

function mockSnapshot() {
  const pixels = new Uint8ClampedArray(
    640 * 480 * 4
  );

  return {
    width: 640,
    height: 480,
    pixels,

    getContext() {
      return {
        getImageData() {
          return {
            width: 640,
            height: 480,
            data: new Uint8ClampedArray(pixels),
          };
        },
      };
    },
  };
}

function mockController(
  predict = async () => ({ score: 0.9 })
) {
  const controller = new CnnController();

  controller.evidence = new CnnEvidence({
    windowSize: 1,
  });

  controller.ready = true;
  controller.predict = predict;

  return controller;
}

function deferred() {
  let resolve;

  const promise = new Promise((done) => {
    resolve = done;
  });

  return { promise, resolve };
}

// 1. Initial state

await test('Initial state', async () => {
  const c = new CnnController();

  assert.equal(c.ready, false);
  assert.equal(c.busy, false);
  assert.equal(c.value, null);
  assert.equal(CNN_THRESHOLD, 0.5);
});

// 2. Model not ready

await test('Unloaded model blocks inference', async () => {
  const c = new CnnController();

  const result = await c.offer(
    mockSnapshot(),
    box,
    true,
    1,
    performance.now()
  );

  assert.equal(result, false);
  assert.equal(c.value, null);
});

// 3. Valid prediction

await test('Valid prediction accepted', async () => {
  const c = mockController();

  const result = await c.offer(
    mockSnapshot(),
    box,
    true,
    1,
    performance.now()
  );

  assert.equal(result, true);
  assert.equal(c.value, 0.9);
  assert.equal(c.busy, false);
});

// 4. Invalid quality

await test('Invalid quality clears evidence', async () => {
  const c = mockController();
  const snapshot = mockSnapshot();

  await c.offer(
    snapshot, box, true, 1, performance.now()
  );

  assert.equal(c.value, 0.9);

  const result = await c.offer(
    snapshot, box, false, 2, performance.now()
  );

  assert.equal(result, false);
  assert.equal(c.value, null);
});

// 5. Invalid bounding box

await test('Invalid bounding box blocks inference', async () => {
  let calls = 0;

  const c = mockController(async () => {
    calls++;
    return { score: 0.9 };
  });

  const result = await c.offer(
    mockSnapshot(),
    { ...box, x: -10 },
    true,
    1,
    performance.now()
  );

  assert.equal(result, false);
  assert.equal(calls, 0);
  assert.equal(c.value, null);
});

// 6. Concurrent inference

await test('Concurrent inference blocked', async () => {
  const pending = deferred();
  const c = mockController(() => pending.promise);
  const snapshot = mockSnapshot();

  const first = c.offer(
    snapshot, box, true, 1, performance.now()
  );

  assert.equal(c.busy, true);

  const second = await c.offer(
    snapshot, box, true, 2, performance.now()
  );

  assert.equal(second, false);

  pending.resolve({ score: 0.9 });

  assert.equal(await first, true);
  assert.equal(c.busy, false);
});

// 7. Stale prediction

await test('Stale prediction discarded', async () => {
  const pending = deferred();
  const c = mockController(() => pending.promise);
  const snapshot = mockSnapshot();

  const first = c.offer(
    snapshot, box, true, 1, performance.now()
  );

  await c.offer(
    snapshot, box, false, 2, performance.now()
  );

  pending.resolve({ score: 0.99 });

  assert.equal(await first, false);
  assert.equal(c.value, null);
  assert.equal(c.busy, false);
});

// 8. Inference failure

await test('Inference failure handled', async () => {
  const c = mockController(async () => {
    throw new Error('Simulated inference failure');
  });

  const result = await c.offer(
    mockSnapshot(),
    box,
    true,
    1,
    performance.now()
  );

  assert.equal(result, false);
  assert.equal(c.value, null);
  assert.equal(c.busy, false);
});

// 9. Readback failure

await test('Readback failure handled', async () => {
  const c = mockController();
  const snapshot = mockSnapshot();

  snapshot.getContext = () => {
    throw new Error('Simulated readback failure');
  };

  const result = await c.offer(
    snapshot,
    box,
    true,
    1,
    performance.now()
  );

  assert.equal(result, false);
  assert.equal(c.value, null);
  assert.equal(c.busy, false);
});

// 10. Snapshot isolation

await test('Snapshot remains isolated', async () => {
  const snapshot = mockSnapshot();
  const pending = deferred();

  snapshot.pixels[0] = 123;

  const c = mockController(async (frame) => {
    await pending.promise;

    assert.equal(frame.data[0], 123);

    return { score: 0.9 };
  });

  const result = c.offer(
    snapshot,
    box,
    true,
    1,
    performance.now()
  );

  snapshot.pixels[0] = 255;

  pending.resolve();

  assert.equal(await result, true);
  assert.equal(c.value, 0.9);
});

// 11. Result metadata

await test('Callback receives frame metadata', async () => {
  const c = mockController(async () => ({
    score: 0.92,
    preprocessMs: 8,
    inferenceMs: 35,
  }));

  const capturedAt = performance.now();
  const results = [];

  const accepted = await c.offer(
    mockSnapshot(),
    box,
    true,
    42,
    capturedAt,
    (result) => results.push(result)
  );

  assert.equal(accepted, true);
  assert.equal(results.length, 1);

  const result = results[0];

  assert.equal(result.frameId, 42);
  assert.equal(result.capturedAt, capturedAt);
  assert.equal(result.generation, c.evidence.generation);
  assert.equal(result.rawScore, 0.92);
  assert.equal(result.rollingScore, 0.92);
  assert.equal(result.preprocessMs, 8);
  assert.equal(result.inferenceMs, 35);
  assert.equal(Object.isFrozen(result), true);
});

// 12. Warm-up

await test('Callback preserves warm-up state', async () => {
  const c = mockController();

  c.evidence = new CnnEvidence();

  const results = [];

  const accepted = await c.offer(
    mockSnapshot(),
    box,
    true,
    1,
    performance.now(),
    (result) => results.push(result)
  );

  assert.equal(accepted, true);
  assert.equal(results.length, 1);
  assert.equal(results[0].rawScore, 0.9);
  assert.equal(results[0].rollingScore, null);
  assert.equal(c.value, null);
});

// 13. Low score preservation

await test('Callback preserves low score', async () => {
  const c = mockController(async () => ({
    score: 0.08,
  }));

  const results = [];

  const accepted = await c.offer(
    mockSnapshot(),
    box,
    true,
    1,
    performance.now(),
    (result) => results.push(result)
  );

  assert.equal(accepted, true);
  assert.equal(results.length, 1);
  assert.equal(results[0].rawScore, 0.08);
  assert.equal(results[0].rollingScore, 0.08);
});

// 14. Invalid quality

await test('Invalid quality blocks callback', async () => {
  const c = mockController();
  let calls = 0;

  const accepted = await c.offer(
    mockSnapshot(),
    box,
    false,
    1,
    performance.now(),
    () => calls++
  );

  assert.equal(accepted, false);
  assert.equal(calls, 0);
  assert.equal(c.value, null);
});

// 15. Stale result

await test('Stale result blocks callback', async () => {
  const pending = deferred();
  const c = mockController(() => pending.promise);
  const snapshot = mockSnapshot();

  let calls = 0;

  const first = c.offer(
    snapshot,
    box,
    true,
    1,
    performance.now(),
    () => calls++
  );

  c.invalidate();

  pending.resolve({ score: 0.99 });

  assert.equal(await first, false);
  assert.equal(calls, 0);
  assert.equal(c.value, null);
  assert.equal(c.busy, false);
});

// 16. Callback failure

await test('Callback failure clears evidence', async () => {
  const c = mockController();

  const accepted = await c.offer(
    mockSnapshot(),
    box,
    true,
    1,
    performance.now(),
    () => {
      throw new Error('Simulated callback failure');
    }
  );

  assert.equal(accepted, false);
  assert.equal(c.value, null);
  assert.equal(c.busy, false);
});

console.log(
  `All ${passed} CNN controller tests passed.`
);
