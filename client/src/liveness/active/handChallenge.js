import { t, localDigits } from '../../i18n.js';
// Client-side hand challenge recording settings.
export const HAND_RESPONSE_MS = 5000;

const MAX_SAMPLES = 200;
const MIN_SAMPLE_INTERVAL_MS = 30;

export class HandChallengeRecorder {
  constructor() {
    this.cancel();
  }

  get recording() {
    return this._recording;
  }

  start(now = performance.now()) {
    this.cancel();

    this.startedAt = now;
    this._recording = true;
  }

  offer(now, hands, count, faceOk, faceCount) {
    if (!this._recording) return;

    const t = now - this.startedAt;

    if (t < 0 || t > HAND_RESPONSE_MS) {
      return;
    }

    // Remember if the face disappears or another face appears.
    if (faceCount !== 1) {
      this.faceLost = true;
    }

    const previous = this.samples.at(-1);

    // Keep the number of submitted samples bounded.
    if (
      previous &&
      t - previous.t < MIN_SAMPLE_INTERVAL_MS
    ) {
      return;
    }

    if (this.samples.length >= MAX_SAMPLES) {
      this.fail(new Error('Too many hand samples.'));
      return;
    }

    this.samples.push({
      t,
      hands,
      count,
      faceOk: faceOk === true,
    });
  }

  fail(error) {
    this.error = error;
    this._recording = false;
  }

  finish() {
    const error = this.error;

    const result = {
      samples: this.samples.slice(),
      faceLost: this.faceLost,
    };

    this.cancel();

    if (error) throw error;

    if (result.samples.length === 0) {
      throw new Error('No hand samples recorded.');
    }

    return result;
  }

  cancel() {
    this._recording = false;
    this.startedAt = 0;
    this.samples = [];
    this.faceLost = false;
    this.error = null;
  }
}


const HAND_READY_MS = 1000;

const sleep = (ms) =>
  new Promise((resolve) => setTimeout(resolve, ms));

export async function runHandChallenge(
  challenge,
  recorder,
  display
) {
  if (
    challenge.method !== 'hand' ||
    !Number.isInteger(challenge.target) ||
    challenge.target < 1 ||
    challenge.target > 5
  ) {
    throw new Error('Invalid hand challenge.');
  }

  try {
    display.show(t('ch.handReady'));

    await sleep(HAND_READY_MS);

    const startedAt = performance.now();

    recorder.start(startedAt);

    const deadline =
      startedAt + HAND_RESPONSE_MS;

    while (performance.now() < deadline) {
      const remaining =
        deadline - performance.now();

      display.show(
        t('ch.handShow', {
          n: localDigits(challenge.target),
          s: localDigits(
            Math.ceil(remaining / 1000)
          ),
        }),
        'hand'
      );

      if (!recorder.recording) {
        break;
      }

      await sleep(
        Math.min(100, Math.max(0, remaining))
      );
    }

    return recorder.finish();

  } finally {
    recorder.cancel();
    display.hide();
  }
}
