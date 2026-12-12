import fs from 'node:fs';

import {
  validateRandomForest,
  predictRandomForest,
} from '../client/src/liveness/passive/randomForest.js';

const dataDir = new URL(
  './data/liveness-multi/',
  import.meta.url
);

const model = JSON.parse(
  fs.readFileSync(
    new URL('passive-candidate-2-rf.json', dataDir),
    'utf8'
  )
);

const reference = JSON.parse(
  fs.readFileSync(
    new URL('rf-parity-reference.json', dataDir),
    'utf8'
  )
);

if (!validateRandomForest(model, 22)) {
  throw new Error('Invalid Random Forest model.');
}

if (
  reference.featureNames.join() !==
  model.featureNames.join()
) {
  throw new Error('Feature names mismatch.');
}

if (
  reference.features.length !== 10200 ||
  reference.expectedScores.length !==
    reference.features.length
) {
  throw new Error('Invalid reference sample count.');
}

let maxError = 0;
let agreement = 0;

const start = performance.now();

for (let i = 0; i < reference.features.length; i++) {
  const actual = predictRandomForest(
    model,
    reference.features[i]
  );

  const expected = reference.expectedScores[i];

  if (
    !Number.isFinite(actual) ||
    actual < 0 ||
    actual > 1 ||
    !Number.isFinite(expected)
  ) {
    throw new Error('Invalid prediction score.');
  }

  const error = Math.abs(actual - expected);

  maxError = Math.max(maxError, error);

  if ((actual >= 0.5) === (expected >= 0.5)) {
    agreement++;
  }
}

const elapsed = performance.now() - start;
const count = reference.features.length;

console.log('JAVASCRIPT RANDOM FOREST PARITY TEST');
console.log('Model validation: PASS');
console.log('Samples checked:', count);
console.log('Maximum score difference:', maxError);
console.log('Decision agreement:', `${agreement}/${count}`);
console.log('Total prediction time:', elapsed.toFixed(2), 'ms');

console.log(
  'Mean prediction time:',
  (elapsed / count).toFixed(4),
  'ms'
);

if (maxError >= 1e-10 || agreement !== count) {
  throw new Error('JavaScript parity test failed.');
}

console.log('JavaScript parity: PASS');
