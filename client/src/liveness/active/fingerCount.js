
// Initial geometric thresholds.
// These values must be tested with real hand gestures.


export const FINGER_THRESHOLDS = {
  pipAngle: 135,
  dipAngle: 120,
  thumbMcpAngle: 150,
  thumbIpAngle: 150,
  thumbSpread: 0.80,
};


const FINGERS = [
  { name: 'index', mcp: 5, pip: 6, dip: 7, tip: 8 },
  { name: 'middle', mcp: 9, pip: 10, dip: 11, tip: 12 },
  { name: 'ring', mcp: 13, pip: 14, dip: 15, tip: 16 },
  { name: 'pinky', mcp: 17, pip: 18, dip: 19, tip: 20 },
];

// Euclidean distance between two 3D points.
export function distance3D(a, b) {
  return Math.hypot(
    a.x - b.x,
    a.y - b.y,
    a.z - b.z
  );
}

// Angle ABC, in degrees, with B as the vertex.
export function angle3D(a, b, c) {
  const u = {
    x: a.x - b.x,
    y: a.y - b.y,
    z: a.z - b.z,
  };

  const v = {
    x: c.x - b.x,
    y: c.y - b.y,
    z: c.z - b.z,
  };

  const dot =
    u.x * v.x +
    u.y * v.y +
    u.z * v.z;

  const magnitudeU = Math.hypot(u.x, u.y, u.z);
  const magnitudeV = Math.hypot(v.x, v.y, v.z);

  if (magnitudeU < 1e-8 || magnitudeV < 1e-8) {
    return NaN;
  }

  const cosine = Math.max(
    -1,
    Math.min(1, dot / (magnitudeU * magnitudeV))
  );

  return Math.acos(cosine) * 180 / Math.PI;
}

// Returns the extended fingers of one detected hand.
// Input: 21 MediaPipe world landmarks.
export function analyzeFingers(
  landmarks,
  thresholds = FINGER_THRESHOLDS
) {
  if (
    !Array.isArray(landmarks) ||
    landmarks.length !== 21 ||
    !landmarks.every(
      (p) =>
        p &&
        Number.isFinite(p.x) &&
        Number.isFinite(p.y) &&
        Number.isFinite(p.z)
    )
  ) {
    return null;
  }

  const wrist = landmarks[0];

  const fingers = {};
  const angles = {};

  const palmWidth = distance3D(
    landmarks[5],
    landmarks[17]
  );

  if (palmWidth < 1e-8) return null;

  // Thumb: check joint extension and palm separation.
  const thumbMcp = angle3D(
    landmarks[1],
    landmarks[2],
    landmarks[3]
  );

  const thumbIp = angle3D(
    landmarks[2],
    landmarks[3],
    landmarks[4]
  );

  const thumbSpread =
    distance3D(landmarks[4], landmarks[5]) /
    palmWidth;

  if (
    !Number.isFinite(thumbMcp) ||
    !Number.isFinite(thumbIp)
  ) {
    return null;
  }

  fingers.thumb =
    thumbMcp >= thresholds.thumbMcpAngle &&
    thumbIp >= thresholds.thumbIpAngle &&
    thumbSpread >= thresholds.thumbSpread;

  angles.thumb = {
    mcp: thumbMcp,
    ip: thumbIp,
    spread: thumbSpread,
  };

  // Index, middle, ring and pinky.
  for (const finger of FINGERS) {
    const mcp = landmarks[finger.mcp];
    const pip = landmarks[finger.pip];
    const dip = landmarks[finger.dip];
    const tip = landmarks[finger.tip];

    const pipAngle = angle3D(mcp, pip, dip);
    const dipAngle = angle3D(pip, dip, tip);

    if (
      !Number.isFinite(pipAngle) ||
      !Number.isFinite(dipAngle)
    ) {
      return null;
    }

    const extendsOutward =
      distance3D(wrist, tip) >
      distance3D(wrist, pip);

    fingers[finger.name] =
      pipAngle >= thresholds.pipAngle &&
      dipAngle >= thresholds.dipAngle &&
      extendsOutward;

    angles[finger.name] = {
      pip: pipAngle,
      dip: dipAngle,
      outward: extendsOutward,
    };
  }

  const count = Object.values(fingers)
    .filter(Boolean).length;

  return {
    count,
    fingers,
    angles,
  };
}
