import { Particle, pickColor } from './particles.js';

// Hand landmark indices
export const TIPS = { THUMB: 4, INDEX: 8, MIDDLE: 12, RING: 16, PINKY: 20 };
const FINGERTIPS = [4, 8, 12, 16, 20];

// Convert normalized landmark (0..1, mirrored) to canvas coords
export function landmarkToCanvas(lm, w, h) {
  return { x: (1 - lm.x) * w, y: lm.y * h };
}

export function detectPinch(landmarks, w, h) {
  if (!landmarks || landmarks.length < 21) return null;
  const t = landmarkToCanvas(landmarks[TIPS.THUMB], w, h);
  const i = landmarkToCanvas(landmarks[TIPS.INDEX], w, h);
  const dist = Math.hypot(t.x - i.x, t.y - i.y);
  const ref = Math.hypot(
    (landmarkToCanvas(landmarks[0], w, h)).x - (landmarkToCanvas(landmarks[9], w, h)).x,
    (landmarkToCanvas(landmarks[0], w, h)).y - (landmarkToCanvas(landmarks[9], w, h)).y,
  );
  if (ref > 0 && dist / ref < 0.35) {
    return { x: (t.x + i.x) / 2, y: (t.y + i.y) / 2 };
  }
  return null;
}

// Spawn behaviors
export function emitOpenPalm(ps, landmarks, w, h, dt) {
  const rate = 0.5 * (dt / 16);
  for (let f = 0; f < FINGERTIPS.length; f++) {
    const p = landmarkToCanvas(landmarks[FINGERTIPS[f]], w, h);
    if (Math.random() < rate) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.05 + Math.random() * 0.1;
      ps.spawn(new Particle(
        p.x, p.y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed - 0.05,
        1500 + Math.random() * 1500,
        pickColor(f),
        1.5 + Math.random() * 1.5,
      ));
    }
  }
}

let lastFistTime = 0;
export function emitFist(ps, landmarks, w, h, now) {
  // Shockwave burst at palm center (landmark 9), throttled
  if (now - lastFistTime < 350) return;
  lastFistTime = now;
  const center = landmarkToCanvas(landmarks[9], w, h);
  const count = 60;
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.2;
    const speed = 0.4 + Math.random() * 0.5;
    ps.spawn(new Particle(
      center.x, center.y,
      Math.cos(angle) * speed,
      Math.sin(angle) * speed,
      900 + Math.random() * 600,
      pickColor(Math.floor(Math.random() * 5)),
      2 + Math.random() * 2,
    ));
  }
}

export function emitVictory(ps, landmarks, w, h, dt) {
  const rate = 0.7 * (dt / 16);
  [TIPS.INDEX, TIPS.MIDDLE].forEach((idx, k) => {
    const p = landmarkToCanvas(landmarks[idx], w, h);
    if (Math.random() < rate) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 0.4;
      const speed = 0.15 + Math.random() * 0.15;
      ps.spawn(new Particle(
        p.x, p.y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        1400 + Math.random() * 1000,
        pickColor(k === 0 ? 0 : 1),
        1.8 + Math.random() * 1.2,
      ));
    }
  });
}

export function emitPinch(ps, pinchPoint, dt) {
  const rate = 0.9 * (dt / 16);
  for (let i = 0; i < 3; i++) {
    if (Math.random() < rate) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 60 + Math.random() * 60;
      const x = pinchPoint.x + Math.cos(angle) * radius;
      const y = pinchPoint.y + Math.sin(angle) * radius;
      const tangent = angle + Math.PI / 2;
      const speed = 0.15;
      const p = new Particle(
        x, y,
        Math.cos(tangent) * speed,
        Math.sin(tangent) * speed,
        1600,
        pickColor(Math.floor(Math.random() * 5)),
        2 + Math.random() * 1.5,
      );
      p.target = pinchPoint;
      ps.spawn(p);
    }
  }
}

export function emitPointing(ps, landmarks, w, h, dt) {
  // Trail from index fingertip
  const p = landmarkToCanvas(landmarks[TIPS.INDEX], w, h);
  const rate = 1.5 * (dt / 16);
  for (let i = 0; i < 2; i++) {
    if (Math.random() < rate) {
      ps.spawn(new Particle(
        p.x + (Math.random() - 0.5) * 6,
        p.y + (Math.random() - 0.5) * 6,
        (Math.random() - 0.5) * 0.05,
        (Math.random() - 0.5) * 0.05,
        1200,
        pickColor(2),
        2 + Math.random(),
      ));
    }
  }
}

export const GESTURE_LABELS = {
  Open_Palm: 'Flowing Stream',
  Closed_Fist: 'Shockwave',
  Victory: 'Dual Streams',
  Pointing_Up: 'Comet Trail',
  Thumb_Up: 'Ascending',
  Thumb_Down: 'Cascading',
  ILoveYou: 'Triple Beam',
  Pinch: 'Orbit Swarm',
  None: 'Idle Drift',
};
