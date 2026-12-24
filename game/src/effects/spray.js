// Small bright things in the air: spray, sand, blowhole plumes, sparks from a lit lamp. One pool of
// flat discs, moved on the processor and drawn in a single call.
import * as THREE from '../../vendor/three.module.min.js';
import { air } from '../render/air.js';

const COUNT = 900;

const VERTEX = /* glsl */ `
attribute vec4 tint;
attribute float size;
uniform float uPixels;
varying vec4 vTint;
void main() {
  vTint = tint;
  vec4 at = viewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * at;
  gl_PointSize = min(size * uPixels / max(-at.z, 0.2), 90.0);
}
`;

const FRAGMENT = /* glsl */ `
varying vec4 vTint;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float body = smoothstep(1.0, 0.86, r);
  if (body * vTint.a < 0.01) discard;
  gl_FragColor = vec4(vTint.rgb * (1.0 + 0.25 * smoothstep(0.6, 0.0, r)), body * vTint.a);
}
`;

export class Spray {
  constructor() {
    this.position = new Float32Array(COUNT * 3).fill(-9999);
    this.tint = new Float32Array(COUNT * 4);
    this.size = new Float32Array(COUNT);
    this.velocity = new Float32Array(COUNT * 3);
    this.life = new Float32Array(COUNT);
    this.span = new Float32Array(COUNT).fill(1);
    this.fall = new Float32Array(COUNT);
    this.grow = new Float32Array(COUNT);
    this.next = 0;
    this.pixels = { value: 700 };
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.position, 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('tint', new THREE.BufferAttribute(this.tint, 4).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.Points(geometry, new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { uPixels: this.pixels }, transparent: true, depthWrite: false }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
    this.shade = new THREE.Color();
  }

  /** Throw `count` discs from a point: `spread` sideways and `up` metres a second, `fall` gravity. */
  burst(x, y, z, count, { color = '#ffffff', size = 0.22, spread = 2, up = 3, fall = 9, life = 0.8, grow = 0, vx = 0, vz = 0, box = 0.2, alpha = 0.9 } = {}) {
    this.shade.set(color);
    for (let n = 0; n < count; n += 1) {
      const i = this.next;
      this.next = (this.next + 1) % COUNT;
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random());
      this.position.set([x + Math.cos(a) * box * r, y + Math.random() * box * 0.5, z + Math.sin(a) * box * r], i * 3);
      this.velocity.set([vx + Math.cos(a) * spread * r, up * (0.45 + Math.random() * 0.75), vz + Math.sin(a) * spread * r], i * 3);
      this.tint.set([this.shade.r, this.shade.g, this.shade.b, alpha], i * 4);
      this.size[i] = size * (0.6 + Math.random() * 0.8);
      this.span[i] = life * (0.6 + Math.random() * 0.7);
      this.life[i] = this.span[i];
      this.fall[i] = fall;
      this.grow[i] = grow;
    }
  }

  update(dt, camera, height) {
    this.pixels.value = height / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / 2;
    const { position, velocity, life } = this;
    for (let i = 0; i < COUNT; i += 1) {
      if (life[i] <= 0) continue;
      life[i] -= dt;
      const o = i * 3;
      if (life[i] <= 0) {
        position[o + 1] = -9999;
        continue;
      }
      velocity[o + 1] -= this.fall[i] * dt;
      position[o] += velocity[o] * dt;
      position[o + 1] += velocity[o + 1] * dt;
      position[o + 2] += velocity[o + 2] * dt;
      this.size[i] += this.grow[i] * dt;
      this.tint[i * 4 + 3] = Math.min(this.tint[i * 4 + 3], (life[i] / this.span[i]) * 1.6);
    }
    for (const name of ['position', 'tint', 'size']) this.mesh.geometry.attributes[name].needsUpdate = true;
  }

  /** The colour spray should be at this hour. */
  foam() {
    return this.shade.copy(air.uHorizon.value).lerp(new THREE.Color(1, 1, 1), 0.65).getHex();
  }
}
