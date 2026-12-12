export class EmbeddingSampler {
  constructor(embed) {
    this.embed = embed;
    this.job = null;
  }


  collect(count, { gapMs = 300, timeoutMs = 20000, onProgress = () => {} } = {}) {
    if (this.job) return Promise.reject(new Error('Already capturing.'));
    return new Promise((resolve, reject) => {
      this.job = {
        count,
        gapMs,
        onProgress,
        resolve,
        reject,
        embeddings: [],
        lastSampleTime: 0,
        busy: false,
        timer: setTimeout(
          () => this.finish(Object.assign(new Error('Timed out.'), { code: 'timeout' })),
          timeoutMs,
        ),
      };
      onProgress(0, count);
    });
  }


  async offer(
    canvas,
    qualityOk,
    passiveEvidence = null,
    isEvidenceCurrent = null
  ) {
    const job = this.job;
    if (!job || !qualityOk || job.busy) return;
    const now = performance.now();
    if (now - job.lastSampleTime < job.gapMs) return;

    job.busy = true;
    job.lastSampleTime = now;
    try {

      const evidence = Number.isFinite(passiveEvidence) &&
        passiveEvidence >= 0 &&
        passiveEvidence <= 1
        ? passiveEvidence
        : null;

      const embedding = await this.embed(copyCanvas(canvas));
      if (this.job !== job) return; // timed out meanwhile
      const requiresCurrentEvidence =
        typeof isEvidenceCurrent === 'function';

      const finalEvidence =
        !requiresCurrentEvidence ||
        isEvidenceCurrent() === true
          ? evidence
          : null;

      if (
        requiresCurrentEvidence &&
        finalEvidence === null
      ) {
        return;
      }

      job.embeddings.push(embedding);
      job.onProgress(
        job.embeddings.length,
        job.count,
        finalEvidence
      );
      if (job.embeddings.length >= job.count) this.finish(null, job.embeddings);
    } catch (error) {
      if (this.job === job) this.finish(error);
    } finally {
      job.busy = false;
    }
  }

  finish(error, result) {
    const job = this.job;
    clearTimeout(job.timer);
    this.job = null;
    if (error) job.reject(error);
    else job.resolve(result);
  }
}

function copyCanvas(source) {
  const copy = document.createElement('canvas');
  copy.width = source.width;
  copy.height = source.height;
  copy.getContext('2d').drawImage(source, 0, 0);
  return copy;
}