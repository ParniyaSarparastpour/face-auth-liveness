import { AttemptEvidence } from './liveness/passive/attemptEvidence.js';
import { compareCnn } from './liveness/passive/cnnCompare.js';
import {
  CnnController,
  CNN_THRESHOLD,
} from './liveness/passive/cnnController.js';
import { observePassive } from './liveness/passive/diagnostics.js';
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


const queryParams = new URLSearchParams(location.search);

const CNN_TEST_MODE = queryParams.has('cnntest');

const LR_MODE =
  queryParams.has('lr') ||
  queryParams.has('collect') ||
  queryParams.has('passivedebug') ||
  queryParams.has('handtest');

const CNN_MODE = !CNN_TEST_MODE && !LR_MODE;

const cnnController = CNN_MODE
  ? new CnnController()
  : null;

let passiveAttempt = null;

function beginPassiveAttempt() {
  if (!CNN_MODE) return true;

  if (!cameraIsFresh()) {
    invalidateCameraEvidence();
    return false;
  }

  passiveAttempt = null;

  const score = cnnController.value;

  if (
    lastReport?.ok !== true ||
    !Number.isFinite(score) ||
    score < 0 ||
    score > 1
  ) {
    return false;
  }

  passiveAttempt = new AttemptEvidence(
    cnnController.evidence.generation,
    new URLSearchParams(location.search).has('eval')
  );

  return true;
}

function checkPassiveAttempt() {
  if (!passiveAttempt) return;

  if (!cameraIsFresh()) {
    invalidateCameraEvidence();
    passiveAttempt.invalidate('camera_unavailable');
    return;
  }

  const score = cnnController.value;

  if (lastReport?.ok !== true) {
    const failed = lastReport?.checks
      ?.filter((check) => !check.ok)
      .map((check) => check.label)
      .join(',') || 'unknown';

    passiveAttempt.invalidate(
      `quality_failed:${failed}`
    );
  } else if (
    passiveAttempt.generation !==
      cnnController.evidence.generation
  ) {
    passiveAttempt.invalidate(
      'generation_changed'
    );
  } else if (
    !Number.isFinite(score) ||
    score < 0 ||
    score > 1
  ) {
    passiveAttempt.invalidate(
      'rolling_evidence_unavailable'
    );
  }
}

function finishPassiveAttempt() {
  if (!CNN_MODE || !passiveAttempt) {
    return null;
  }

  checkPassiveAttempt();

  const score = passiveAttempt.finish();

  passiveAttempt = null;

  return score;
}

function cancelPassiveAttempt() {
  passiveAttempt?.invalidate();
  passiveAttempt = null;
}

const snapshotCanvas = (CNN_TEST_MODE || CNN_MODE)
  ? document.createElement('canvas')
  : null;

const snapshotCtx = snapshotCanvas?.getContext(
  '2d',
  { willReadFrequently: true }
);

let frameId = 0;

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

    const others = Promise.all([
      loadEmbedder(),
      CNN_MODE ? null : loadPassiveModel(),
      CNN_MODE ? cnnController.load() : null,
    ]);

    // Observe loading errors immediately.
    void others.catch(() => {});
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

    passiveScore: () => {
      if (!cameraIsFresh()) {
        invalidateCameraEvidence();
        return null;
      }

      if (lastReport?.ok !== true) {
        return null;
      }

      return CNN_MODE
        ? cnnController.value
        : passiveScore.value;
    },

    passiveThreshold: () =>
      CNN_MODE
        ? CNN_THRESHOLD
        : passiveModel?.threshold ?? null,

    qualityOk: () =>
      cameraIsFresh() &&
      lastReport?.ok === true,

    ...(CNN_MODE ? {
      beginPassiveAttempt,
      finishPassiveAttempt,
      cancelPassiveAttempt,
    } : {}),

    perfSnapshot: () => perf.snapshot(),
    evalLabels: setupEvalPanel(),
  });

  console.info(
    'Authentication passive model:',
    CNN_MODE ? 'CNN' : 'LR'
  );
  setupCollectPanel(collector);
  requestAnimationFrame(loop);
}


const CAMERA_MAX_GAP_MS = 500;

let lastCameraFrameAt = -Infinity;
let cameraInterrupted = true;

