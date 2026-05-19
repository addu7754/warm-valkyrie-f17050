// ============ WIZARD FIRE PALETTES (CoC ORANGE) ============

// Orange flame: the Wizard's signature spell color
export const PURPLE_FLAME = [
  [1.0, 0.65, 0.15],   // bright orange
  [1.0, 0.45, 0.05],   // deep orange
  [1.0, 0.85, 0.3],    // golden yellow
  [0.95, 0.25, 0.0],   // red-orange
  [1.0, 0.55, 0.1],    // pumpkin
];

// Hottest accent: bright yellow-white for spell core
export const MAGENTA_BURST = [
  [1.0, 0.9, 0.5],     // bright gold
  [1.0, 0.75, 0.2],
  [1.0, 0.55, 0.1],
  [1.0, 0.95, 0.7],
];

// White-hot core for explosions
export const WHITE_HOT = [
  [1.0, 0.98, 0.85],
  [1.0, 0.92, 0.65],
  [1.0, 1.0, 0.9],
];

const randPick = (palette) => palette[Math.floor(Math.random() * palette.length)];

// Backward-compat aliases
export const COLORS = {
  cyan: PURPLE_FLAME[0],
  magenta: MAGENTA_BURST[0],
  gold: PURPLE_FLAME[4],
  violet: PURPLE_FLAME[1],
  mint: PURPLE_FLAME[2],
  rose: MAGENTA_BURST[2],
};
export const pick = (i) => PURPLE_FLAME[i % PURPLE_FLAME.length];

const TIPS = [4, 8, 12, 16, 20];

export function landmarkToScene(lm, w, h) {
  return { x: (1 - lm.x) * w - w / 2, y: -(lm.y * h - h / 2) };
}

export function detectPinch(landmarks, w, h) {
  const t = landmarkToScene(landmarks[4], w, h);
  const i = landmarkToScene(landmarks[8], w, h);
  const dist = Math.hypot(t.x - i.x, t.y - i.y);
  const wrist = landmarkToScene(landmarks[0], w, h);
  const knuckle = landmarkToScene(landmarks[9], w, h);
  const ref = Math.hypot(wrist.x - knuckle.x, wrist.y - knuckle.y);
  if (ref > 0 && dist / ref < 0.4) {
    return { x: (t.x + i.x) / 2, y: (t.y + i.y) / 2 };
  }
  return null;
}

// ============ ALWAYS-ON HAND AURA ============
export function emitHandAura(engine, landmarks, w, h, dt) {
  // Dense tiny purple embers from fingertips + wrist
  const points = [0, 4, 8, 12, 16, 20];
  const n = Math.floor(0.9 * dt);
  for (let k = 0; k < n; k++) {
    const idx = points[k % points.length];
    const p = landmarkToScene(landmarks[idx], w, h);
    const a = Math.random() * Math.PI * 2;
    const s = 0.2 + Math.random() * 0.5;
    engine.spawn(
      p.x + (Math.random() - 0.5) * 6,
      p.y + (Math.random() - 0.5) * 6,
      Math.cos(a) * s,
      Math.sin(a) * s - 0.5, // rising
      randPick(PURPLE_FLAME),
      2 + Math.random() * 3,        // TINY
      0.5 + Math.random() * 0.4
    );
  }
}

// ============ SINGLE-HAND PURPLE FLAME EMITTERS ============
// Note: sizes 2-7px (was 14-22). Counts 3x. Brightness comes from sheer density.

export function emitOpenPalm(engine, landmarks, w, h, dt) {
  const n = Math.floor(5 * dt);
  for (let k = 0; k < n; k++) {
    const f = k % 5;
    const p = landmarkToScene(landmarks[TIPS[f]], w, h);
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.2;
    const s = 1.4 + Math.random() * 2.0;
    engine.spawn(
      p.x + (Math.random() - 0.5) * 4,
      p.y + (Math.random() - 0.5) * 4,
      Math.cos(a) * s,
      Math.sin(a) * s,
      randPick(PURPLE_FLAME),
      3 + Math.random() * 4,
      0.9 + Math.random() * 0.6
    );
  }
}

let lastFist = 0;
export function emitFist(engine, landmarks, w, h, now) {
  if (now - lastFist < 280) return false;
  lastFist = now;
  const c = landmarkToScene(landmarks[9], w, h);
  const N = 600;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + Math.random() * 0.15;
    const sp = 4 + Math.random() * 8;
    engine.spawn(
      c.x, c.y,
      Math.cos(a) * sp, Math.sin(a) * sp,
      Math.random() < 0.2 ? randPick(WHITE_HOT) : randPick(PURPLE_FLAME),
      3 + Math.random() * 4,
      0.8 + Math.random() * 0.5
    );
  }
  return true;
}

