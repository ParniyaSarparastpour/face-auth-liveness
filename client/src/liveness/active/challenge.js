import { startMicrophone } from './microphone.js';

export const READY_MS = 1000; 
export const READ_MS = 5000; 

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));


export async function runChallenge(challenge, recorder, display) {
  const mic = await startMicrophone((time, rms) => recorder.offerAudio(time, rms));
  let signals;
  try {
    recorder.start();
    display.show('Get ready… read the digits aloud when they appear');
    await sleep(READY_MS);
    recorder.reveal();
    display.show(challenge.digits.split('').join(' '), 'digits');
    await sleep(READ_MS);
  } finally {
    signals = recorder.stop();
    mic.stop();
    display.hide();
  }
  return signals;
}