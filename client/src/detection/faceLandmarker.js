import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';

const BASE = import.meta.env.BASE_URL;

const OPTIONS = {
  runningMode: 'VIDEO',

  numFaces: 2,

  outputFacialTransformationMatrixes: true,
};


function benchmark(landmarker, video, count = 10) {
  let timestamp = performance.now();
  const detect = () => landmarker.detectForVideo(video, (timestamp += 1));
  for (let i = 0; i < 3; i++) detect();
  const start = performance.now();
  for (let i = 0; i < count; i++) detect();
  return (performance.now() - start) / count;
}


export async function createFaceLandmarker(video) {
  const vision = await FilesetResolver.forVisionTasks(`${BASE}mediapipe/wasm`);
  const modelAssetPath = `${BASE}models/face_landmarker.task`;
  const create = (delegate) =>
    FaceLandmarker.createFromOptions(vision, { ...OPTIONS, baseOptions: { modelAssetPath, delegate } });

  const forced = new URLSearchParams(location.search).get('delegate');
  if (forced === 'GPU' || forced === 'CPU') {
    return { landmarker: await create(forced), delegate: forced, timings: {} };
  }

  const timings = {};
  let gpu = null;
  try {
    gpu = await create('GPU');
    timings.GPU = benchmark(gpu, video);
  } catch (error) {
    console.warn('GPU delegate failed, using the CPU.', error);
  }
  const cpu = await create('CPU');
  timings.CPU = benchmark(cpu, video);

  if (gpu && timings.GPU <= timings.CPU) {
    cpu.close();
    return { landmarker: gpu, delegate: 'GPU', timings };
  }
  gpu?.close();
  return { landmarker: cpu, delegate: 'CPU', timings };
}