export function emitVictory(engine, landmarks, w, h, dt) {
  const n = Math.floor(4 * dt);
  for (let k = 0; k < n; k++) {
    const idx = k % 2 === 0 ? 8 : 12;
    const p = landmarkToScene(landmarks[idx], w, h);
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 0.3;
    const s = 2.2 + Math.random() * 1.6;
    engine.spawn(
      p.x, p.y,
      Math.cos(a) * s, Math.sin(a) * s,
      randPick(PURPLE_FLAME),
      3 + Math.random() * 4,
      1.0 + Math.random() * 0.5
    );
  }
}

export function emitPinch(engine, pinch, dt) {
  const n = Math.floor(5 * dt);
  for (let k = 0; k < n; k++) {
    const a = Math.random() * Math.PI * 2;
    const r = 70 + Math.random() * 130;
    const px = pinch.x + Math.cos(a) * r;
    const py = pinch.y + Math.sin(a) * r;
    const tangent = a + Math.PI / 2;
    engine.spawn(
      px, py,
      Math.cos(tangent) * 1.8, Math.sin(tangent) * 1.8,
      randPick(PURPLE_FLAME),
      3 + Math.random() * 4,
      1.4,
      pinch
    );
  }
}

export function emitPointing(engine, landmarks, w, h, dt) {
  const p = landmarkToScene(landmarks[8], w, h);
  const n = Math.floor(6 * dt);
  for (let k = 0; k < n; k++) {
    engine.spawn(
      p.x + (Math.random() - 0.5) * 8,
      p.y + (Math.random() - 0.5) * 8,
      (Math.random() - 0.5) * 0.7,
      (Math.random() - 0.5) * 0.7 - 0.5,
      randPick(PURPLE_FLAME),
      3 + Math.random() * 3,
      0.9
    );
  }
}

export function emitThumbsUp(engine, landmarks, w, h, dt) {
  const p = landmarkToScene(landmarks[4], w, h);
  const n = Math.floor(3.5 * dt);
  for (let k = 0; k < n; k++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 0.4;
    const s = 1.4 + Math.random();
    engine.spawn(
      p.x, p.y,
      Math.cos(a) * s, Math.sin(a) * s,
      randPick(PURPLE_FLAME),
      3 + Math.random() * 4,
      1.3
    );
  }
}

export function emitAmbient(engine, w, h, dt) {
  const n = Math.floor(0.8 * dt);
  for (let k = 0; k < n; k++) {
    const x = (Math.random() - 0.5) * w;
    const y = (Math.random() - 0.5) * h;
    engine.spawn(
      x, y,
      (Math.random() - 0.5) * 0.4,
      (Math.random() - 0.5) * 0.4 - 0.3,
      randPick(PURPLE_FLAME),
      2 + Math.random() * 3,
      2.5 + Math.random() * 1.5
    );
  }
}

// ============ TWO-HAND EMITTERS ============

export function emitEnergyCharge(engine, mid, left, right, charge, dt) {
  // Dense purple swirl into midpoint
  const ring = Math.floor((18 + charge * 30) * dt);
  for (let k = 0; k < ring; k++) {
    const a = Math.random() * Math.PI * 2;
    const r = 80 + Math.random() * (130 + charge * 200);
    const px = mid.x + Math.cos(a) * r;
    const py = mid.y + Math.sin(a) * r;
    const tangent = a + Math.PI / 2;
    const sp = 1.0 + Math.random() * 1.4;
    engine.spawn(
      px, py,
      Math.cos(tangent) * sp,
      Math.sin(tangent) * sp,
      Math.random() < charge * 0.4 ? randPick(WHITE_HOT) : randPick(PURPLE_FLAME),
      3 + Math.random() * 4 + charge * 3,
      1.0 + Math.random() * 0.6,
      mid
    );
  }
  // Channeling streams from palms
  if (left && right) {
    const streamN = Math.floor((12 + charge * 20) * dt);
    for (let k = 0; k < streamN; k++) {
      const fromLeft = k % 2 === 0;
      const src = fromLeft ? left : right;
      const dx = mid.x - src.x;
      const dy = mid.y - src.y;
      const d = Math.hypot(dx, dy) || 1;
      const sp = 3 + Math.random() * 3.5 + charge * 2;
      engine.spawn(
        src.x + (Math.random() - 0.5) * 40,
        src.y + (Math.random() - 0.5) * 40,
        (dx / d) * sp + (Math.random() - 0.5) * 0.4,
        (dy / d) * sp + (Math.random() - 0.5) * 0.4,
        fromLeft ? PURPLE_FLAME[0] : MAGENTA_BURST[0],
        3 + Math.random() * 3,
        0.7 + Math.random() * 0.4
      );
    }
  }
}

