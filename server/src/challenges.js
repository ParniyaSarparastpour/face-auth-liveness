import { randomInt, randomUUID } from 'node:crypto';
import { CHALLENGE } from './config.js';


const open = new Map();

function randomDigits(count) {
  const digits = [];
  while (digits.length < count) {
    const d = randomInt(10); 
    if (d !== digits.at(-1)) digits.push(d);
  }
  return digits.join('');
}

export function createChallenge(userId) {
  const now = Date.now();
  for (const [id, c] of open) if (c.expiresAt < now) open.delete(id);

  const challenge = {
    challengeId: randomUUID(),
    digits: randomDigits(CHALLENGE.digits),
    expiresAt: now + CHALLENGE.ttlMs,
  };
  open.set(challenge.challengeId, { userId, ...challenge });
  return challenge;
}


export function useChallenge(challengeId, userId) {
  const c = open.get(challengeId);
  open.delete(challengeId);
  if (!c || c.userId !== userId) return 'unknown challenge';
  if (c.expiresAt < Date.now()) return 'challenge expired';
  return null;
}