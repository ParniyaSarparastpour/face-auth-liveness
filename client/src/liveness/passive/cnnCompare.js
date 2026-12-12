import { isValidFaceBox } from '../../detection/bbox.js';

const INTERVAL_MS = 250;

let lastRun = -Infinity;
let busy = false;



export async function compareCnn(
  snapshot,
  bbox,
  report,
  rawPassive,
  rollingPassive,
  frameStart,
  frameId,
  snapshotMs
) {
  const now = performance.now();

  if (
    busy ||
    now - lastRun < INTERVAL_MS
  ) {
    return;
  }

  lastRun = now;

  const width = snapshot.width;
  const height = snapshot.height;

  const quality = Object.fromEntries(
    report.checks.map((check) => [
      check.label,
      check.value,
    ])
  );

  const failedChecks = report.checks
    .filter((check) => !check.ok)
    .map((check) => check.label);

  const common = {
    frameId,
    frameStart,
    sharedSnapshot: true,
    snapshotMs,
    qualityOk: report.ok,
    quality,
    failedChecks,
    lrRaw: rawPassive,
    lrRolling: rollingPassive,
    bboxWidth: bbox?.width ?? null,
    bboxHeight: bbox?.height ?? null,
  };

  if (!report.ok) {
    console.info(
      'CNN skipped:',
      JSON.stringify({
        ...common,
        reason: 'quality',
      })
    );

    return;
  }

  if (!isValidFaceBox(bbox, width, height)) {
    console.info(
      'CNN skipped:',
      JSON.stringify({
        ...common,
        reason: 'invalid_bbox',
      })
    );

    return;
  }

  busy = true;

  try {
    const start = performance.now();

    const context = snapshot.getContext('2d');

    const frame = context.getImageData(
      0, 0, width, height
    );

    const readbackMs = performance.now() - start;

    const { predictCnn } = await import(
      './cnnModel.js'
    );

    const prediction = await predictCnn(
      frame,
      bbox
    );

    console.info(
      'CNN comparison:',
      JSON.stringify({
        ...common,
        cnnScore: prediction.score,
        cnnRealLogit: prediction.realLogit,
        cnnSpoofLogit: prediction.spoofLogit,
        readbackMs,
        preprocessMs: prediction.preprocessMs,
        inferenceMs: prediction.inferenceMs,
      })
    );
  } catch (error) {
    console.error(
      'CNN comparison failed:',
      JSON.stringify({
        ...common,
        reason: error.message,
      })
    );
  } finally {
    busy = false;
  }
}
