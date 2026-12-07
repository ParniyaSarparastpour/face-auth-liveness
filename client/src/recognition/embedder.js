const BASE_URL = new URL(import.meta.env.BASE_URL, location.href).href;
const params = new URLSearchParams(location.search);

let worker = null;
let mainThreadNet = null;

let nextId = 1;
const waiting = new Map();


export async function loadEmbedder() {
  const preferred = params.get('backend') ?? undefined;
  if (params.get('worker') !== '0' && window.Worker) {
    try {
      return `${await startWorker(preferred)} (worker)`;
    } catch (error) {
      console.warn('Web Worker failed, using the main thread.', error);
      worker?.terminate();
      worker = null;
    }
  }

  mainThreadNet = await import('./faceNet.js');
  return `${await mainThreadNet.loadFaceNet(BASE_URL, preferred)} (main thread)`;
}

function startWorker(preferred) {
  worker = new Worker(new URL('./embedder.worker.js', import.meta.url), { type: 'module' });
  return new Promise((resolve, reject) => {
    worker.onerror = (event) => reject(new Error(event.message || 'Worker failed to start.'));
    worker.onmessage = ({ data }) => {
      if (data.type === 'loaded') {
        worker.onmessage = onWorkerMessage;
        resolve(data.backend);
      } else if (data.type === 'error') {
        reject(new Error(data.message));
      }
    };
    worker.postMessage({ type: 'load', baseUrl: BASE_URL, backend: preferred });
  });
}

function onWorkerMessage({ data }) {
  const request = waiting.get(data.id);
  if (!request) return;
  waiting.delete(data.id);
  if (data.type === 'embedding') request.resolve(data.embedding);
  else request.reject(new Error(data.message));
}

export function computeEmbedding(canvas) {
  const image = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
  if (!worker) return mainThreadNet.embedImage(image);
  return new Promise((resolve, reject) => {
    const id = nextId++;
    waiting.set(id, { resolve, reject });
    worker.postMessage({ type: 'embed', id, image });
  });
}