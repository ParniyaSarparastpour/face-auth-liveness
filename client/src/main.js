import './style.css';
import { startCamera } from './camera/camera.js';
import { createFaceLandmarker } from './detection/faceLandmarker.js';
import { faceBox, eyeCenters, headPose } from './detection/geometry.js';
import { alignFace, ALIGNED_SIZE } from './detection/align.js';
import { measureImage, checkQuality } from './detection/quality.js';
import { loadEmbedder, computeEmbedding } from './recognition/embedder.js';
import { EmbeddingSampler } from './recognition/sampler.js';
import { PerfMonitor } from './evaluation/perfMonitor.js';
import { createOverlay, drawFaces } from './ui/overlay.js';
import { renderChecks, renderPerf } from './ui/panel.js';
import { setupAuthPanel } from './ui/authPanel.js';

const video = document.querySelector('#video');
const statusText = document.querySelector('#status');
const checksList = document.querySelector('#checks');
const perfTable = document.querySelector('#perf');
const alignedCtx = document.querySelector('#aligned').getContext('2d', { willReadFrequently: true });
const overlay = createOverlay(document.querySelector('#overlay'));
const perf = new PerfMonitor();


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

async function main() {
  statusText.textContent = 'Loading models and camera…';
  try {
    [landmarker] = await Promise.all([createFaceLandmarker(), startCamera(video), loadEmbedder()]);
  } catch (error) {
    statusText.textContent = `Error: ${error.message}`;
    console.error(error);
    return;
  }
  overlay.canvas.width = video.videoWidth;
  overlay.canvas.height = video.videoHeight;
  setupAuthPanel(sampler);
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

  
  const result = perf.time('detection', () => landmarker.detectForVideo(video, frameStart));
  const faces = result.faceLandmarks;
  const boxes = faces.map((landmarks) => faceBox(landmarks, width, height));

  const measures = { faceCount: faces.length };
  if (faces.length === 1) {
    const landmarks = faces[0];
    measures.faceRatio = boxes[0].width / width;
    measures.pose = headPose(result.facialTransformationMatrixes[0]);


    perf.time('alignment', () => alignFace(video, eyeCenters(landmarks, width, height), alignedCtx));

   
    const image = perf.time('quality', () =>
      measureImage(alignedCtx.getImageData(0, 0, ALIGNED_SIZE, ALIGNED_SIZE)),
    );
    Object.assign(measures, image);
  } else {
    alignedCtx.clearRect(0, 0, ALIGNED_SIZE, ALIGNED_SIZE);
  }

  const report = checkQuality(measures);


  sampler.offer(alignedCtx.canvas, report.ok);


  perf.time('drawing', () => drawFaces(overlay, faces, boxes, report.ok));
  perf.record('total', performance.now() - frameStart);

  if (frameStart - lastPanelUpdate > PANEL_INTERVAL_MS) {
    lastPanelUpdate = frameStart;
    statusText.textContent = report.message;
    statusText.style.color = report.ok ? 'var(--ok)' : 'var(--bad)';
    renderChecks(checksList, report);
    renderPerf(perfTable, perf.snapshot());
  }
}

main();