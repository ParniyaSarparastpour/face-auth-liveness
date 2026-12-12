import { createHash, timingSafeEqual } from 'node:crypto';

export const DEMO_MODE = process.env.DEMO_MODE === 'true';

export const DEMO_ORIGIN = process.env.DEMO_ORIGIN ?? '';

const password = process.env.DEMO_PASSWORD ?? '';

if (DEMO_MODE) {
  if (password.length < 16) {
    throw new Error('DEMO_PASSWORD must contain at least 16 characters.');
  }

  if (!DEMO_ORIGIN) {
    throw new Error('DEMO_ORIGIN is required.');
  }

  const url = new URL(DEMO_ORIGIN);

  if (url.origin !== DEMO_ORIGIN) {
    throw new Error('DEMO_ORIGIN must be an exact origin.');
  }

  if (
    url.protocol !== 'https:' &&
    !['localhost', '127.0.0.1'].includes(url.hostname)
  ) {
    throw new Error('HTTPS is required for remote demos.');
  }
}

const digest = (value) =>
  createHash('sha256').update(value).digest();

const expected = digest(`demo:${password}`);

let windowStart = Date.now();
let requests = 0;

export function protectDemo(req, res, next) {
  if (!DEMO_MODE) return next();

  res.setHeader('Cache-Control', 'no-store');

  const authorization = req.get('Authorization') ?? '';

  const supplied = authorization.startsWith('Basic ')
    ? Buffer.from(authorization.slice(6), 'base64').toString('utf8')
    : '';

  if (!timingSafeEqual(digest(supplied), expected)) {
    res.setHeader(
      'WWW-Authenticate',
      'Basic realm="Face Auth Demo", charset="UTF-8"'
    );

    return res.status(401).end();
  }

  if (!req.path.toLowerCase().startsWith('/api/')) {
    return next();
  }

  const now = Date.now();

  if (now - windowStart >= 60000) {
    windowStart = now;
    requests = 0;
  }

  requests++;

  if (requests > 120) {
    res.setHeader('Retry-After', '60');

    return res.status(429).json({
      code: 'rate_limited',
      error: 'Too many requests.',
    });
  }

  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    if (req.get('Origin') !== DEMO_ORIGIN) {
      return res.status(403).json({
        code: 'forbidden',
        error: 'Invalid request origin.',
      });
    }
  }

  next();
}