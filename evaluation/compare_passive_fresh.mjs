import fs from 'node:fs';
import path from 'node:path';

import {
  validateRandomForest,
  predictRandomForest,
} from '../client/src/liveness/passive/randomForest.js';

const root = process.cwd();
const THRESHOLD = 0.5;
const WINDOW = 10;

function readJson(filename) {
  return JSON.parse(
    fs.readFileSync(filename, 'utf8')
      .replace(/^\uFEFF/, '')
  );
}

const data = readJson(
  'evaluation/data/liveness-test/DEV01-test.json'
);

const models = [
  [
    'Beta 1',
    path.join(
      process.env.LOCALAPPDATA,
      'face-auth-backups',
      'passive-beta1',
      'passive-liveness.json'
    ),
  ],
  [
    'Candidate 1',
    'evaluation/data/liveness-pilot/passive-candidate.json',
  ],
  [
    'Candidate 2',
    'evaluation/data/liveness-multi/passive-candidate-2-rf.json',
  ],
  [
    'Candidate 3A',
    'evaluation/data/liveness-multi/passive-candidate-3a-lr.json',
  ],
  [
    'Candidate 3B',
    'evaluation/data/liveness-multi/passive-candidate-3b-rf.json',
  ],
];

function validateModel(model) {
  if (
    !Array.isArray(model.featureNames) ||
    model.featureNames.length !== 22 ||
    !model.featureNames.every(
      (name, i) => name === data.featureNames[i]
    ) ||
    model.threshold !== THRESHOLD
  ) {
    return false;
  }

  if (model.modelType === 'random_forest') {
    return validateRandomForest(model, 22);
  }

  if (
    model.modelType !== undefined &&
    model.modelType !== 'logistic_regression'
  ) {
    return false;
  }

  return (
    Number.isFinite(model.intercept) &&
    ['coef', 'mean', 'scale'].every((key) =>
      Array.isArray(model[key]) &&
      model[key].length === 22 &&
      model[key].every(Number.isFinite)
    ) &&
    model.scale.every((v) => v > 0)
  );
}

function predict(model, features) {
  if (model.modelType === 'random_forest') {
    return predictRandomForest(model, features);
  }

  let z = model.intercept;

  for (let i = 0; i < features.length; i++) {
    z += model.coef[i] *
      ((features[i] - model.mean[i]) / model.scale[i]);
  }

  return 1 / (1 + Math.exp(-z));
}

function rollingMinimum(scores) {
  let minimum = Infinity;

  for (
    let i = 0;
    i <= scores.length - WINDOW;
    i++
  ) {
    const average = scores
      .slice(i, i + WINDOW)
      .reduce((a, b) => a + b, 0) / WINDOW;

    minimum = Math.min(minimum, average);
  }

  return minimum;
}

function condition(rec) {
  if (rec.label !== 'real') {
    return rec.label;
  }

  if (rec.id <= 5) return 'normal';
  if (rec.id <= 10) return 'changed_angle';
  if (rec.id <= 15) return 'low_light';

  return 'bright_light';
}

function percent(v) {
  return (v * 100).toFixed(2) + '%';
}

const results = [];

for (const [name, filename] of models) {
  const model = readJson(filename);

  if (!validateModel(model)) {
    throw new Error(`Invalid model: ${name}`);
  }

  const frames = {};
  const recordings = {};
  const conditions = {};
  const details = [];

  for (const kind of ['real', 'screen', 'print']) {
    frames[kind] = { total: 0, errors: 0 };
    recordings[kind] = { total: 0, errors: 0 };
  }

  let predictionMs = 0;

  for (const rec of data.recordings) {
    const kind = rec.label;
    const expectedLive = kind === 'real';

    const start = performance.now();

    const scores = rec.samples.map(
      (sample) => predict(model, sample)
    );

    predictionMs += performance.now() - start;

    if (!scores.every(
      (s) => Number.isFinite(s) && s >= 0 && s <= 1
    )) {
      throw new Error(`Invalid prediction: ${name}`);
    }

    for (const score of scores) {
      frames[kind].total++;

      if ((score >= THRESHOLD) !== expectedLive) {
        frames[kind].errors++;
      }
    }

    const minimum = rollingMinimum(scores);
    const live = minimum >= THRESHOLD;
    const error = Number(live !== expectedLive);
    const group = condition(rec);

    recordings[kind].total++;
    recordings[kind].errors += error;

    conditions[group] ??= { total: 0, errors: 0 };
    conditions[group].total++;
    conditions[group].errors += error;

    details.push({
      id: rec.id,
      label: kind,
      condition: group,
      mean: scores.reduce((a, b) => a + b, 0)
        / scores.length,
      minRolling: minimum,
      live,
      error,
    });
  }

  const bpcer =
    frames.real.errors / frames.real.total;

  const print =
    frames.print.errors / frames.print.total;

  const screen =
    frames.screen.errors / frames.screen.total;

  const acer =
    (bpcer + Math.max(print, screen)) / 2;

  const recordingBpcer =
    recordings.real.errors / recordings.real.total;

  const recordingPrint =
    recordings.print.errors / recordings.print.total;

  const recordingScreen =
    recordings.screen.errors / recordings.screen.total;

  const recordingAcer = (
    recordingBpcer +
    Math.max(recordingPrint, recordingScreen)
  ) / 2;

  console.log('\n' + '='.repeat(60));
  console.log(name);
  console.log(
    'Algorithm:',
    model.modelType ?? 'logistic_regression'
  );

  console.log('\nFrame-level metrics:');
  console.log('BPCER:', percent(bpcer));
  console.log('APCER Print:', percent(print));
  console.log('APCER Screen:', percent(screen));
  console.log('ACER (max):', percent(acer));

  for (const [kind, r] of Object.entries(frames)) {
    console.log(`  ${kind}: ${r.errors}/${r.total} errors`);
  }

  console.log('\nRecording-level diagnostic:');

  for (const [kind, r] of Object.entries(recordings)) {
    console.log(`  ${kind}: ${r.errors}/${r.total} errors`);
  }

  console.log('Recording ACER:', percent(recordingAcer));

  console.log('\nCondition errors:');

  for (const [group, r] of Object.entries(conditions)) {
    console.log(`  ${group}: ${r.errors}/${r.total}`);
  }

  console.log(
    '\nMean prediction time:',
    (predictionMs / 2400).toFixed(4),
    'ms'
  );

  console.log(
    'Failed recording IDs:',
    details
      .filter((r) => r.error)
      .map((r) => r.id)
      .join(', ') || 'None'
  );

  results.push({
    name,
    bpcer,
    print,
    screen,
    acer,
    recordingAcer,
    frames,
    recordings,
    conditions,
    predictionMs,
    details,
  });
}

console.log('\n' + '='.repeat(60));
console.log('FINAL MODEL COMPARISON');

for (const r of [...results].sort(
  (a, b) => a.recordingAcer - b.recordingAcer
)) {
  console.log(
    `${r.name.padEnd(15)} ` +
    `Frame ACER=${percent(r.acer)} | ` +
    `Recording ACER=${percent(r.recordingAcer)} | ` +
    `Real errors=${r.recordings.real.errors}/20 | ` +
    `Print errors=${r.recordings.print.errors}/10 | ` +
    `Screen errors=${r.recordings.screen.errors}/10`
  );
}

const output = path.join(
  root,
  'evaluation/data/liveness-test/model-comparison.json'
);

fs.writeFileSync(
  output,
  JSON.stringify(results, null, 2),
  'utf8'
);

console.log('\nResults saved:', output);
console.log('Model comparison: PASS');
console.log('No active model files changed.');
