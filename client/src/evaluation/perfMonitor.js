export class PerfMonitor {
  constructor(smoothing = 0.9) {
    this.smoothing = smoothing;
    this.stages = new Map();
    this.fps = 0;
    this.lastFrameTime = null;
  }


  tick() {
    const now = performance.now();
    if (this.lastFrameTime !== null) {
      const instantFps = 1000 / (now - this.lastFrameTime);
      this.fps = this.smooth(this.fps, instantFps);
    }
    this.lastFrameTime = now;
  }

  
  time(name, fn) {
    const start = performance.now();
    const result = fn();
    this.record(name, performance.now() - start);
    return result;
  }

  record(name, ms) {
    this.stages.set(name, this.smooth(this.stages.get(name), ms));
  }

  smooth(previous, current) {
    if (!previous) return current;
    return previous * this.smoothing + current * (1 - this.smoothing);
  }

  snapshot() {
    return { fps: this.fps, stages: Object.fromEntries(this.stages) };
  }
}