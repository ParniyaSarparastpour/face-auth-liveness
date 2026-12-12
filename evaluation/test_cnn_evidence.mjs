import assert from 'node:assert/strict';

import {
  CnnEvidence,
} from '../client/src/liveness/passive/cnnEvidence.js';

let passed = 0;

function test(name, fn) {
  fn();
  passed++;
  console.log(`PASS: ${name}`);
}

function add(evidence, frameId, time, score) {
  const token = evidence.begin(
    frameId,
    time,
    time
  );

  assert.ok(token);

  assert.equal(
    evidence.complete(token, score, time + 40),
    true
  );

  return token;
}

function filled() {
  const evidence = new CnnEvidence();

  add(evidence, 1, 0, 0.9);
  add(evidence, 2, 300, 0.8);
  add(evidence, 3, 600, 1.0);

  return evidence;
}

// 1. Initial state

test('Initial state', () => {
  const e = new CnnEvidence();

  assert.equal(e.read(0), null);
  assert.equal(e.busy, false);
});

// 2. Warm-up

test('Warm-up requires three samples', () => {
  const e = new CnnEvidence();

  add(e, 1, 0, 0.9);
  assert.equal(e.read(40), null);

  add(e, 2, 300, 0.8);
  assert.equal(e.read(340), null);
});

// 3. Rolling mean

test('Rolling mean', () => {
  const e = filled();

  assert.ok(
    Math.abs(e.read(640) - 0.9) < 1e-12
  );
});

// 4. Sliding window

test('Sliding window', () => {
  const e = filled();

  add(e, 4, 900, 0.3);

  const expected = (0.8 + 1.0 + 0.3) / 3;

  assert.ok(
    Math.abs(e.read(940) - expected) < 1e-12
  );
});

// 5. Concurrent inference

test('Concurrent inference blocked', () => {
  const e = new CnnEvidence();

  const token = e.begin(1, 0, 0);

  assert.ok(token);
  assert.equal(e.busy, true);

  assert.equal(
    e.begin(2, 300, 300),
    null
  );

  assert.equal(
    e.complete(token, 0.9, 350),
    true
  );

  assert.equal(e.busy, false);
});

// 6. Inference interval

test('Inference interval enforced', () => {
  const e = new CnnEvidence();

  add(e, 1, 0, 0.9);

  assert.equal(
    e.begin(2, 200, 200),
    null
  );

  assert.ok(
    e.begin(2, 250, 250)
  );
});

// 7. Duplicate frame

test('Duplicate frame rejected', () => {
  const e = new CnnEvidence();

  add(e, 10, 0, 0.9);

  assert.equal(
    e.begin(10, 300, 300),
    null
  );

  assert.equal(
    e.begin(9, 300, 300),
    null
  );
});

// 8. Invalidation

test('Invalidation clears evidence', () => {
  const e = filled();

  assert.notEqual(e.read(640), null);

  e.invalidate();

  assert.equal(e.read(650), null);
  assert.equal(e.samples.length, 0);
});

// 9. Stale asynchronous result

test('Old generation result rejected', () => {
  const e = filled();

  const token = e.begin(4, 900, 900);

  assert.ok(token);

  e.invalidate();

  assert.equal(e.busy, true);

  assert.equal(
    e.complete(token, 0.99, 940),
    false
  );

  assert.equal(e.busy, false);
  assert.equal(e.read(940), null);
});

// 10. Recovery

test('Recovery requires fresh samples', () => {
  const e = filled();

  e.invalidate();

  add(e, 4, 900, 0.7);
  assert.equal(e.read(940), null);

  add(e, 5, 1200, 0.8);
  assert.equal(e.read(1240), null);

  add(e, 6, 1500, 0.9);

  assert.ok(
    Math.abs(e.read(1540) - 0.8) < 1e-12
  );
});

// 11. Expiration

test('Evidence expires after maximum gap', () => {
  const e = filled();

  assert.notEqual(e.read(1100), null);
  assert.equal(e.read(1101), null);
});

