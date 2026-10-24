export const ALIGNED_SIZE = 160;

const EYE_DISTANCE = 0.35;
const EYE_HEIGHT = 0.38;


export function alignFace(video, eyes, ctx, size = ALIGNED_SIZE) {
  const { left, right } = eyes;
  const dx = right.x - left.x;
  const dy = right.y - left.y;

  const angle = Math.atan2(dy, dx);
  const scale = (size * EYE_DISTANCE) / Math.hypot(dx, dy);
  const centerX = (left.x + right.x) / 2;
  const centerY = (left.y + right.y) / 2;

  ctx.save();
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, size, size);

  ctx.translate(size / 2, size * EYE_HEIGHT);
  ctx.rotate(-angle);
  ctx.scale(scale, scale);
  ctx.translate(-centerX, -centerY);
  ctx.drawImage(video, 0, 0);
  ctx.restore();
}