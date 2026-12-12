import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';

const password = randomBytes(24).toString('hex');
const base = 'http://127.0.0.1:3100';

const server = spawn(process.execPath, ['src/index.js'], {
  cwd: new URL('../server/', import.meta.url),
  env: {
    ...process.env,
    DEMO_MODE: 'true',
    DEMO_PASSWORD: password,
    DEMO_ORIGIN: base,
    PORT: '3100',
    HOST: '127.0.0.1',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});

const authorization =
  'Basic ' + Buffer.from(`demo:${password}`).toString('base64');

async function request(path, method = 'GET', body, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    Origin: options.origin ?? base,
  };

  if (options.auth !== false) {
    headers.Authorization = options.auth ?? authorization;
  }

  return fetch(base + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(5000),
  });
}

let passed = 0;

async function check(name, expected, response) {
  assert.equal((await response).status, expected, name);
  passed++;
  console.log(`PASS: ${name}`);
}

try {
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(
      () => reject(new Error('Server startup timeout')),
      10000
    );

    server.once('error', (error) => {
      clearTimeout(timeout);
      reject(error);
    });

    server.once('exit', (code) => {
      clearTimeout(timeout);
      reject(new Error(`Server exited: ${code}`));
    });

    server.stdout.on('data', (data) => {
      if (data.toString().includes('API server running')) {
        clearTimeout(timeout);
        resolve();
      }
    });

    server.stderr.on('data', (data) => {
      process.stderr.write(data);
    });
  });

  await check('Missing credentials', 401,
    request('/api/users', 'GET', undefined, { auth: false }));

  await check('Wrong credentials', 401,
    request('/api/users', 'GET', undefined, {
      auth: 'Basic ' + Buffer.from('demo:wrong').toString('base64'),
    }));

  await check('User listing blocked', 403,
    request('/api/users'));

  await check('Attempt listing blocked', 403,
    request('/api/attempts'));

  await check('Foreign origin blocked', 403,
    request('/api/enroll', 'POST', {}, {
      origin: 'https://example.com',
    }));

  await check('Uppercase API origin blocked', 403,
    request('/API/enroll', 'POST', {}, {
      origin: 'https://example.com',
    }));

  await check('Mixed-case API origin blocked', 403,
    request('/Api/enroll', 'POST', {}, {
      origin: 'https://example.com',
    }));

  await check('Invalid authorized request', 400,
    request('/api/challenge', 'POST', {}));

  const payload = {
    userId: 'DEMO_TEST01',
    embeddings: Array.from(
      { length: 5 },
      () => Array(128).fill(0.01)
    ),
    consent: true,
    passiveScore: 0.9,
  };

  await check('Demo enrollment', 201,
    request('/api/enroll', 'POST', payload));

  await check('Template overwrite blocked', 409,
    request('/api/enroll', 'POST', payload));

  await check('Authorized deletion', 204,
    request('/api/users/DEMO_TEST01', 'DELETE'));

  let limited = false;

  for (let i = 0; i < 125; i++) {
    const response = await request('/api/users');

    if (response.status === 429) {
      limited = true;
      break;
    }

    assert.equal(response.status, 403);
    await response.text();
  }

  assert.equal(limited, true);
  passed++;
  console.log('PASS: Rate limiting enforced');

  await check('Uppercase API rate limiting enforced', 429,
    request('/API/users'));

  console.log(`All ${passed} demo security tests passed.`);
} finally {
  server.kill();
}