// 12. Delayed inference

test('Delayed inference rejected', () => {
  const e = new CnnEvidence();

  const token = e.begin(1, 0, 0);

  assert.equal(
    e.complete(token, 0.99, 501),
    false
  );

  assert.equal(e.read(501), null);
  assert.equal(e.busy, false);
});

// 13. Invalid scores

test('Invalid scores rejected', () => {
  for (const score of [
    NaN, Infinity, -0.1, 1.1, null
  ]) {
    const e = new CnnEvidence();

    const token = e.begin(1, 0, 0);

    assert.equal(
      e.complete(token, score, 40),
      false
    );

    assert.equal(e.samples.length, 0);
    assert.equal(e.busy, false);
  }
});

// 14. Inference failure

test('Inference failure clears evidence', () => {
  const e = filled();

  const token = e.begin(4, 900, 900);

  assert.ok(token);
  assert.equal(e.fail(token), true);

  assert.equal(e.read(940), null);
  assert.equal(e.busy, false);
});

// 15. Duplicate result

test('Duplicate result rejected', () => {
  const e = new CnnEvidence();

  const token = add(e, 1, 0, 0.9);

  assert.equal(
    e.complete(token, 0.9, 50),
    false
  );

  assert.equal(e.samples.length, 1);
});

// 16. Oldest sample expiration

test('Oldest sample expires', () => {
  const e = new CnnEvidence();

  add(e, 1, 0, 0.9);
  add(e, 2, 400, 0.9);
  add(e, 3, 800, 0.9);

  assert.notEqual(e.read(1200), null);
  assert.equal(e.read(1201), null);
  assert.equal(e.samples.length, 2);
});

// 17. Camera stops producing frames

test('Camera stall expires evidence', () => {
  const e = filled();

  assert.notEqual(e.read(640), null);
  assert.equal(e.read(2000), null);
  assert.equal(e.samples.length, 0);
});

// 18. Face returns while old inference is pending

test('Recovery cannot revive old inference', () => {
  const e = filled();

  const old = e.begin(4, 900, 900);
  assert.ok(old);

  e.invalidate();

  assert.equal(e.begin(5, 950, 950), null);

  assert.equal(
    e.complete(old, 0.99, 980),
    false
  );

  assert.equal(e.read(980), null);

  add(e, 6, 1200, 0.8);
  add(e, 7, 1500, 0.8);
  add(e, 8, 1800, 0.8);

  assert.ok(
    Math.abs(e.read(1840) - 0.8) < 1e-12
  );
});

// 19. Invalid timestamps

test('Invalid timestamps rejected', () => {
  const e = new CnnEvidence();

  assert.equal(e.begin(1, NaN, 0), null);
  assert.equal(e.begin(1, 100, 0), null);
  assert.equal(e.begin(1, 0, Infinity), null);
  assert.equal(e.begin(1, 0, 501), null);

  const token = e.begin(1, 1000, 1000);
  assert.ok(token);

  assert.equal(
    e.complete(token, 0.9, 999),
    false
  );

  assert.equal(e.read(1000), null);
});

// 20. Foreign token

test('Foreign token rejected', () => {
  const e = new CnnEvidence();

  const token = e.begin(1, 0, 0);
  assert.ok(token);

  assert.equal(
    e.complete({ ...token }, 0.99, 40),
    false
  );

  assert.equal(e.busy, true);

  assert.equal(
    e.complete(token, 0.9, 40),
    true
  );

  assert.equal(e.samples.length, 1);
});

// 21. Configuration validation

test('Invalid configuration rejected', () => {
  const configs = [
    { windowSize: 0 },
    { windowSize: 2.5 },
    { intervalMs: 0 },
    { maxGapMs: 100 },
    { maxAgeMs: 400 },
    { maxAgeMs: Infinity },
  ];

  for (const config of configs) {
    assert.throws(
      () => new CnnEvidence(config),
      /Invalid CNN evidence configuration/
    );
  }
});

console.log(
  `All ${passed} CNN evidence tests passed.`
);
