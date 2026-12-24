// Company on the way: gulls that wheel over the landmarks and moon-rays that leap beside a moving boat.
import * as THREE from '../../vendor/three.module.min.js';
import { MeshKit, sheetGeometry } from '../core/meshKit.js';
import { seededRandom } from '../core/noise.js';
import { printMaterial } from '../render/printMaterial.js';
import { AIR_GLSL, air } from '../render/air.js';
import { PLACES } from './atlas.js';

const GULL_VERTEX = /* glsl */ `
${AIR_GLSL}
attribute vec4 orbit;
attribute vec4 habit;
varying vec3 vWorld;
varying float vTip;
void main() {
  float round_ = habit.x + uTime * habit.y;
  vec3 at = vec3(orbit.x + cos(round_) * orbit.w, orbit.y + sin(uTime * 0.31 + habit.x * 5.0) * 4.0, orbit.z + sin(round_) * orbit.w);
  vec2 ahead = vec2(-sin(round_), cos(round_)) * sign(habit.y);
  float beat = sin(uTime * habit.z + habit.x * 9.0) * smoothstep(-0.4, 0.5, sin(uTime * 0.4 + habit.x * 3.0));
  vec3 p = position * habit.w;
  p.y += abs(position.x) * habit.w * (0.18 + beat * 0.55);
  vec3 side = vec3(-ahead.y, 0.0, ahead.x);
  vec3 world = at + side * p.x + vec3(0.0, 1.0, 0.0) * (p.y - p.x * 0.3 * sign(habit.y)) + vec3(ahead.x, 0.0, ahead.y) * p.z;
  vWorld = world;
  vTip = abs(position.x);
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;

const GULL_FRAGMENT = /* glsl */ `
${AIR_GLSL}
varying vec3 vWorld;
varying float vTip;
void main() {
  vec3 color = mix(mix(vec3(1.0), uHorizon, 0.3), vec3(0.16, 0.16, 0.26), smoothstep(0.78, 0.86, vTip));
  gl_FragColor = vec4(throughAir(color, vWorld), 1.0);
}
`;

function gulls() {
  const random = seededRandom(404);
  const wings = sheetGeometry([
    [[-1, 0, -0.16], [-0.5, 0.04, 0.12], [0, 0, 0.3], [0.5, 0.04, 0.12], [1, 0, -0.16]],
    [[-1, 0, -0.24], [-0.5, 0.04, -0.2], [0, 0, -0.36], [0.5, 0.04, -0.2], [1, 0, -0.24]],
  ]);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', wings.attributes.position);
  geometry.setIndex(wings.index);
  const orbit = [];
  const habit = [];
  for (const place of PLACES) {
    const flock = place.r > 120 ? 9 : 4;
    for (let i = 0; i < flock; i += 1) {
      orbit.push(place.x + (random() - 0.5) * 60, 24 + random() * 50, place.z + (random() - 0.5) * 60, 24 + random() * place.r * 0.5);
      habit.push(random() * 6.28, (random() < 0.5 ? -1 : 1) * (0.1 + random() * 0.12), 7 + random() * 4, 1 + random() * 0.5);
    }
  }
  geometry.instanceCount = orbit.length / 4;
  geometry.setAttribute('orbit', new THREE.InstancedBufferAttribute(new Float32Array(orbit), 4));
  geometry.setAttribute('habit', new THREE.InstancedBufferAttribute(new Float32Array(habit), 4));
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ vertexShader: GULL_VERTEX, fragmentShader: GULL_FRAGMENT, uniforms: { ...air }, side: THREE.DoubleSide }));
  mesh.frustumCulled = false;
  return mesh;
}

function rayShape() {
  const kit = new MeshKit(19);
  const rows = Array.from({ length: 7 }, (_, k) => {
    const t = k / 6;
    const half = 1.9 * Math.sin(t * Math.PI) ** 0.75 + 0.06;
    const z = 1.25 - t * 2.5;
    return [[-half, -0.05, z - half * 0.28], [-half * 0.5, 0.16, z], [0, 0.32, z], [half * 0.5, 0.16, z], [half, -0.05, z - half * 0.28]];
  });
  kit.sheet(rows, { color: ['#3f5fa0', '#6f8fd0'], smooth: true });
  kit.tube([[0, 0.18, -1.1], [0, 0.12, -2.4], [0, 0.04, -4]], [0.1, 0.06, 0.02], 4, { color: '#46558f' });
  for (const [x, z] of [[0.6, 0.1], [-0.6, 0.1], [0.4, -0.5], [-0.4, -0.5], [0, 0.6]]) kit.ball(0.13, 1, { at: [x, 0.3 - Math.abs(x) * 0.24, z], size: [1, 0.3, 1], color: '#ffe7b0', glow: 1.2, vary: 0 });
  return kit.mesh(printMaterial({ glow: true, wear: false, both: true }));
}

export class Wildlife {
  constructor(field) {
    this.field = field;
    this.group = new THREE.Group();
    this.group.add(gulls());
    this.rays = Array.from({ length: 4 }, () => {
      const mesh = rayShape();
      mesh.visible = false;
      this.group.add(mesh);
      return { mesh, clock: -1, x: 0, z: 0, heading: 0 };
    });
    this.next = 4;
    this.random = seededRandom(505);
  }

  /** Send a ray over the bow: used when a boat has been running fast in deep water. */
  leap(x, z, heading) {
    const ray = this.rays.find((r) => r.clock < 0);
    if (!ray) return;
    Object.assign(ray, { x, z, heading, clock: 0 });
  }

  update(dt, sea, boat) {
    this.next -= dt;
    if (this.next < 0 && boat.speed > 11 && sea - this.field.height(boat.x, boat.z) > 5) {
      const side = this.random() < 0.5 ? -1 : 1;
      const out = 9 + this.random() * 8;
      const ahead = 16 + this.random() * 14;
      const fx = Math.sin(boat.heading);
      const fz = -Math.cos(boat.heading);
      for (let i = 0; i < 2; i += 1) this.leap(boat.x + fx * (ahead - i * 5) - fz * side * (out + i * 3), boat.z + fz * (ahead - i * 5) + fx * side * (out + i * 3), boat.heading);
      this.next = 5 + this.random() * 7;
    }
    for (const ray of this.rays) {
      if (ray.clock < 0) continue;
      ray.clock += dt;
      const t = ray.clock / 1.7;
      ray.mesh.visible = t < 1;
      if (t >= 1) {
        ray.clock = -1;
        continue;
      }
      const run = ray.clock * 12;
      ray.mesh.position.set(ray.x + Math.sin(ray.heading) * run, sea - 1 + Math.sin(t * Math.PI) * 4.6, ray.z - Math.cos(ray.heading) * run);
      ray.mesh.rotation.set(Math.cos(t * Math.PI) * 0.75, Math.PI - ray.heading, Math.sin(t * 9) * 0.12, 'YXZ');
    }
  }
}
