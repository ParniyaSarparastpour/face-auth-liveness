import { FEATURE_NAMES } from './features.js';

const BASE = import.meta.env.BASE_URL;


export async function loadPassiveModel() {
  const response = await fetch(`${BASE}models/passive-liveness.json`);
  if (!response.ok) return null;
  const model = await response.json().catch(() => null);
  if (!model || model.featureNames.join() !== FEATURE_NAMES.join()) {
    console.warn('Passive liveness model is missing or does not match the features.');
    return null;
  }
  return model;
}



export function predictLiveness(model, features) {
  let z = model.intercept;
  for (let i = 0; i < features.length; i++) {
    z += model.coef[i] * ((features[i] - model.mean[i]) / model.scale[i]);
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
    if (this.values.length > this.size) this.values.shift();
    return this.value;
  }

  get value() {
    if (this.values.length === 0) return null;
    return this.values.reduce((a, b) => a + b, 0) / this.values.length;
  }

  clear() {
    this.values = [];
  }
}