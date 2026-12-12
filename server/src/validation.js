import { EMBEDDING_SIZE } from './config.js';
import { ACTIVE_METHODS } from './challenges.js';
import { isValidHandSamples } from './handGesture.js';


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

export function isValidActiveMethod(method) {
  return ACTIVE_METHODS.includes(method);
}


export function isValidActive(active, { stepMs, bins }) {
  if (
    !active ||
    typeof active !== 'object' ||
    Array.isArray(active)
  ) {
    return false;
  }

  const method = active.method === undefined
    ? 'voice'
    : active.method;

  if (!isValidActiveMethod(method)) {
    return false;
  }

  if (
    typeof active.challengeId !== 'string' ||
    active.challengeId.length === 0 ||
    active.challengeId.length > 64
  ) {
    return false;
  }

  // Hand gesture challenge.
  if (method === 'hand') {
    return isValidHandSamples(active.samples);
  }

  // Existing voice challenge.
  const {
    stepMs: step,
    revealIndex,
    mouth,
    audio,
  } = active;

  const isNumberList = (list, max) =>
    Array.isArray(list) &&
    list.length >= bins.min &&
    list.length <= bins.max &&
    list.every(
      (x) =>
        Number.isFinite(x) &&
        x >= 0 &&
        x <= max
    );

  return (
    step === stepMs &&
    isNumberList(mouth, 2) &&
    isNumberList(audio, 1) &&
    audio.length === mouth.length &&
    Number.isInteger(revealIndex) &&
    revealIndex >= 5 &&
    revealIndex <= mouth.length - 20
  );
}



export const ATTEMPT_TYPES = [
  'genuine', 'impostor', 'print', 'screen', 'replay', 'photo-audio', 'lips-only', 'other-voice', 'other',
];

export function isValidEvaluation(evaluation) {
  if (evaluation === undefined || evaluation === null) return true;
  if (typeof evaluation !== 'object') return false;
  const { participant, session, condition, attemptType, notes = '', timings = {} } = evaluation;
  const shortText = (s, max = 32) => typeof s === 'string' && s.length <= max;
  return (
    shortText(participant) &&
    shortText(session) &&
    shortText(condition) &&
    ATTEMPT_TYPES.includes(attemptType) &&
    shortText(notes, 200) &&
    timings !== null &&
    typeof timings === 'object' &&
    !Array.isArray(timings) &&
    Object.keys(timings).length <= 20 &&
    Object.values(timings).every((v) => Number.isFinite(v) && v >= 0)
  );
}