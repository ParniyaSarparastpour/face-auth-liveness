import { DrawingUtils, FaceLandmarker } from '@mediapipe/tasks-vision';

const COLORS = { ok: '#22c55e', bad: '#f97316' };

export function createOverlay(canvas) {
  const ctx = canvas.getContext('2d');
  return { canvas, ctx, drawer: new DrawingUtils(ctx) };
}


export function drawFaces({ canvas, ctx, drawer }, faces, boxes, ok) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const color = ok ? COLORS.ok : COLORS.bad;

  faces.forEach((landmarks, i) => {
    drawer.drawConnectors(landmarks, FaceLandmarker.FACE_LANDMARKS_TESSELATION, {
      color: 'rgba(255, 255, 255, 0.2)',
      lineWidth: 0.5,
    });
    drawer.drawConnectors(landmarks, FaceLandmarker.FACE_LANDMARKS_LEFT_EYE, { color, lineWidth: 1.5 });
    drawer.drawConnectors(landmarks, FaceLandmarker.FACE_LANDMARKS_RIGHT_EYE, { color, lineWidth: 1.5 });
    drawer.drawConnectors(landmarks, FaceLandmarker.FACE_LANDMARKS_LIPS, { color, lineWidth: 1.5 });

    const box = boxes[i];
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.strokeRect(box.x, box.y, box.width, box.height);
  });
}