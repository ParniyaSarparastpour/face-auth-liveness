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
import { setupEvalPanel } from './ui/evalPanel.js';
import { t, getLanguage, setLanguage, applyTranslations, onLanguageChange } from './i18n.js';
import { missingFeatures } from './support.js';
import { HandLandmarker } from '@mediapipe/tasks-vision';
import { createHandLandmarker } from './liveness/active/handLandmarker.js';
import { analyzeFingers } from './liveness/active/fingerCount.js';
import { HandChallengeRecorder } from './liveness/active/handChallenge.js';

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
const handRecorder = new HandChallengeRecorder();

const sampler = new EmbeddingSampler(async (canvas) => {
  const start = performance.now();
  const embedding = await computeEmbedding(canvas);
  perf.record('embedding', performance.now() - start);
  return embedding;
});


const PANEL_INTERVAL_MS = 200;
let lastPanelUpdate = 0;
let lastVideoTime = -1;
let lastReport = null;
let landmarker;
let handLandmarker = null;

let handLoadingPromise = null;

async function prepareHandDetector() {
  if (handLandmarker) {
    return handLandmarker;
  }

  if (!handLoadingPromise) {
    handLoadingPromise = createHandLandmarker()
      .then((model) => {
        handLandmarker = model;

        console.info(
          'Hand Landmarker loaded successfully.'
        );

        return model;
      })
      .finally(() => {
        handLoadingPromise = null;
      });
  }

  return handLoadingPromise;
}


const HAND_TEST_MODE = new URLSearchParams(
  location.search
).has('handtest');

let lastHandLog = 0;
let passiveModel;
const engines = {};


let status = { key: 'app.loading' };
const showStatus = () => {
  statusText.textContent = status.key ? t(status.key, status.vars) : status.text;
};
document.querySelector('#lang-btn').addEventListener('click', () => {
  setLanguage(getLanguage() === 'fa' ? 'en' : 'fa');
});
onLanguageChange(showStatus);
const showVersion = () => {
  document.querySelector('#version').textContent = t('footer.version', { version: __APP_VERSION__ });
};
onLanguageChange(showVersion);
applyTranslations();
showVersion();

