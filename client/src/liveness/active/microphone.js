const BASE = import.meta.env.BASE_URL;


export async function startMicrophone(onRms) {
  if (!navigator.mediaDevices?.getUserMedia || !window.AudioWorkletNode) {
    throw new Error('This browser does not support microphone recording.');
  }
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({

      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false },
      video: false,
    });
  } catch (error) {

    const code = error.name === 'NotAllowedError' ? 'mic_denied' : 'mic_missing';
    throw Object.assign(new Error(error.message), { code });
  }

  const context = new AudioContext();
  await context.audioWorklet.addModule(`${BASE}audio/rms-processor.js`);
  const source = context.createMediaStreamSource(stream);
  const meter = new AudioWorkletNode(context, 'rms-processor');
  meter.port.onmessage = ({ data }) => {

    const ageMs = (context.currentTime - data.time) * 1000;
    onRms(performance.now() - ageMs, data.rms);
  };

  source.connect(meter).connect(context.destination);
  if (context.state === 'suspended') await context.resume();

  return {
    stop() {
      stream.getTracks().forEach((track) => track.stop());
      context.close();
    },
  };
}