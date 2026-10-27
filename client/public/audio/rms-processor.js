class RmsProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.size = Math.round(sampleRate / 100); 
    this.sum = 0;
    this.count = 0;
  }

  process(inputs) {
    const channel = inputs[0][0]; 
    if (channel) {
      for (const x of channel) {
        this.sum += x * x;
        this.count++;
        if (this.count === this.size) {
          this.port.postMessage({ time: currentTime, rms: Math.sqrt(this.sum / this.count) });
          this.sum = 0;
          this.count = 0;
        }
      }
    }
    return true; 
  }
}

registerProcessor('rms-processor', RmsProcessor);