export function emitSpiritBomb(engine, mid, charge, dt) {
  const n = Math.floor((10 + charge * 15) * dt);
  const W = 1800, H = 1200;
  for (let k = 0; k < n; k++) {
    const px = (Math.random() - 0.5) * W;
    const py = (Math.random() - 0.5) * H;
    const dx = mid.x - px;
    const dy = mid.y - py;
    const d = Math.hypot(dx, dy) || 1;
    const sp = 1.4 + Math.random() * 1.6;
    engine.spawn(
      px, py,
      (dx / d) * sp,
      (dy / d) * sp,
      Math.random() < 0.25 ? randPick(MAGENTA_BURST) : randPick(PURPLE_FLAME),
      3 + Math.random() * 4 + charge * 3,
      1.4 + Math.random() * 0.6,
      mid
    );
  }
}

export function emitTwinBeams(engine, tipA, tipB, dt) {
  const n = Math.floor(10 * dt);
  for (let k = 0; k < n; k++) {
    const tip = k % 2 === 0 ? tipA : tipB;
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 0.18;
    const s = 2.8 + Math.random() * 1.4;
    engine.spawn(
      tip.x + (Math.random() - 0.5) * 6,
      tip.y + (Math.random() - 0.5) * 6,
      Math.cos(a) * s,
      Math.sin(a) * s,
      randPick(PURPLE_FLAME),
      3 + Math.random() * 3,
      1.4 + Math.random() * 0.5
    );
  }
}

// ============ KAMEHAMEHA / WIZARD BLAST — PURPLE INFERNO ============
export function emitBeamRelease(engine, mid) {
  // L1: white-hot core
  for (let i = 0; i < 350; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 10 + Math.random() * 16;
    engine.spawn(
      mid.x, mid.y,
      Math.cos(a) * sp, Math.sin(a) * sp,
      randPick(WHITE_HOT),
      4 + Math.random() * 4,
      0.5 + Math.random() * 0.4
    );
  }
  // L2: magenta-pink body
  for (let i = 0; i < 1100; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 5 + Math.random() * 14;
    engine.spawn(
      mid.x, mid.y,
      Math.cos(a) * sp, Math.sin(a) * sp,
      randPick(MAGENTA_BURST),
      3 + Math.random() * 4,
      0.9 + Math.random() * 0.7
    );
  }
  // L3: deep purple outer flames
  for (let i = 0; i < 1400; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 3 + Math.random() * 12;
    engine.spawn(
      mid.x, mid.y,
      Math.cos(a) * sp, Math.sin(a) * sp,
      randPick(PURPLE_FLAME),
      3 + Math.random() * 4,
      1.1 + Math.random() * 0.7
    );
  }
  // L4: lingering rising violet embers
  for (let i = 0; i < 700; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 2 + Math.random() * 5;
    engine.spawn(
      mid.x + (Math.random() - 0.5) * 80,
      mid.y + (Math.random() - 0.5) * 80,
      Math.cos(a) * sp,
      Math.sin(a) * sp - 1.8, // strong upward
      randPick(PURPLE_FLAME),
      2 + Math.random() * 3,
      1.6 + Math.random() * 1.0
    );
  }
}

export const GESTURE_LABELS = {
  Open_Palm: 'Arcane Flame',
  Closed_Fist: 'Void Burst',
  Victory: 'Twin Flares',
  Pointing_Up: 'Spell Trail',
  Thumb_Up: 'Rising Pyre',
  Thumb_Down: 'Hex Drift',
  ILoveYou: 'Sigil',
  Pinch: 'Orbit Bind',
  Energy_Charge: 'CHARGING SPELL',
  Spirit_Bomb: 'STAR SUMMON',
  Twin_Beams: 'DUAL CHANNELS',
  Beam_Release: 'WIZARD BLAST!',
  None: 'At Rest',
};
