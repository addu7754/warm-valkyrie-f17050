import * as THREE from 'three';

// MediaPipe hand connection pairs
const CONNECTIONS = [
  [0,1],[1,2],[2,3],[3,4],
  [0,5],[5,6],[6,7],[7,8],
  [5,9],[9,10],[10,11],[11,12],
  [9,13],[13,14],[14,15],[15,16],
  [13,17],[17,18],[18,19],[19,20],
  [0,17],
];

export class HandSkeleton {
  constructor(scene) {
    this.maxHands = 2;
    const segments = CONNECTIONS.length * this.maxHands;
    this.positions = new Float32Array(segments * 2 * 3);
    this.colors = new Float32Array(segments * 2 * 3);

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geom.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));

    const mat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.lines = new THREE.LineSegments(geom, mat);
    this.lines.frustumCulled = false;
    scene.add(this.lines);
    this.geom = geom;
    this.mat = mat;
  }

  update(handsCanvasPts) {
    // handsCanvasPts: array of arrays of {x,y} in scene coords (one per hand)
    let idx = 0;
    for (let h = 0; h < this.maxHands; h++) {
      const pts = handsCanvasPts[h];
      for (const [a, b] of CONNECTIONS) {
        const i = idx * 6;
        if (pts) {
          this.positions[i]     = pts[a].x;
          this.positions[i + 1] = pts[a].y;
          this.positions[i + 2] = 0;
          this.positions[i + 3] = pts[b].x;
          this.positions[i + 4] = pts[b].y;
          this.positions[i + 5] = 0;

          const c1 = i;
          const c2 = i + 3;
          // Wizard fire: deep orange at base → bright yellow at fingertip
          this.colors[c1]     = 1.0;
          this.colors[c1 + 1] = 0.35;
          this.colors[c1 + 2] = 0.0;
          this.colors[c2]     = 1.0;
          this.colors[c2 + 1] = 0.85;
          this.colors[c2 + 2] = 0.25;
        } else {
          this.positions[i] = this.positions[i + 1] = this.positions[i + 2] = 0;
          this.positions[i + 3] = this.positions[i + 4] = this.positions[i + 5] = 0;
        }
        idx++;
      }
    }
    this.geom.attributes.position.needsUpdate = true;
    this.geom.attributes.color.needsUpdate = true;
  }

  dispose() {
    this.geom.dispose();
    this.mat.dispose();
  }
}
