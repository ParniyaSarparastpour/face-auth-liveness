import { FEATURE_NAMES } from './features.js';

import {
  validateRandomForest,
  predictRandomForest,
} from './randomForest.js';

const BASE = import.meta.env.BASE_URL;


function validateLogisticRegression(model) {
  const n = FEATURE_NAMES.length;

  return (
    Number.isFinite(model.intercept) &&
    ['coef', 'mean', 'scale'].every((key) =>
      Array.isArray(model[key]) &&
      model[key].length === n &&
      model[key].every(Number.isFinite)
    ) &&
    model.scale.every((value) => value > 0)
  );
}


export async function loadPassiveModel() {
  const response = await fetch(
    `${BASE}models/passive-liveness.json`
  );

  if (!response.ok) return null;

  const model = await response.json().catch(() => null);

  if (
    !model ||
    !Array.isArray(model.featureNames) ||
    model.featureNames.length !== FEATURE_NAMES.length ||
    !model.featureNames.every(
      (name, i) => name === FEATURE_NAMES[i]
    )
  ) {
    console.warn(
      'Passive liveness model is missing or does not match the features.'
    );
    return null;
  }

  const modelType = model.modelType ?? 'logistic_regression';

  const valid =
    modelType === 'random_forest'
      ? validateRandomForest(model, FEATURE_NAMES.length)
      : modelType === 'logistic_regression'
        ? validateLogisticRegression(model)
        : false;

  if (!valid) {
    console.warn('Invalid passive liveness model.');
    return null;
  }

  console.info('Passive liveness model loaded:', modelType);

  return model;
}


export function predictLiveness(model, features) {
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


export class RollingMean {
  constructor(size = 10) {
    this.size = size;
    this.values = [];
  }

  push(value) {
    this.values.push(value);

    if (this.values.length > this.size) {
      this.values.shift();
    }

    return this.value;
  }

  get value() {
    if (this.values.length < this.size) return null;

    return this.values.reduce(
      (a, b) => a + b, 0
    ) / this.values.length;
  }

  clear() {
    this.values = [];
  }
}
