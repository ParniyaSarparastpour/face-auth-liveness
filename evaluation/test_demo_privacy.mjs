import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';

const base = 'http://127.0.0.1:3101';
const password = randomBytes(24).toString('hex');

process.env.DEMO_MODE = 'true';
process.env.DEMO_PASSWORD = password;
process.env.DEMO_ORIGIN = base;
process.env.PORT = '3101';
process.env.HOST = '127.0.0.1';

const { DB_PATH } = await import('../server/src/config.js');

assert.equal(DB_PATH, ':memory:');

const { listAttempts } = await import('../server/src/db.js');
const { server } = await import('../server/src/index.js');

const headers = {
  Authorization: 'Basic ' + Buffer.from(
    `demo:${password}`
  ).toString('base64'),
  Origin: base,
  'Content-Type': 'application/json',
};

const post = (path, body) =>
  fetch(base + '/api' + path, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(5000),
  });

try {
  if (!server.listening) {
    await new Promise((resolve, reject) => {
      server.once('listening', resolve);
      server.once('error', reject);
    });
  }

  assert.equal(listAttempts().length, 0);
  console.log('PASS: Initial attempt table is empty');

  const userId = 'PRIVACY_TEST01';

  const embeddings = Array.from(
    { length: 5 },
    () => Array(128).fill(0.01)
  );

  const enrolled = await post('/enroll', {
    userId,
    embeddings,
    consent: true,
    passiveScore: 0.9,
  });

  assert.equal(enrolled.status, 201);
  console.log('PASS: Synthetic enrollment');

  const issued = await post('/challenge', {
    userId,
    method: 'voice',
  });

  assert.equal(issued.status, 200);

  const challenge = await issued.json();

  const verified = await post('/verify', {
    userId,
    embeddings: embeddings.slice(0, 3),
    passiveScore: 0.9,
    clientTimeMs: 1000,
    active: {
      method: 'voice',
      challengeId: challenge.challengeId,
      stepMs: 50,
      revealIndex: 20,
      mouth: Array(120).fill(0),
      audio: Array(120).fill(0),
    },
  });

  assert.equal(verified.status, 200);

  const result = await verified.json();

  assert.equal(result.accepted, false);
  console.log('PASS: Synthetic verification processed');

  assert.equal(listAttempts().length, 0);
  console.log('PASS: No verification records stored');

  console.log('All 4 demo privacy checks passed.');
} finally {
  await new Promise(resolve => server.close(resolve));
}
