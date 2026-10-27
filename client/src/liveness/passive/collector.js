export class FeatureCollector {
  constructor() {
    this.recordings = [];
    this.current = null;
  }

  get active() {
    return this.current !== null;
  }

  start(label, { count = 60, gapMs = 100, onProgress = () => {} } = {}) {
    return new Promise((resolve) => {
      this.current = {
        id: this.recordings.length + 1,
        label,
        count,
        gapMs,
        onProgress,
        resolve,
        samples: [],
        lastTime: 0,
        createdAt: new Date().toISOString(),
      };
      onProgress(0, count);
    });
  }

  offer(features, qualityOk) {
    const rec = this.current;
    if (!rec || !qualityOk) return;
    const now = performance.now();
    if (now - rec.lastTime < rec.gapMs) return;
    rec.lastTime = now;
    rec.samples.push(features);
    rec.onProgress(rec.samples.length, rec.count);
    if (rec.samples.length >= rec.count) {
      const { id, label, samples, createdAt } = rec;
      this.recordings.push({ id, label, createdAt, samples });
      this.current = null;
      rec.resolve(this.recordings.length);
    }
  }

  toJSON(featureNames) {
    return { featureNames, recordings: this.recordings };
  }
}