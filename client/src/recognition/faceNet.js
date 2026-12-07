import * as faceapi from '@vladmandic/face-api';


export const BACKENDS = ['webgl', 'wasm', 'cpu'];


function useWorkerEnvironment() {
  class Unused {}
  faceapi.env.setEnv({
    Canvas: OffscreenCanvas,
    CanvasRenderingContext2D: OffscreenCanvasRenderingContext2D,
    Image: Unused,
    ImageData,
    Video: Unused,
    createCanvasElement: () => new OffscreenCanvas(1, 1),
    createImageElement: () => new Unused(),
    createVideoElement: () => new Unused(),
    fetch: (...args) => fetch(...args),
    readFile: () => {
      throw new Error('No file system in the browser.');
    },
  });
}

export async function loadFaceNet(baseUrl, preferred) {
  if (!faceapi.env.isBrowser()) useWorkerEnvironment();
  const tf = faceapi.tf;
  tf.setWasmPaths(`${baseUrl}tfjs/`);
  const order = preferred ? [preferred, ...BACKENDS.filter((b) => b !== preferred)] : BACKENDS;
  let backend = null;
  for (const name of order) {
    try {
      if (await tf.setBackend(name)) {
        await tf.ready();
        backend = name;
        break;
      }
    } catch {

    }
  }
  if (!backend) throw new Error('No TensorFlow.js backend is available.');
  await faceapi.nets.faceRecognitionNet.loadFromUri(`${baseUrl}face-api`);
  return backend;
}


export async function embedImage(imageData) {
  const tensor = faceapi.tf.browser.fromPixels(imageData);
  try {
    const descriptor = await faceapi.computeFaceDescriptor(tensor);
    return Array.from(descriptor);
  } finally {
    tensor.dispose();
  }
}