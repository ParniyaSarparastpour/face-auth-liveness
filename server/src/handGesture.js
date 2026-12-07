
import { HAND_CHALLENGE } from './config.js';

// Validate the structure and timing of hand samples.
export function isValidHandSamples(
  samples,
  config = HAND_CHALLENGE
) {
  if (
    !Array.isArray(samples) ||
    samples.length < 1 ||
    samples.length > 200
  ) {
    return false;
  }

  let previousTime = -1;

  for (const sample of samples) {
    if (!sample || typeof sample !== 'object') {
      return false;
    }

    const { t, hands, count, faceOk } = sample;

    if (
      !Number.isFinite(t) ||
      t < 0 ||
      t > config.responseMs ||
      t <= previousTime
    ) {
      return false;
    }

    if (
      !Number.isInteger(hands) ||
      hands < 0 ||
      hands > 2
    ) {
      return false;
    }

    if (
      count !== null &&
      (
        !Number.isInteger(count) ||
        count < 0 ||
        count > 5 * hands
      )
    ) {
      return false;
    }

    if (typeof faceOk !== 'boolean') {
      return false;
    }

    previousTime = t;
  }

  return true;
}

// Evaluate a hand gesture challenge.
export function analyzeHandGesture(
  samples,
  target,
  config = HAND_CHALLENGE
) {
  if (
    !Number.isInteger(target) ||
    target < config.minNumber ||
    target > config.maxNumber ||
    !isValidHandSamples(samples, config)
  ) {
    return {
      live: false,
      reason: 'invalid hand samples',
      score: 0,
      target,
      holdMs: 0,
      correctSamples: 0,
    };
  }

  let runStart = null;
  let previousTime = null;
  let runSamples = 0;

  let bestHoldMs = 0;
  let bestSamples = 0;
  let passed = false;

  for (const sample of samples) {
    const correct =
      sample.hands === 1 &&
      sample.count === target &&
      sample.faceOk;

    const gapTooLarge =
      previousTime !== null &&
      sample.t - previousTime >
        config.maxSampleGapMs;

    if (!correct) {
      runStart = null;
      runSamples = 0;
    } else {
      if (runStart === null || gapTooLarge) {
        runStart = sample.t;
        runSamples = 1;
      } else {
        runSamples++;
      }

      const holdMs = sample.t - runStart;

      if (holdMs > bestHoldMs) {
        bestHoldMs = holdMs;
      }

      bestSamples = Math.max(
        bestSamples,
        runSamples
      );

      if (
        holdMs >= config.holdMs &&
        runSamples >= config.minSamples
      ) {
        passed = true;
      }
    }

    previousTime = sample.t;
  }

  return {
    live: passed,
    reason: passed
      ? 'hand challenge passed'
      : 'hand challenge not satisfied',
    score: passed ? 1 : 0,
    target,
    holdMs: bestHoldMs,
    correctSamples: bestSamples,
  };
}
