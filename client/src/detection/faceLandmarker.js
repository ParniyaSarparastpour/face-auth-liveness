import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';

const BASE = import.meta.env.BASE_URL;

const OPTIONS = {
  runningMode: 'VIDEO',

  numFaces: 2,

  outputFacialTransformationMatrixes: true,
};


export async function createFaceLandmarker() {
  const vision = await FilesetResolver.forVisionTasks(`${BASE}mediapipe/wasm`);
  const modelAssetPath = `${BASE}models/face_landmarker.task`;

  try {
    return await FaceLandmarker.createFromOptions(vision, {
      ...OPTIONS,
      baseOptions: { modelAssetPath, delegate: 'GPU' },
    });
  } catch (error) {
    console.warn('GPU delegate failed, falling back to CPU.', error);
    return FaceLandmarker.createFromOptions(vision, {
      ...OPTIONS,
      baseOptions: { modelAssetPath, delegate: 'CPU' },
    });
  }
}