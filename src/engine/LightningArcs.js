import * as THREE from 'three';

// Jagged arcs between two points — anime-style energy channeling
export class LightningArcs {
  constructor(scene, maxArcs = 4, segments = 14) {
    this.maxArcs = maxArcs;
    this.segments = segments;
    const verts = maxArcs * (segments - 1) * 2; // line segments
    this.positions = new Float32Array(verts * 3);
    this.colors = new Float32Array(verts * 3);

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geom.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));

    const mat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      linewidth: 2,
    });

    this.lines = new THREE.LineSegments(geom, mat);
    this.lines.frustumCulled = false;
    this.lines.visible = false;
    scene.add(this.lines);
    this.geom = geom;
    this.mat = mat;
  }

  show() { this.lines.visible = true; }
  hide() { this.lines.visible = false; }

  // Draw maxArcs arcs from `from` to `to`, jittered. charge: 0..1
  update(from, to, charge) {
    if (!from || !to) { this.hide(); return; }
    this.show();
    const intensity = 0.5 + charge * 0.5;
    const jitterAmt = 18 + charge * 22;

    let writeIdx = 0;
    for (let a = 0; a < this.maxArcs; a++) {
      const pts = [];
      for (let s = 0; s < this.segments; s++) {
        const t = s / (this.segments - 1);
        const x = from.x + (to.x - from.x) * t;
        const y = from.y + (to.y - from.y) * t;
        // Jitter perpendicular to line (zero at endpoints)
        const j = Math.sin(t * Math.PI) * (Math.random() - 0.5) * 2 * jitterAmt;
        const dx = to.x - from.x;
        const dy = to.y - from.y;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len, ny = dx / len;
        pts.push({ x: x + nx * j, y: y + ny * j });
      }
      // Write line segments
      for (let s = 0; s < this.segments - 1; s++) {
        const p1 = pts[s];
        const p2 = pts[s + 1];
        const i = writeIdx * 6;
        this.positions[i]     = p1.x;
        this.positions[i + 1] = p1.y;
        this.positions[i + 2] = 2;
        this.positions[i + 3] = p2.x;
        this.positions[i + 4] = p2.y;
        this.positions[i + 5] = 2;
        // Orange wizard lightning: deep orange → bright yellow with white-hot flickers
        const useWhite = Math.random() < 0.25 + charge * 0.35;
        const r = useWhite ? 1.0 : 1.0;
        const g = useWhite ? 0.95 : 0.4 + (s / this.segments) * 0.5;
        const b = useWhite ? 0.7 : 0.05 + (s / this.segments) * 0.15;
        this.colors[i]     = r * intensity * 1.6;
        this.colors[i + 1] = g * intensity * 1.6;
        this.colors[i + 2] = b * intensity * 1.6;
        this.colors[i + 3] = r * intensity * 1.6;
        this.colors[i + 4] = g * intensity * 1.6;
        this.colors[i + 5] = b * intensity * 1.6;
        writeIdx++;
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
