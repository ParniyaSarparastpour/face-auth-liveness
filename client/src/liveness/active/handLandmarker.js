
import {
  HandLandmarker,
  FilesetResolver,
} from '@mediapipe/tasks-vision';

const BASE = import.meta.env.BASE_URL;

export async function createHandLandmarker() {
  const vision = await FilesetResolver.forVisionTasks(
    `${BASE}mediapipe/wasm`
  );

  const requested = new URLSearchParams(
    location.search
  ).get('handDelegate');

  const delegate = requested === 'CPU' ? 'CPU' : 'GPU';

  const create = (engine) =>
    HandLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: `${BASE}models/hand_landmarker.task`,
        delegate: engine,
      },

      runningMode: 'VIDEO',
      numHands: 2,

      minHandDetectionConfidence: 0.5,
      minHandPresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });

  try {
    const landmarker = await create(delegate);

    console.info('Hand detector delegate:', delegate);

    return landmarker;
  } catch (error) {
    if (delegate === 'CPU') throw error;

    console.warn(
      'Hand GPU failed. Falling back to CPU.',
      error
    );

    const landmarker = await create('CPU');

    console.info('Hand detector delegate: CPU');

    return landmarker;
  }
}
