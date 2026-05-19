import * as THREE from 'three';

const VERT = `
varying vec3 vPos;
varying vec3 vNormal;
void main() {
  vPos = position;
  vNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FRAG = `
varying vec3 vPos;
varying vec3 vNormal;
uniform float uTime;
uniform float uCharge;
uniform vec3 uColorA;
uniform vec3 uColorB;

// Simple 3D noise
float hash(vec3 p) {
  return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
}
float noise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n = mix(
    mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
        mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
        mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
    f.z);
  return n;
}

void main() {
  // Fresnel rim
  vec3 viewDir = vec3(0.0, 0.0, 1.0);
  float fres = pow(1.0 - max(dot(vNormal, viewDir), 0.0), 2.0);

  // Animated noise core
  float n = noise(vPos * 3.0 + vec3(uTime * 0.8));
  float core = smoothstep(0.3, 0.8, n);

  vec3 col = mix(uColorA, uColorB, fres);
  col += core * uColorB * 0.6;
  col += fres * 1.8;

  // Charge brightens & shifts to white/gold
  col = mix(col, vec3(1.6, 1.4, 0.9), uCharge * 0.6);

  float alpha = mix(0.55, 1.0, fres) * (0.4 + uCharge * 0.6);
  gl_FragColor = vec4(col * (1.0 + uCharge * 1.5), alpha);
}
`;

export class EnergyOrb {
  constructor(scene) {
    const geom = new THREE.SphereGeometry(40, 32, 32);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uCharge: { value: 0 },
        uColorA: { value: new THREE.Color(0xff5a00) },  // deep orange rim
        uColorB: { value: new THREE.Color(0xffe080) },  // bright yellow-gold core
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.mesh = new THREE.Mesh(geom, mat);
    this.mesh.visible = false;
    this.mesh.position.z = 1;
    scene.add(this.mesh);
    this.mat = mat;
    this.geom = geom;
    this.baseScale = 1;
  }

  show() { this.mesh.visible = true; }
  hide() { this.mesh.visible = false; }

  update(dt, position, charge) {
    this.mat.uniforms.uTime.value += dt * 0.001;
    this.mat.uniforms.uCharge.value = charge;
    if (position) {
      this.mesh.position.x = position.x;
      this.mesh.position.y = position.y;
    }
    const s = 0.7 + charge * 1.6 + Math.sin(this.mat.uniforms.uTime.value * 6) * 0.06 * charge;
    this.mesh.scale.setScalar(s);
  }

  dispose() {
    this.geom.dispose();
    this.mat.dispose();
  }
}
