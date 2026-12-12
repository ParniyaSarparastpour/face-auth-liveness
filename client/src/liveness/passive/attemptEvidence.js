export class AttemptEvidence {
  constructor(generation, diagnostics = false) {
    if (
      !Number.isSafeInteger(generation) ||
      generation < 0
    ) {
      throw new Error('Invalid evidence generation.');
    }

    this.generation = generation;
    this.invalidated = false;
    this.closed = false;
    this.minimum = null;
    this.sampleCount = 0;
    this.lastFrameId = -1;
    this.diagnostics = diagnostics === true;
    this.startedAt = performance.now();
    this.trace = [];
    this.invalidReason = null;
  }

  invalidate(reason = 'unspecified') {
    if (!this.invalidated) {
      this.invalidReason = reason;
    }

    this.invalidated = true;
  }

  observe({
    generation,
    frameId,
    score,
    raw = null,
    rolling = null,
    capturedAt = null,
    phase = 'unknown',
  } = {}) {
    if (this.closed || this.invalidated) {
      return false;
    }

    if (
      generation !== this.generation ||
      !Number.isSafeInteger(frameId) ||
      frameId < 0 ||
      !Number.isFinite(score) ||
      score < 0 ||
      score > 1
    ) {
      this.invalidate();
      return false;
    }

    if (frameId <= this.lastFrameId) {
      return false;
    }

    this.lastFrameId = frameId;

    this.minimum =
      this.minimum === null
        ? score
        : Math.min(this.minimum, score);

    this.sampleCount++;

    if (this.diagnostics) {
      this.trace.push({
        frameId,
        elapsedMs: Number.isFinite(capturedAt)
          ? capturedAt - this.startedAt
          : null,
        phase,
        raw,
        rolling,
        score,
      });
    }

    return true;
  }

  get value() {
    if (
      this.invalidated ||
      this.sampleCount === 0
    ) {
      return null;
    }

    return this.minimum;
  }

  finish() {
    this.closed = true;

    if (this.diagnostics) {
      const rolling = this.trace.map(
        (sample) => sample.rolling
      );

      const complete =
        !this.invalidated &&
        rolling.length === this.sampleCount &&
        rolling.length > 0 &&
        rolling.every(
          (score) =>
            Number.isFinite(score) &&
            score >= 0 &&
            score <= 1
        );

      const rollingMinimum = complete
        ? Math.min(...rolling)
        : null;

      console.info(
        'CNN_AGGREGATION:',
        JSON.stringify({
          sampleCount: this.sampleCount,
          invalidated: this.invalidated,
          currentScore: this.value,
          rollingMinimum,
          currentPass:
            this.value !== null &&
            this.value >= 0.5,
          rollingPass:
            rollingMinimum !== null &&
            rollingMinimum >= 0.5,
        })
      );

      console.info(
        'CNN_ATTEMPT_TRACE:',
        JSON.stringify({
          generation: this.generation,
          invalidated: this.invalidated,
          invalidReason: this.invalidReason,
          sampleCount: this.sampleCount,
          minimum: this.minimum,
          finalScore: this.value,
          durationMs: performance.now() - this.startedAt,
          samples: this.trace,
        })
      );
    }

    return this.value;
  }
}
