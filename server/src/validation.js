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