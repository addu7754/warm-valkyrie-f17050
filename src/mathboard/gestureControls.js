const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function landmarkToScreen(landmark, width, height) {
  return {
    x: (1 - landmark.x) * width,
    y: landmark.y * height,
    z: landmark.z || 0,
  };
}

export function handReferenceSize(landmarks, width, height) {
  if (!landmarks || landmarks.length < 21) return 1;
  const wrist = landmarkToScreen(landmarks[0], width, height);
  const middle = landmarkToScreen(landmarks[9], width, height);
  return Math.max(12, distance(wrist, middle));
}

export function pinchMetrics(landmarks, width, height) {
  if (!landmarks || landmarks.length < 21) return null;
  const thumb = landmarkToScreen(landmarks[4], width, height);
  const index = landmarkToScreen(landmarks[8], width, height);
  const reference = handReferenceSize(landmarks, width, height);
  return {
    ratio: distance(thumb, index) / reference,
    point: {
      x: (thumb.x + index.x) / 2,
      y: (thumb.y + index.y) / 2,
    },
    index,
  };
}

export function isPinching(metrics, wasPinching) {
  if (!metrics) return false;
  return metrics.ratio < (wasPinching ? 0.62 : 0.48);
}

export function smoothPoint(previous, next, amount = 0.35) {
  if (!previous) return next;
  return {
    x: previous.x + (next.x - previous.x) * amount,
    y: previous.y + (next.y - previous.y) * amount,
  };
}

function fingerExtended(points, wrist, tipIndex, pipIndex, mcpIndex, reference) {
  const tip = points[tipIndex];
  const pip = points[pipIndex];
  const mcp = points[mcpIndex];
  return (
    distance(wrist, tip) > distance(wrist, pip) + reference * 0.08 &&
    distance(mcp, tip) > distance(mcp, pip) * 1.12
  );
}

export function getFingerPose(landmarks, width, height) {
  if (!landmarks || landmarks.length < 21) return null;
  const points = landmarks.map(landmark => landmarkToScreen(landmark, width, height));
  const wrist = points[0];
  const reference = handReferenceSize(landmarks, width, height);
  const fingers = {
    index: fingerExtended(points, wrist, 8, 6, 5, reference),
    middle: fingerExtended(points, wrist, 12, 10, 9, reference),
    ring: fingerExtended(points, wrist, 16, 14, 13, reference),
    pinky: fingerExtended(points, wrist, 20, 18, 17, reference),
  };
  const extendedCount = Object.values(fingers).filter(Boolean).length;

  return {
    fingers,
    extendedCount,
    indexPoint: points[8],
    twoFingerPoint: {
      x: (points[8].x + points[12].x) / 2,
      y: (points[8].y + points[12].y) / 2,
    },
    oneFinger: fingers.index && !fingers.middle && !fingers.ring && !fingers.pinky,
    twoFinger: fingers.index && fingers.middle && !fingers.ring && !fingers.pinky,
    openPalm: extendedCount >= 4,
  };
}

export function getPrimaryHand(result) {
  const hands = result?.landmarks || [];
  if (!hands.length) return null;
  return hands[0];
}

export function getTwoHandPinch(result, width, height, wasActive) {
  const hands = result?.landmarks || [];
  if (hands.length < 2) return { active: false };
  const a = pinchMetrics(hands[0], width, height);
  const b = pinchMetrics(hands[1], width, height);
  const active = isPinching(a, wasActive) && isPinching(b, wasActive);
  if (!active) return { active: false };
  const midpoint = {
    x: (a.point.x + b.point.x) / 2,
    y: (a.point.y + b.point.y) / 2,
  };
  return {
    active: true,
    midpoint,
    distance: Math.max(12, distance(a.point, b.point)),
  };
}