function invalidateCameraEvidence() {
  if (!cameraInterrupted) {
    cameraInterrupted = true;

    passiveScore.clear();
    cnnController?.invalidate();
    passiveAttempt?.invalidate('camera_interrupted');

    lastReport = null;

    renderLiveness(
      livenessText,
      null,
      CNN_MODE
        ? CNN_THRESHOLD
        : passiveModel?.threshold,
      CNN_MODE
        ? cnnController.ready
        : Boolean(passiveModel)
    );
  }
}

function cameraIsFresh() {
  const age = performance.now() - lastCameraFrameAt;

  const tracks = video.srcObject?.getVideoTracks?.() ?? [];

  return (
    !document.hidden &&
    !video.paused &&
    !video.ended &&
    video.readyState >= 2 &&
    tracks.some((track) =>
      track.readyState === 'live' &&
      track.enabled &&
      !track.muted
    ) &&
    Number.isFinite(age) &&
    age >= 0 &&
    age <= CAMERA_MAX_GAP_MS &&
    !cameraInterrupted
  );
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    invalidateCameraEvidence();
  }
});

function loop() {
  try {
    const tracks =
      video.srcObject?.getVideoTracks?.() ?? [];

    const available =
      !document.hidden &&
      !video.paused &&
      !video.ended &&
      video.readyState >= 2 &&
      tracks.some((track) =>
        track.readyState === 'live' &&
        track.enabled &&
        !track.muted
      );

    if (!available) {
      invalidateCameraEvidence();
    } else if (video.currentTime !== lastVideoTime) {
      if (!cameraIsFresh()) {
        invalidateCameraEvidence();
      }

      lastVideoTime = video.currentTime;
      lastCameraFrameAt = performance.now();
      cameraInterrupted = false;

      processFrame();
    } else if (!cameraIsFresh()) {
      invalidateCameraEvidence();
    }
  } catch (error) {
    invalidateCameraEvidence();

    console.error(
      'Camera frame processing failed:',
      error
    );
  } finally {
    requestAnimationFrame(loop);
  }
}