async function main() {
  const missing = missingFeatures();
  if (missing.length > 0) {
    status = { key: 'app.unsupported', vars: { missing: missing.join(', ') } };
    return showStatus();
  }
  showStatus();
  let detector;
  try {

    const others = Promise.all([loadEmbedder(), loadPassiveModel()]);
    await startCamera(video);
    detector = await createFaceLandmarker(video);
    if (HAND_TEST_MODE) {
      await prepareHandDetector();
    }
    [engines.embedder, passiveModel] = await others;
  } catch (error) {
    status = { key: 'app.error', vars: { message: error.message } };
    showStatus();
    console.error(error);
    return;
  }
  landmarker = detector.landmarker;
  const measured = Object.entries(detector.timings).map(([k, ms]) => `${k} ${ms.toFixed(0)} ms`);
  engines.detector = detector.delegate + (measured.length ? ` (${measured.join(', ')})` : '');
  overlay.canvas.width = video.videoWidth;
  overlay.canvas.height = video.videoHeight;

  setupAuthPanel({
    sampler,
    activeRecorder,
    handRecorder,
    prepareHandDetector,
    passiveScore: () => passiveScore.value,
    passiveThreshold: () => passiveModel?.threshold ?? null,
    qualityOk: () => lastReport?.ok === true,
    perfSnapshot: () => perf.snapshot(),
    evalLabels: setupEvalPanel(),
  });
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
  lastReport = report;

  // 5. Recognition: if Enroll or Verify is running, take an embedding from this frame.
  sampler.offer(alignedCtx.canvas, report.ok);
  // Data collection mode (?collect): record this frame's features.
  if (features) collector.offer(features, report.ok);

  // 6. Drawing: placement guide, landmarks and box on top of the video.
  perf.time('drawing', () => drawFaces(overlay, faces, boxes, report.ok));


  // Hand detection during testing or an active challenge.
  if (
    (HAND_TEST_MODE || handRecorder.recording) &&
    handLandmarker
  ) {
    let handResult;

    try {
      handResult = perf.time('handDetection', () =>
        handLandmarker.detectForVideo(video, frameStart)
      );
    } catch (error) {
      handRecorder.fail(error);
      console.error('Hand detection failed:', error);
    }

    if (handResult) {
      // Draw hand landmarks and connections.
      for (const landmarks of handResult.landmarks) {
        overlay.drawer.drawConnectors(
          landmarks,
          HandLandmarker.HAND_CONNECTIONS,
          {
            color: '#38bdf8',
            lineWidth: 3,
          }
        );

        overlay.drawer.drawLandmarks(landmarks, {
          color: '#facc15',
          radius: 3,
        });
      }

      // Analyze extended fingers.
      const fingerResults = handResult.worldLandmarks.map(
        (landmarks) => analyzeFingers(landmarks)
      );

      const validResults =
        handResult.landmarks.length === fingerResults.length &&
        fingerResults.every((result) => result !== null);

      const totalFingers = validResults
        ? fingerResults.reduce(
            (sum, result) => sum + result.count,
            0
          )
        : null;

      // Record a sample during an active hand challenge.
      handRecorder.offer(
        frameStart,
        handResult.landmarks.length,
        totalFingers,
        report.ok,
        faces.length
      );

      // Display the detected finger count.
      const countText = totalFingers === null
        ? 'Invalid hand data'
        : `Fingers: ${totalFingers}`;

      overlay.ctx.save();

      // Compensate for the mirrored overlay canvas.
      overlay.ctx.translate(overlay.canvas.width, 0);
      overlay.ctx.scale(-1, 1);

      overlay.ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
      overlay.ctx.fillRect(10, 10, 230, 46);

      overlay.ctx.font = 'bold 24px sans-serif';
      overlay.ctx.fillStyle = '#facc15';
      overlay.ctx.fillText(countText, 20, 42);

      overlay.ctx.restore();

      // Detailed debugging output in hand test mode only.
      if (
        HAND_TEST_MODE &&
        frameStart - lastHandLog >= 1000
      ) {
        lastHandLog = frameStart;

        console.info('Hand test:', {
          hands: handResult.landmarks.length,
          landmarksPerHand: handResult.landmarks.map(
            (landmarks) => landmarks.length
          ),
          totalFingers,
          fingers: fingerResults.map(
            (result) => result?.fingers ?? null
          ),
          angles: fingerResults.map(
            (result) => result?.angles ?? null
          ),
        });

        for (let i = 0; i < fingerResults.length; i++) {
          const result = fingerResults[i];

          if (!result) continue;

          console.table(
            Object.entries(result.fingers).map(
              ([finger, extended]) => ({
                hand: i + 1,
                finger,
                extended,
                pip: result.angles[finger].pip?.toFixed(1),
                dip: result.angles[finger].dip?.toFixed(1),
                mcp: result.angles[finger].mcp?.toFixed(1),
                ip: result.angles[finger].ip?.toFixed(1),
                spread: result.angles[finger].spread?.toFixed(2),
                outward: result.angles[finger].outward,
              })
            )
          );
        }
      }
    }
  }



  perf.record('total', performance.now() - frameStart);

  if (frameStart - lastPanelUpdate > PANEL_INTERVAL_MS) {
    lastPanelUpdate = frameStart;
    status = { key: report.message };
    showStatus();
    statusText.style.color = report.ok ? 'var(--ok)' : 'var(--bad)';
    renderChecks(checksList, report);
    renderPerf(perfTable, perf.snapshot(), engines);
    renderLiveness(livenessText, passiveScore.value, passiveModel?.threshold, Boolean(passiveModel));
  }
}

main();