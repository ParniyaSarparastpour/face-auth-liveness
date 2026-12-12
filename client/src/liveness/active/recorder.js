import { voiceDiagnostics } from './diagnostics.js';

export class ActiveRecorder {
  constructor() {
    this.active = false;
  }

  start() {
    this.active = true;
    this.startTime = performance.now();
    this.revealTime = null;
    this.mouth = []; 
    this.audio = [];
    this.faceLost = false;
  }


  reveal() {
    this.revealTime = performance.now();
  }

  offerMouth(time, value) {
    if (this.active) this.mouth.push([time, value]);
  }

  offerAudio(time, rms) {
    if (this.active && time >= this.startTime) this.audio.push([time, rms]);
  }


  faceMissing() {
    if (this.active) this.faceLost = true;
  }


  stop(stepMs = 50) {
    this.active = false;
    const bins = Math.floor((performance.now() - this.startTime) / stepMs);
    const times = Array.from({ length: bins }, (_, i) => this.startTime + (i + 0.5) * stepMs);
    if (new URLSearchParams(location.search).has('eval')) {
      const report = voiceDiagnostics({
        mouth: this.mouth,
        audio: this.audio,
        startTime: this.startTime,
        revealTime: this.revealTime,
        stepMs,
        bins,
        faceLost: this.faceLost,
      });

      console.info(
        'Voice diagnostics:',
        JSON.stringify(report)
      );
    }

    return {
      stepMs,
      revealIndex: Math.round(((this.revealTime ?? this.startTime) - this.startTime) / stepMs),
      mouth: interpolate(this.mouth, times).map((v) => Math.min(v, 2)),
      audio: binMeans(this.audio, this.startTime, stepMs, bins),
      faceLost: this.faceLost || this.mouth.length === 0,
    };
  }
}


function interpolate(points, times) {
  if (points.length === 0) return times.map(() => 0);
  let j = 0;
  return times.map((t) => {
    while (j < points.length - 2 && points[j + 1][0] < t) j++;
    const [t0, v0] = points[j];
    const [t1, v1] = points[Math.min(j + 1, points.length - 1)];
    if (t <= t0 || t1 === t0) return t <= t0 ? v0 : v1;
    if (t >= t1) return v1;
    return v0 + ((v1 - v0) * (t - t0)) / (t1 - t0);
  });
}


function binMeans(points, startTime, stepMs, bins) {
  const sums = new Array(bins).fill(0);
  const counts = new Array(bins).fill(0);
  for (const [t, v] of points) {
    const i = Math.floor((t - startTime) / stepMs);
    if (i >= 0 && i < bins) {
      sums[i] += v;
      counts[i]++;
    }
  }
  const means = sums.map((s, i) => (counts[i] ? s / counts[i] : null));
  const firstValue = means.find((v) => v !== null) ?? 0;
  let last = firstValue;
  return means.map((v) => (v === null ? last : (last = v)));
}
