import { DrawingUtils, FaceLandmarker } from '@mediapipe/tasks-vision';

const COLORS = { ok: '#22c55e', bad: '#f97316' };


function drawGuide(ctx, width, height, ok) {
  ctx.save();
  ctx.setLineDash([10, 8]);
  ctx.lineWidth = 3;
  ctx.strokeStyle = ok ? COLORS.ok : 'rgba(255, 255, 255, 0.7)';
  ctx.beginPath();
  ctx.ellipse(width / 2, height * 0.48, width * 0.2, height * 0.36, 0, 0, 2 * Math.PI);
  ctx.stroke();
  ctx.restore();
}

export function createOverlay(canvas) {
  const ctx = canvas.getContext('2d');
  return { canvas, ctx, drawer: new DrawingUtils(ctx) };
}


export function drawFaces({ canvas, ctx, drawer }, faces, boxes, ok) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawGuide(ctx, canvas.width, canvas.height, ok);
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