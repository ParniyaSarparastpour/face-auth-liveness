import assert from 'node:assert/strict';

import {
  AttemptEvidence,
} from '../client/src/liveness/passive/attemptEvidence.js';

let passed = 0;

function test(name, fn) {
  fn();
  passed++;
  console.log(`PASS: ${name}`);
}

function add(e, frameId, score, generation = 10) {
  return e.observe({
    generation,
    frameId,
    score,
  });
}

// 1. Initial state

test('Empty attempt has no evidence', () => {
  const e = new AttemptEvidence(10);

  assert.equal(e.value, null);
  assert.equal(e.sampleCount, 0);
});

// 2. Minimum score

test('Minimum score preserved', () => {
  const e = new AttemptEvidence(10);

  assert.equal(add(e, 1, 0.98), true);
  assert.equal(add(e, 2, 0.15), true);
  assert.equal(add(e, 3, 0.99), true);

  assert.equal(e.value, 0.15);
  assert.equal(e.sampleCount, 3);
});

// 3. Invalidated attempt

test('Invalidation is permanent', () => {
  const e = new AttemptEvidence(10);

  add(e, 1, 0.98);

  e.invalidate();

  assert.equal(e.value, null);
  assert.equal(add(e, 2, 0.99), false);
  assert.equal(e.value, null);
});

// 4. Generation mismatch

test('Generation change invalidates attempt', () => {
  const e = new AttemptEvidence(10);

  add(e, 1, 0.98);

  assert.equal(add(e, 2, 0.99, 11), false);
  assert.equal(e.value, null);
  assert.equal(e.invalidated, true);
});

// 5. Duplicate and older frames

test('Duplicate and older frames ignored', () => {
  const e = new AttemptEvidence(10);

  add(e, 5, 0.9);

  assert.equal(add(e, 5, 0.8), false);
  assert.equal(add(e, 4, 0.7), false);

  assert.equal(e.sampleCount, 1);
  assert.equal(e.value, 0.9);
});

// 6. Invalid scores

test('Invalid scores invalidate attempt', () => {
  for (const score of [
    null, NaN, Infinity, -0.1, 1.1
  ]) {
    const e = new AttemptEvidence(10);

    add(e, 1, 0.98);

    assert.equal(add(e, 2, score), false);
    assert.equal(e.value, null);
  }
});

// 7. Attempt completion

test('Finished attempt blocks new samples', () => {
  const e = new AttemptEvidence(10);

  add(e, 1, 0.91);

  assert.equal(e.finish(), 0.91);
  assert.equal(e.closed, true);

  assert.equal(add(e, 2, 0.1), false);
  assert.equal(e.value, 0.91);
});

// 8. Invalid generation configuration

test('Invalid initial generation rejected', () => {
  for (const generation of [
    -1, 1.5, NaN, Infinity, null
  ]) {
    assert.throws(
      () => new AttemptEvidence(generation)
    );
  }
});

// 9. Independent attempts

test('New attempt starts independently', () => {
  const first = new AttemptEvidence(10);

  add(first, 1, 0.98);
  first.invalidate();

  const second = new AttemptEvidence(11);

  assert.equal(add(second, 2, 0.95, 11), true);
  assert.equal(second.value, 0.95);
  assert.equal(first.value, null);
});

console.log(
  `All ${passed} attempt evidence tests passed.`
);