function processFrame() {
  const frameStart = performance.now();
  perf.tick();

  const width = video.videoWidth;
  const height = video.videoHeight;

  let frameSource = video;
  let snapshotMs = 0;

  if (CNN_TEST_MODE || CNN_MODE) {
    if (width <= 0 || height <= 0) return;

    const start = performance.now();

    if (
      snapshotCanvas.width !== width ||
      snapshotCanvas.height !== height
    ) {
      snapshotCanvas.width = width;
      snapshotCanvas.height = height;
    }

    snapshotCtx.drawImage(video, 0, 0);

    snapshotMs = performance.now() - start;

    frameSource = snapshotCanvas;
    frameId++;
  }

  // 1. Detection: find faces and their 478 landmarks.
  const result = perf.time('detection', () => landmarker.detectForVideo(frameSource, frameStart));
  const faces = result.faceLandmarks;
  const boxes = faces.map((landmarks) => faceBox(landmarks, width, height));

  const measures = {
    faceCount: faces.length,
    bbox: faces.length === 1 ? boxes[0] : null,
    frameWidth: width,
    frameHeight: height,
  };
  let features = null;
  if (faces.length === 1) {
    const landmarks = faces[0];
    measures.faceRatio = boxes[0].width / width;
    measures.pose = headPose(result.facialTransformationMatrixes[0]);

    // 2. Alignment: level the eyes and crop the face to a fixed size.
    perf.time('alignment', () => alignFace(frameSource, eyeCenters(landmarks, width, height), alignedCtx));

    // 3. Quality: brightness and sharpness of the aligned face.
    const imageData = alignedCtx.getImageData(0, 0, ALIGNED_SIZE, ALIGNED_SIZE);
    Object.assign(measures, perf.time('quality', () => measureImage(imageData)));

    // 4. Passive liveness: texture, frequency and colour features of the face.
    if (
      !CNN_MODE ||
      new URLSearchParams(location.search).has('collect')
    ) {
      features = perf.time(
        'liveness',
        () => extractPassiveFeatures(imageData)
      );
    }


    // Active liveness: mouth opening, recorded only during a reading challenge.
    activeRecorder.offerMouth(frameStart, mouthAspectRatio(landmarks, width, height));
  } else {
    alignedCtx.clearRect(0, 0, ALIGNED_SIZE, ALIGNED_SIZE);
    passiveScore.clear();
    activeRecorder.faceMissing();
  }

  const report = checkQuality(measures);
  lastReport = report;

  // Update passive evidence only from valid frames.
  const rawPassive =
    features && passiveModel
      ? predictLiveness(passiveModel, features)
      : null;

  if (
    report.ok &&
    Number.isFinite(rawPassive) &&
    rawPassive >= 0 &&
    rawPassive <= 1
  ) {
    passiveScore.push(rawPassive);
  } else {
    passiveScore.clear();
  }


  if (new URLSearchParams(location.search).has('passivedebug')) {
    observePassive({
      model: passiveModel,
      features,
      raw: rawPassive,
      rolling: passiveScore.value,
      qualityOk: report.ok,

      failedChecks: report.checks
        .filter((check) => !check.ok)
        .map((check) => ({
          label: check.label,
          value: check.value,
        })),
    });
  }


  // CNN evidence and recognition use the same source frame.
  if (CNN_MODE) {
    const captureJob = sampler.job;
    const currentAttempt = passiveAttempt;

    checkPassiveAttempt();
    const capturedFrameId = frameId;

    let alignedCopy = null;

    if (
      captureJob &&
      report.ok &&
      !captureJob.busy &&
      !cnnController.busy &&
      cnnController.ready
    ) {
      alignedCopy = document.createElement('canvas');
      alignedCopy.width = alignedCtx.canvas.width;
      alignedCopy.height = alignedCtx.canvas.height;

      alignedCopy.getContext('2d').drawImage(
        alignedCtx.canvas,
        0,
        0
      );
    }

    void cnnController.offer(
      snapshotCanvas,
      faces.length === 1 ? boxes[0] : null,
      report.ok,
      capturedFrameId,
      frameStart,
      (prediction) => {
        if (
          currentAttempt &&
          passiveAttempt === currentAttempt
        ) {
          const score =
            Number.isFinite(prediction.rollingScore)
              ? prediction.rollingScore
              : null;

          currentAttempt.observe({
            generation: prediction.generation,
            frameId: prediction.frameId,
            score,
            raw: prediction.rawScore,
            rolling: prediction.rollingScore,
            capturedAt: prediction.capturedAt,
            phase: captureJob
              ? 'capture'
              : 'post_capture',
          });
        }
        if (Number.isFinite(prediction.preprocessMs)) {
          perf.record(
            'cnnPreprocess',
            prediction.preprocessMs
          );
        }

        if (Number.isFinite(prediction.inferenceMs)) {
          perf.record(
            'cnnInference',
            prediction.inferenceMs
          );
        }

        if (
          !alignedCopy ||
          !captureJob ||
          sampler.job !== captureJob ||
          prediction.frameId !== capturedFrameId ||
          prediction.generation !==
            cnnController.evidence.generation ||
          lastReport?.ok !== true ||
          !Number.isFinite(prediction.rollingScore)
        ) {
          return;
        }

        const evidence = prediction.rollingScore;

        void sampler.offer(
          alignedCopy,
          true,
          evidence,
          () => {
            const now = performance.now();

            const currentScore =
              cnnController.evidence.read(now);

            const age =
              now - prediction.capturedAt;

            return (
              cnnController.ready &&
              cameraIsFresh() &&
              lastReport?.ok === true &&
              prediction.generation ===
                cnnController.evidence.generation &&
              Number.isFinite(age) &&
              age >= 0 &&
              age <= cnnController.evidence.config.maxAgeMs &&
              Number.isFinite(currentScore) &&
              currentScore >= 0 &&
              currentScore <= 1
            );
          }
        );
      }
    );
  }

  // Experimental CNN comparison only.
  if (CNN_TEST_MODE) {
    void compareCnn(
      snapshotCanvas,
      faces.length === 1 ? boxes[0] : null,
      report,
      rawPassive,
      passiveScore.value,
      frameStart,
      frameId,
      snapshotMs
    );
  }

  // 5. Recognition: if Enroll or Verify is running, take an embedding from this frame.
  if (!CNN_MODE) {
    void sampler.offer(
      alignedCtx.canvas,
      report.ok,
      passiveScore.value
    );
  }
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
    renderLiveness(
      livenessText,
      CNN_MODE
        ? cnnController.value
        : passiveScore.value,
      CNN_MODE
        ? CNN_THRESHOLD
        : passiveModel?.threshold,
      CNN_MODE
        ? cnnController.ready
        : Boolean(passiveModel)
    );
  }
}

main();
