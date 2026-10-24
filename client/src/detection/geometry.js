export const LANDMARKS = {
  leftEyeOuter: 33,
  leftEyeInner: 133,
  rightEyeInner: 362,
  rightEyeOuter: 263,
};


function toPixels(point, width, height) {
  return { x: point.x * width, y: point.y * height };
}


export function faceBox(landmarks, width, height) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const point of landmarks) {
    minX = Math.min(minX, point.x);
    minY = Math.min(minY, point.y);
    maxX = Math.max(maxX, point.x);
    maxY = Math.max(maxY, point.y);
  }
  return {
    x: minX * width,
    y: minY * height,
    width: (maxX - minX) * width,
    height: (maxY - minY) * height,
  };
}


export function eyeCenters(landmarks, width, height) {
  const mid = (a, b) => {
    const p = toPixels(landmarks[a], width, height);
    const q = toPixels(landmarks[b], width, height);
    return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
  };
  return {
    left: mid(LANDMARKS.leftEyeOuter, LANDMARKS.leftEyeInner),
    right: mid(LANDMARKS.rightEyeInner, LANDMARKS.rightEyeOuter),
  };
}


export function headPose(matrix) {
  const m = matrix.data;

  const r = (row, col) => m[col * 4 + row];

  const sx = Math.hypot(r(0, 0), r(1, 0), r(2, 0));
  const sy = Math.hypot(r(0, 1), r(1, 1), r(2, 1));
  const sz = Math.hypot(r(0, 2), r(1, 2), r(2, 2));

  const clamp = (v) => Math.max(-1, Math.min(1, v));
  const toDeg = (rad) => (rad * 180) / Math.PI;

  return {
    yaw: toDeg(Math.asin(clamp(-r(2, 0) / sx))),
    pitch: toDeg(Math.atan2(r(2, 1) / sy, r(2, 2) / sz)),
    roll: toDeg(Math.atan2(r(1, 0), r(0, 0))),
  };
}