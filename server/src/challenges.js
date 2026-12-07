
import { randomInt, randomUUID } from 'node:crypto';
import { CHALLENGE, HAND_CHALLENGE } from './config.js';

const open = new Map();

export const ACTIVE_METHODS = ['voice', 'hand'];

function randomDigits(count) {
  const digits = [];

  while (digits.length < count) {
    const d = randomInt(10);

    if (d !== digits.at(-1)) {
      digits.push(d);
    }
  }

  return digits.join('');
}

// Create a voice or hand challenge.
export function createChallenge(userId, method = 'voice') {
  if (!ACTIVE_METHODS.includes(method)) {
    throw new Error('Unsupported active method.');
  }

  const now = Date.now();

  // Remove expired challenges.
  for (const [id, c] of open) {
    if (c.expiresAt <= now) {
      open.delete(id);
    }
  }

  const challenge = {
    challengeId: randomUUID(),
    method,
    expiresAt: now + CHALLENGE.ttlMs,
  };

  if (method === 'voice') {
    challenge.digits = randomDigits(CHALLENGE.digits);
  } else {
    challenge.target = randomInt(
      HAND_CHALLENGE.minNumber,
      HAND_CHALLENGE.maxNumber + 1
    );
  }

  open.set(challenge.challengeId, {
    userId,
    ...challenge,
  });

  return challenge;
}

// Validate and consume a single-use challenge.
export function consumeChallenge(
  challengeId,
  userId,
  method
) {
  const c = open.get(challengeId);

  if (!c || c.userId !== userId) {
    return { error: 'unknown challenge' };
  }

  // Consume the challenge so it cannot be reused.
  open.delete(challengeId);

  if (c.expiresAt <= Date.now()) {
    return { error: 'challenge expired' };
  }

  if (c.method !== method) {
    return { error: 'challenge method mismatch' };
  }

  return {
    error: null,
    challenge: c,
  };
}

// Compatibility with the existing voice verification route.
export function useChallenge(challengeId, userId) {
  return consumeChallenge(
    challengeId,
    userId,
    'voice'
  ).error;
}
