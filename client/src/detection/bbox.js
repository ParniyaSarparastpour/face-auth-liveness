export function isValidFaceBox(box, frameWidth, frameHeight) {
  if (
    !box ||
    !Number.isInteger(frameWidth) ||
    !Number.isInteger(frameHeight) ||
    frameWidth <= 0 ||
    frameHeight <= 0
  ) {
    return false;
  }

  const { x, y, width, height } = box;

  return (
    [x, y, width, height].every(Number.isFinite) &&
    width > 0 &&
    height > 0 &&
    x >= 0 &&
    y >= 0 &&
    x + width <= frameWidth &&
    y + height <= frameHeight
  );
}
