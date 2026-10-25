import * as faceapi from '@vladmandic/face-api';

const BASE = import.meta.env.BASE_URL;


export async function loadEmbedder() {
  await faceapi.tf.ready();
  await faceapi.nets.faceRecognitionNet.loadFromUri(`${BASE}face-api`);
}

export async function computeEmbedding(canvas) {
  const descriptor = await faceapi.computeFaceDescriptor(canvas);
  return Array.from(descriptor);
}