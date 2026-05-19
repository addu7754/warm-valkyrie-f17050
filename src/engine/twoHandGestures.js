// PROXIMITY + VELOCITY based two-hand classifier.
// Pose-agnostic: works regardless of palm orientation (Kamehameha pose,
// cupped hands, fists, anything — as long as both hands are tracked).
//
// Charge = hands close together
// Fire = hands separate fast
// Spirit Bomb = both hands high & wide
// Twin Beams = both index fingers up (only gesture that still needs pose)

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function fingerExtended(lm, tip, pip) {
  const wrist = lm[0];
  return dist(lm[tip], wrist) > dist(lm[pip], wrist) * 1.05;
}

function isPointingUp(lm) {
  if (!lm || lm.length < 21) return false;
  const i = fingerExtended(lm, 8, 6);
  const m = fingerExtended(lm, 12, 10);
  const r = fingerExtended(lm, 16, 14);
  const p = fingerExtended(lm, 20, 18);
  return i && !m && !r && !p;
}

function palmCenter(lm) {
  return {
    x: (lm[0].x + lm[5].x + lm[17].x) / 3,
    y: (lm[0].y + lm[5].y + lm[17].y) / 3,
  };
}

function palmRefSize(lm) {
  const dx = lm[0].x - lm[9].x;
  const dy = lm[0].y - lm[9].y;
  return Math.hypot(dx, dy);
}

// Stateful classifier — tracks distance + palm size history for thrust detection
export class TwoHandClassifier {
  constructor() {
    this.history = []; // ring buffer of {time, distRel, sizeAbs}
    this.lastTwoHandTime = 0;
  }

  // Returns { result, debug, releaseSignal }
  classify(handsLandmarks, w, h, now) {
    if (!handsLandmarks || handsLandmarks.length < 2) {
      const lostRecently = now - this.lastTwoHandTime < 300;
      this.history = [];
      return {
        result: null,
        debug: { hands: handsLandmarks?.length || 0 },
        releaseSignal: lostRecently,
      };
    }

    this.lastTwoHandTime = now;

    const a = handsLandmarks[0];
    const b = handsLandmarks[1];
    const [L, R] = (1 - a[0].x) < (1 - b[0].x) ? [a, b] : [b, a];

    const pL = palmCenter(L);
    const pR = palmCenter(R);
    const distNorm = Math.hypot(pL.x - pR.x, pL.y - pR.y);
    const sizeAbs = (palmRefSize(L) + palmRefSize(R)) / 2; // bigger = hands closer to camera
    const distRel = sizeAbs > 0 ? distNorm / sizeAbs : 999;

    // Track history (last ~250ms)
    this.history.push({ time: now, distRel, sizeAbs });
    this.history = this.history.filter(h => now - h.time < 250);

    // Velocities
    let separationVel = 0;  // distRel growth per second (hands moving apart)
    let sizeGrowth = 0;     // ratio of current size to oldest size (>1 = thrusting toward camera)
    if (this.history.length >= 3) {
      const oldest = this.history[0];
      const elapsed = (now - oldest.time) / 1000;
      if (elapsed > 0.05) {
        separationVel = (distRel - oldest.distRel) / elapsed;
        if (oldest.sizeAbs > 0.001) {
          sizeGrowth = sizeAbs / oldest.sizeAbs; // 1.0 = same, 1.5 = 50% bigger
        }
      }
    }

    // Scene-space midpoint
    const midNorm = { x: (pL.x + pR.x) / 2, y: (pL.y + pR.y) / 2 };
    const midScene = {
      x: (1 - midNorm.x) * w - w / 2,
      y: -(midNorm.y * h - h / 2),
    };
    const leftPalmScene = {
      x: (1 - pL.x) * w - w / 2,
      y: -(pL.y * h - h / 2),
    };
    const rightPalmScene = {
      x: (1 - pR.x) * w - w / 2,
      y: -(pR.y * h - h / 2),
    };

    const debug = {
      hands: 2,
      distRel: distRel.toFixed(1),
      sepVel: separationVel.toFixed(1),
      thrust: sizeGrowth.toFixed(2),
      yAvg: ((pL.y + pR.y) / 2).toFixed(2),
    };

    // KAMEHAMEHA THRUST DETECTION:
    // Fire if hands grew significantly (came toward camera) OR separated fast.
    // sizeGrowth > 1.3 = palms got 30% bigger in <250ms = forward thrust
    const thrustFire = sizeGrowth > 1.3;
    const separateFire = separationVel > 10;
    const anyRelease = thrustFire || separateFire;

    // TWIN BEAMS — only gesture still using pose (single-finger is reliable)
    if (isPointingUp(L) && isPointingUp(R)) {
      const tipL = { x: (1 - L[8].x) * w - w / 2, y: -(L[8].y * h - h / 2) };
      const tipR = { x: (1 - R[8].x) * w - w / 2, y: -(R[8].y * h - h / 2) };
      return {
        result: { name: 'Twin_Beams', mid: midScene, left: tipL, right: tipR, distRel },
        debug: { ...debug, mode: 'TWIN' },
        releaseSignal: false,
      };
    }

    // SPIRIT BOMB — both hands raised high, spread wide
    if (pL.y < 0.5 && pR.y < 0.5 && distRel > 6) {
      return {
        result: {
          name: 'Spirit_Bomb',
          mid: { x: midScene.x, y: midScene.y + h * 0.18 },
          left: leftPalmScene,
          right: rightPalmScene,
          distRel,
        },
        debug: { ...debug, mode: 'SPIRIT' },
        releaseSignal: false,
      };
    }

    // ENERGY CHARGE — hands close together (any pose)
    if (distRel < 7) {
      return {
        result: {
          name: 'Energy_Charge',
          mid: midScene,
          left: leftPalmScene,
          right: rightPalmScene,
          distRel,
        },
        debug: { ...debug, mode: 'CHARGE', fire: anyRelease ? (thrustFire ? 'THRUST' : 'SEP') : '' },
        releaseSignal: anyRelease,
      };
    }

    // Hands present but spread — check for fire signal
    return {
      result: null,
      debug: { ...debug, mode: 'WIDE', fire: anyRelease ? (thrustFire ? 'THRUST' : 'SEP') : '' },
      releaseSignal: anyRelease,
    };
  }
}
