export const CNN_EVIDENCE_CONFIG = Object.freeze({
  intervalMs: 250,
  windowSize: 3,
  maxAgeMs: 1200,
  maxGapMs: 500,
});

export class CnnEvidence {
  constructor(config = {}) {
    this.config = {
      ...CNN_EVIDENCE_CONFIG,
      ...config,
    };

    const {
      intervalMs,
      windowSize,
      maxAgeMs,
      maxGapMs,
    } = this.config;

    if (
      !Number.isInteger(windowSize) ||
      windowSize < 1 ||
      ![intervalMs, maxAgeMs, maxGapMs]
        .every((v) => Number.isFinite(v) && v > 0) ||
      maxGapMs < intervalMs ||
      maxAgeMs <= (windowSize - 1) * intervalMs
    ) {
      throw new Error('Invalid CNN evidence configuration.');
    }

    this.generation = 0;
    this.samples = [];
    this.pending = null;
    this.lastRun = -Infinity;
    this.lastFrameId = -1;
  }

  get busy() {
    return this.pending !== null;
  }

  invalidate() {
    this.generation++;
    this.samples = [];
  }

  prune(now = performance.now()) {
    if (!Number.isFinite(now)) {
      this.invalidate();
      return;
    }

    const latest = this.samples.at(-1);

    if (
      latest &&
      (
        now < latest.capturedAt ||
        now - latest.capturedAt > this.config.maxGapMs
      )
    ) {
      this.invalidate();
      return;
    }

    this.samples = this.samples.filter((sample) =>
      now >= sample.capturedAt &&
      now - sample.capturedAt <= this.config.maxAgeMs
    );
  }

  begin(frameId, capturedAt, now = performance.now()) {
    this.prune(now);

    if (
      !Number.isInteger(frameId) ||
      frameId < 0 ||
      !Number.isFinite(capturedAt) ||
      !Number.isFinite(now) ||
      capturedAt > now ||
      now - capturedAt > this.config.maxGapMs ||
      frameId <= this.lastFrameId ||
      this.busy ||
      now - this.lastRun < this.config.intervalMs
    ) {
      return null;
    }

    const token = Object.freeze({
      generation: this.generation,
      frameId,
      capturedAt,
    });

    this.pending = token;
    this.lastRun = now;
    this.lastFrameId = frameId;

    return token;
  }

  complete(token, score, now = performance.now()) {
    if (!token || this.pending !== token) {
      return false;
    }

    this.pending = null;

    if (token.generation !== this.generation) {
      return false;
    }

    if (
      !Number.isFinite(score) ||
      score < 0 ||
      score > 1 ||
      !Number.isFinite(now) ||
      now < token.capturedAt ||
      now - token.capturedAt > this.config.maxGapMs
    ) {
      this.invalidate();
      return false;
    }

    this.prune(now);

    if (token.generation !== this.generation) {
      return false;
    }

    const previous = this.samples.at(-1);

    if (
      previous &&
      (
        token.capturedAt <= previous.capturedAt ||
        token.capturedAt - previous.capturedAt >
          this.config.maxGapMs
      )
    ) {
      this.invalidate();
      return false;
    }

    this.samples.push(Object.freeze({
      frameId: token.frameId,
      capturedAt: token.capturedAt,
      score,
    }));

    while (
      this.samples.length > this.config.windowSize
    ) {
      this.samples.shift();
    }

    return true;
  }

  fail(token) {
    if (!token || this.pending !== token) {
      return false;
    }

    this.pending = null;

    if (token.generation === this.generation) {
      this.invalidate();
    }

    return true;
  }

  read(now = performance.now()) {
    this.prune(now);

    if (
      this.samples.length < this.config.windowSize
    ) {
      return null;
    }

    return this.samples.reduce(
      (sum, sample) => sum + sample.score,
      0
    ) / this.samples.length;
  }

  get value() {
    return this.read();
  }
}
