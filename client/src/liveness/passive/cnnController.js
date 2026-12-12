import { CnnEvidence } from './cnnEvidence.js';
import { isValidFaceBox } from '../../detection/bbox.js';

export const CNN_THRESHOLD = 0.5;

export class CnnController {
  constructor() {
    this.evidence = new CnnEvidence();
    this.ready = false;
    this.predict = null;
    this.loadPromise = null;
  }

  load() {
    if (!this.loadPromise) {
      this.loadPromise = this.initialize().catch((error) => {
        this.ready = false;
        this.predict = null;
        this.loadPromise = null;
        this.evidence.invalidate();
        throw error;
      });
    }

    return this.loadPromise;
  }

  async initialize() {
    const {
      loadCnnModel,
      predictCnn,
    } = await import('./cnnModel.js');

    await loadCnnModel();

    this.predict = predictCnn;
    this.ready = true;
  }

  invalidate() {
    this.evidence.invalidate();
  }

  async offer(
    snapshot,
    bbox,
    qualityOk,
    frameId,
    capturedAt,
    onResult = null
  ) {
    if (
      qualityOk !== true ||
      !snapshot ||
      !isValidFaceBox(
        bbox,
        snapshot.width,
        snapshot.height
      )
    ) {
      this.invalidate();
      return false;
    }

    if (!this.ready || !this.predict) {
      return false;
    }

    const token = this.evidence.begin(
      frameId,
      capturedAt
    );

    if (!token) {
      return false;
    }

    try {
      const context = snapshot.getContext('2d');

      const frame = context.getImageData(
        0,
        0,
        snapshot.width,
        snapshot.height
      );

      const prediction = await this.predict(
        frame,
        { ...bbox }
      );

      const accepted = this.evidence.complete(
        token,
        prediction.score
      );

      if (!accepted) {
        return false;
      }

      const rollingScore = this.evidence.read();

      if (token.generation !== this.evidence.generation) {
        return false;
      }

      if (typeof onResult === 'function') {
        const result = Object.freeze({
          frameId: token.frameId,
          generation: token.generation,
          capturedAt: token.capturedAt,
          rawScore: prediction.score,
          rollingScore,
          preprocessMs: prediction.preprocessMs ?? null,
          inferenceMs: prediction.inferenceMs ?? null,
        });

        try {
          onResult(result);
        } catch (error) {
          this.invalidate();

          console.error(
            'CNN result callback failed:',
            error.message
          );

          return false;
        }
      }

      return true;
    } catch (error) {
      this.evidence.fail(token);

      console.error(
        'CNN inference failed:',
        error.message
      );

      return false;
    }
  }

  get value() {
    if (!this.ready) return null;

    return this.evidence.read();
  }

  get busy() {
    return this.evidence.busy;
  }
}
