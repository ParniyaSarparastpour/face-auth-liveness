
import {
  MATCH_THRESHOLD,
  LIVENESS_THRESHOLD,
  LIP_SYNC,
  FUSION,
} from './config.js';

const clamp01 = (x) =>
  Math.min(1, Math.max(0, x));

function aroundThreshold(value, threshold, low, high) {
  if (value <= threshold) {
    return clamp01(
      (0.5 * (value - low)) /
      (threshold - low)
    );
  }

  return clamp01(
    0.5 +
    (0.5 * (value - threshold)) /
    (high - threshold)
  );
}

function activeLayerScore(method, lipSync, handGesture) {
  if (method === 'hand') {
    return handGesture?.live === true ? 1 : 0;
  }

  if (method !== 'voice' || !lipSync) {
    return 0;
  }

  if (
    lipSync.reason === 'no speech detected' ||
    lipSync.reason === 'lips are not moving' ||
    !Number.isFinite(lipSync.correlation)
  ) {
    return 0;
  }

  return aroundThreshold(
    lipSync.correlation,
    LIP_SYNC.minCorrelation,
    0,
    1
  );
}

export function layerScores({
  distance,
  passiveScore,
  method = 'voice',
  lipSync,
  handGesture,
}) {
  return {
    face: aroundThreshold(
      -distance,
      -MATCH_THRESHOLD,
      -2 * MATCH_THRESHOLD,
      0
    ),

    passive: passiveScore === null
      ? 0
      : aroundThreshold(
          passiveScore,
          LIVENESS_THRESHOLD,
          0,
          1
        ),

    active: activeLayerScore(
      method,
      lipSync,
      handGesture
    ),
  };
}

export function decide(inputs, policy = FUSION) {
  const scores = layerScores(inputs);

  const weightSum = Object.values(policy.weights)
    .reduce((a, b) => a + b, 0);

  const fused =
    Object.entries(policy.weights)
      .reduce(
        (sum, [layer, w]) =>
          sum + w * scores[layer],
        0
      ) / weightSum;

  const acceptedAnd =
    scores.face >= 0.5 &&
    scores.passive >= 0.5 &&
    scores.active >= 0.5;

  const handRequirement =
    inputs.method !== 'hand' ||
    inputs.handGesture?.live === true;

  const acceptedWeighted =
    fused >= policy.threshold &&
    Math.min(...Object.values(scores)) >= policy.veto &&
    handRequirement;

  let failedStage = null;

  if (scores.passive < 0.5) {
    failedStage = 'passive';
  } else if (scores.active < 0.5) {
    failedStage = 'active';
  } else if (scores.face < 0.5) {
    failedStage = 'match';
  }

  return {
    mode: policy.mode,

    accepted: policy.mode === 'weighted'
      ? acceptedWeighted
      : acceptedAnd,

    acceptedAnd,
    acceptedWeighted,
    scores,
    fused,
    failedStage,
  };
}
