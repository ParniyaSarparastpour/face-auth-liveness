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
      for (let i = 0; i < channel.length; i++) {
        const x = channel[i];
        this.sum += x * x;
        this.count++;
        if (this.count === this.size) {
          const endFrame = currentFrame + i + 1;
          const centerFrame = endFrame - this.count / 2;

          this.port.postMessage({
            time: centerFrame / sampleRate,
            rms: Math.sqrt(this.sum / this.count),
          });
          this.sum = 0;
          this.count = 0;
        }
      }
    }
    return true; 
  }
}

registerProcessor('rms-processor', RmsProcessor);