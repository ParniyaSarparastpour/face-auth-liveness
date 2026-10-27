import { EMBEDDING_SIZE } from './config.js';


const USER_ID = /^[a-zA-Z0-9._-]{3,32}$/;

export function isValidUserId(userId) {
  return typeof userId === 'string' && USER_ID.test(userId);
}


export function isValidEmbeddingList(list, { min, max }) {
  return (
    Array.isArray(list) &&
    list.length >= min &&
    list.length <= max &&
    list.every(
      (v) => Array.isArray(v) && v.length === EMBEDDING_SIZE && v.every((x) => Number.isFinite(x)),
    )
  );
}

export function isValidScore(score) {
  return score === null || (Number.isFinite(score) && score >= 0 && score <= 1);
}

export function isValidActive(active, { stepMs, bins }) {
  if (!active || typeof active !== 'object') return false;
  const { challengeId, stepMs: step, revealIndex, mouth, audio } = active;
  const isNumberList = (list, max) =>
    Array.isArray(list) &&
    list.length >= bins.min &&
    list.length <= bins.max &&
    list.every((x) => Number.isFinite(x) && x >= 0 && x <= max);
  return (
    typeof challengeId === 'string' &&
    step === stepMs &&
    isNumberList(mouth, 2) &&
    isNumberList(audio, 1) &&
    audio.length === mouth.length &&
    Number.isInteger(revealIndex) &&
    revealIndex >= 5 &&
    revealIndex <= mouth.length - 20
  );
}