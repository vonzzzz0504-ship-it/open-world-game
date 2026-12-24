// The wake: two lines of foam that open out behind a moving hull and fade back into the sea.
import * as THREE from '../../vendor/three.module.min.js';
import { air } from '../render/air.js';
import { waveHeight } from '../world/ocean.js';

const LINKS = 64;
const GAP = 1.5;

const VERTEX = /* glsl */ `
attribute vec2 trail;
varying vec2 vTrail;
varying vec2 vPlan;
void main() {
  vTrail = trail;
  vPlan = position.xz;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}
`;
const FRAGMENT = /* glsl */ `
uniform sampler2D uNoise;
uniform vec3 uHorizon;
varying vec2 vTrail;
varying vec2 vPlan;
void main() {
  float across = abs(vTrail.x);
  float age = vTrail.y;
  float lace = texture2D(uNoise, vPlan * 0.11).g * 0.6 + texture2D(uNoise, vPlan * 0.031).r * 0.4;
  float arm = smoothstep(0.17, 0.05, abs(across - 0.8)) * smoothstep(0.0, 0.06, age);
  float churn = smoothstep(0.5, 0.0, across) * smoothstep(0.55, 0.0, age);
  float foam = max(arm * (1.0 - age), churn) * smoothstep(0.38 + age * 0.3, 0.46 + age * 0.3, lace + 0.08);
  gl_FragColor = vec4(mix(uHorizon, vec3(1.0), 0.7), foam * 0.82);
}
`;

export class Wake {
  constructor() {
    this.links = [];
    this.position = new Float32Array(LINKS * 2 * 3);
    this.trail = new Float32Array(LINKS * 2 * 2);
    const index = [];
    for (let i = 0; i < LINKS - 1; i += 1) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.position, 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('trail', new THREE.BufferAttribute(this.trail, 2).setUsage(THREE.DynamicDrawUsage));
    geometry.setIndex(index);
    this.mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { uNoise: air.uNoise, uHorizon: air.uHorizon }, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
  }

  /** `x, z` is the bow; `strength` 0..1 is how hard the hull is pushing. */
  update(dt, x, z, heading, strength, sea, clock, field) {
    const { links } = this;
    for (const link of links) link.age += dt;
    while (links.length && links[links.length - 1].age > 3.4) links.pop();
    const head = links[0];
    if (strength > 0.06 && (!head || Math.hypot(head.x - x, head.z - z) > GAP)) {
      links.unshift({ x, z, heading, strength, age: 0 });
      if (links.length > LINKS - 1) links.pop();
    }
    const last = links[links.length - 1];
    for (let i = 0; i < LINKS; i += 1) {
      const link = i === 0 ? { x, z, heading, strength, age: 0 } : links[Math.min(i - 1, links.length - 1)] ?? { x, z, heading, strength: 0, age: 9 };
      const age = Math.min(1, link.age / 3.4);
      const wide = 0.35 + link.age * 2.5 * (0.4 + link.strength * 0.6);
      const fade = link === last || strength + link.strength < 0.05 ? 1 : Math.max(age, 1 - link.strength * 1.6);
      for (const [k, side] of [[0, -1], [1, 1]]) {
        const px = link.x + Math.cos(link.heading) * side * wide;
        const pz = link.z + Math.sin(link.heading) * side * wide;
        const o = i * 2 + k;
        this.position[o * 3] = px;
        this.position[o * 3 + 1] = sea + waveHeight(px, pz, clock, sea - field.height(px, pz)) + 0.07;
        this.position[o * 3 + 2] = pz;
        this.trail[o * 2] = side;
        this.trail[o * 2 + 1] = fade;
      }
    }
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.geometry.attributes.trail.needsUpdate = true;
  }
}
