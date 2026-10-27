import './style.css';
import { startCamera } from './camera/camera.js';
import { createFaceLandmarker } from './detection/faceLandmarker.js';
import { faceBox, eyeCenters, headPose } from './detection/geometry.js';
import { alignFace, ALIGNED_SIZE } from './detection/align.js';
import { measureImage, checkQuality } from './detection/quality.js';
import { loadEmbedder, computeEmbedding } from './recognition/embedder.js';
import { EmbeddingSampler } from './recognition/sampler.js';
import { extractPassiveFeatures } from './liveness/passive/features.js';
import { loadPassiveModel, predictLiveness, RollingMean } from './liveness/passive/model.js';
import { FeatureCollector } from './liveness/passive/collector.js';
import { mouthAspectRatio } from './liveness/active/mouth.js';
import { ActiveRecorder } from './liveness/active/recorder.js';
import { PerfMonitor } from './evaluation/perfMonitor.js';
import { createOverlay, drawFaces } from './ui/overlay.js';
import { renderChecks, renderPerf, renderLiveness } from './ui/panel.js';
import { setupAuthPanel } from './ui/authPanel.js';
import { setupCollectPanel } from './ui/collectPanel.js';

const video = document.querySelector('#video');
const statusText = document.querySelector('#status');
const checksList = document.querySelector('#checks');
const perfTable = document.querySelector('#perf');
const livenessText = document.querySelector('#liveness');
const alignedCtx = document.querySelector('#aligned').getContext('2d', { willReadFrequently: true });
const overlay = createOverlay(document.querySelector('#overlay'));
const perf = new PerfMonitor();
const collector = new FeatureCollector();
const passiveScore = new RollingMean(10);
const activeRecorder = new ActiveRecorder();


const sampler = new EmbeddingSampler(async (canvas) => {
  const start = performance.now();
  const embedding = await computeEmbedding(canvas);
  perf.record('embedding', performance.now() - start);
  return embedding;
});


const PANEL_INTERVAL_MS = 200;
let lastPanelUpdate = 0;
let lastVideoTime = -1;
let landmarker;
let passiveModel;

async function main() {
  statusText.textContent = 'Loading models and camera…';
  try {
    [landmarker, , , passiveModel] = await Promise.all([
      createFaceLandmarker(),
      startCamera(video),
      loadEmbedder(),
      loadPassiveModel(),
    ]);
  } catch (error) {
    statusText.textContent = `Error: ${error.message}`;
    console.error(error);
    return;
  }
  overlay.canvas.width = video.videoWidth;
  overlay.canvas.height = video.videoHeight;
  setupAuthPanel(sampler, () => passiveScore.value, activeRecorder);
  setupCollectPanel(collector);
  requestAnimationFrame(loop);
}


function loop() {
  if (video.currentTime !== lastVideoTime) {
    lastVideoTime = video.currentTime;
    processFrame();
  }
  requestAnimationFrame(loop);
}

function processFrame() {
  const frameStart = performance.now();
  perf.tick();

  const width = video.videoWidth;
  const height = video.videoHeight;

  // 1. Detection: find faces and their 478 landmarks.
  const result = perf.time('detection', () => landmarker.detectForVideo(video, frameStart));
  const faces = result.faceLandmarks;
  const boxes = faces.map((landmarks) => faceBox(landmarks, width, height));

  const measures = { faceCount: faces.length };
  let features = null;
  if (faces.length === 1) {
    const landmarks = faces[0];
    measures.faceRatio = boxes[0].width / width;
    measures.pose = headPose(result.facialTransformationMatrixes[0]);

    // 2. Alignment: level the eyes and crop the face to a fixed size.
    perf.time('alignment', () => alignFace(video, eyeCenters(landmarks, width, height), alignedCtx));

    // 3. Quality: brightness and sharpness of the aligned face.
    const imageData = alignedCtx.getImageData(0, 0, ALIGNED_SIZE, ALIGNED_SIZE);
    Object.assign(measures, perf.time('quality', () => measureImage(imageData)));

    // 4. Passive liveness: texture, frequency and colour features of the face.
    features = perf.time('liveness', () => extractPassiveFeatures(imageData));
    if (passiveModel) passiveScore.push(predictLiveness(passiveModel, features));

    // Active liveness: mouth opening, recorded only during a reading challenge.
    activeRecorder.offerMouth(frameStart, mouthAspectRatio(landmarks, width, height));
  } else {
    alignedCtx.clearRect(0, 0, ALIGNED_SIZE, ALIGNED_SIZE);
    passiveScore.clear();
    activeRecorder.faceMissing();
  }

  const report = checkQuality(measures);

  // 5. Recognition: if Enroll or Verify is running, take an embedding from this frame.
  sampler.offer(alignedCtx.canvas, report.ok);
  // Data collection mode (?collect): record this frame's features.
  if (features) collector.offer(features, report.ok);

  // 6. Drawing: landmarks and box on top of the video.
  perf.time('drawing', () => drawFaces(overlay, faces, boxes, report.ok));
  perf.record('total', performance.now() - frameStart);

  if (frameStart - lastPanelUpdate > PANEL_INTERVAL_MS) {
    lastPanelUpdate = frameStart;
    statusText.textContent = report.message;
    statusText.style.color = report.ok ? 'var(--ok)' : 'var(--bad)';
    renderChecks(checksList, report);
    renderPerf(perfTable, perf.snapshot());
    renderLiveness(livenessText, passiveScore.value, passiveModel?.threshold, Boolean(passiveModel));
  }
}

main();