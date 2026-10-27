const UPPER = [82, 13, 312]; 
const LOWER = [87, 14, 317]; 
const LEFT_CORNER = 78;
const RIGHT_CORNER = 308;

export function mouthAspectRatio(landmarks, width, height) {
 
  const point = (i) => ({ x: landmarks[i].x * width, y: landmarks[i].y * height });
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  let opening = 0;
  for (let k = 0; k < UPPER.length; k++) {
    opening += distance(point(UPPER[k]), point(LOWER[k]));
  }
  return opening / UPPER.length / distance(point(LEFT_CORNER), point(RIGHT_CORNER));
}