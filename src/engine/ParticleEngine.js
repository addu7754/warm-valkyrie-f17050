import * as THREE from 'three';

// Procedurally generated soft glow sprite (no external assets)
function makeGlowTexture() {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0.0, 'rgba(255,255,255,1)');
  g.addColorStop(0.15, 'rgba(255,255,255,0.85)');
  g.addColorStop(0.4, 'rgba(255,255,255,0.25)');
  g.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

const VERT = `
attribute float aSize;
attribute float aLife;
attribute vec3 aColor;
varying vec3 vColor;
varying float vLife;
uniform float uPixelRatio;
void main() {
  vColor = aColor;
  vLife = aLife;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aSize * aLife * uPixelRatio;
}
`;

const FRAG = `
uniform sampler2D uMap;
varying vec3 vColor;
varying float vLife;
void main() {
  vec4 t = texture2D(uMap, gl_PointCoord);
  if (t.a < 0.01) discard;
  // Fire physics: fresh particles glow white-hot, fade toward base color
  float heat = pow(vLife, 1.6);
  vec3 hotCore = vec3(1.6, 1.45, 1.05);
  vec3 col = mix(vColor, hotCore, heat * 0.65);
  // Boost overall brightness for emissive look
  gl_FragColor = vec4(col * t.a * 2.6, t.a) * vLife;
}
`;

export class ParticleEngine {
  constructor(scene, max = 20000) {
    this.max = max;
    this.cursor = 0;

    // Backing buffers (CPU)
    this.positions = new Float32Array(max * 3);
    this.colors = new Float32Array(max * 3);
    this.sizes = new Float32Array(max);
    this.lifes = new Float32Array(max);     // 0..1
    this.maxLifes = new Float32Array(max);
    this.vels = new Float32Array(max * 2);  // 2D velocity
    this.targets = new Float32Array(max * 3); // x,y, flag(1 = has target)

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geom.setAttribute('aColor', new THREE.BufferAttribute(this.colors, 3));
    geom.setAttribute('aSize', new THREE.BufferAttribute(this.sizes, 1));
    geom.setAttribute('aLife', new THREE.BufferAttribute(this.lifes, 1));
    geom.setDrawRange(0, max);

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: makeGlowTexture() },
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
    });

    this.points = new THREE.Points(geom, mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.geom = geom;
    this.mat = mat;
  }

  setPixelRatio(pr) {
    this.mat.uniforms.uPixelRatio.value = pr;
  }

  spawn(x, y, vx, vy, color, size, life, target) {
    const i = this.cursor;
    const i3 = i * 3;
    const i2 = i * 2;
    this.positions[i3] = x;
    this.positions[i3 + 1] = y;
    this.positions[i3 + 2] = 0;
    this.colors[i3] = color[0];
    this.colors[i3 + 1] = color[1];
    this.colors[i3 + 2] = color[2];
    this.sizes[i] = size;
    this.lifes[i] = 1.0;
    this.maxLifes[i] = life;
    this.vels[i2] = vx;
    this.vels[i2 + 1] = vy;
    if (target) {
      this.targets[i3] = target.x;
      this.targets[i3 + 1] = target.y;
      this.targets[i3 + 2] = 1;
    } else {
      this.targets[i3 + 2] = 0;
    }
    this.cursor = (this.cursor + 1) % this.max;
  }

  update(dt) {
    const decay = dt / 1000;
    for (let i = 0; i < this.max; i++) {
      if (this.lifes[i] <= 0) continue;
      const i3 = i * 3;
      const i2 = i * 2;

      // Target attraction (pinch orbit)
      if (this.targets[i3 + 2] > 0.5) {
        const dx = this.targets[i3] - this.positions[i3];
        const dy = this.targets[i3 + 1] - this.positions[i3 + 1];
        const d = Math.hypot(dx, dy) || 1;
        this.vels[i2]     += (dx / d) * 0.18 * (dt / 16);
        this.vels[i2 + 1] += (dy / d) * 0.18 * (dt / 16);
        // tangent swirl
        this.vels[i2]     += (-dy / d) * 0.09 * (dt / 16);
        this.vels[i2 + 1] += (dx / d) * 0.09 * (dt / 16);
        this.vels[i2] *= 0.965;
        this.vels[i2 + 1] *= 0.965;
      } else {
        this.vels[i2] *= 0.992;
        this.vels[i2 + 1] *= 0.992;
      }

      this.positions[i3]     += this.vels[i2]     * (dt / 16);
      this.positions[i3 + 1] += this.vels[i2 + 1] * (dt / 16);

      this.lifes[i] -= decay / this.maxLifes[i];
      if (this.lifes[i] < 0) this.lifes[i] = 0;
    }

    this.geom.attributes.position.needsUpdate = true;
    this.geom.attributes.aColor.needsUpdate = true;
    this.geom.attributes.aSize.needsUpdate = true;
    this.geom.attributes.aLife.needsUpdate = true;
  }

  dispose() {
    this.geom.dispose();
    this.mat.uniforms.uMap.value.dispose();
    this.mat.dispose();
  }
}
