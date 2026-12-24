// Blowholes: a ring of wet stone at any tide, and at flood a tower of white water you can ride.
import * as THREE from '../../vendor/three.module.min.js';
import { KITE } from '../config.js';
import { MeshKit } from '../core/meshKit.js';
import { ease } from '../core/noise.js';
import { AIR_GLSL, air } from '../render/air.js';
import { BLOWHOLES } from '../world/atlas.js';

const VERTEX = /* glsl */ `
varying float vUp;
varying float vRound;
varying vec3 vWorld;
void main() {
  vUp = uv.y;
  vRound = uv.x;
  vec4 at = modelMatrix * vec4(position, 1.0);
  vWorld = at.xyz;
  gl_Position = projectionMatrix * viewMatrix * at;
}
`;
const FRAGMENT = /* glsl */ `
${AIR_GLSL}
uniform float uPower;
varying float vUp;
varying float vRound;
varying vec3 vWorld;
void main() {
  float a = texture2D(uNoise, vec2(vRound * 2.0, vUp * 0.7 - uTime * 0.62)).b;
  float b = texture2D(uNoise, vec2(vRound * 4.0 + 0.3, vUp * 1.5 - uTime * 0.95)).r;
  float body = a * 0.6 + b * 0.4;
  float cut = mix(0.3, 0.74, pow(vUp, 0.8)) + (1.0 - uPower) * 0.5;
  float water = smoothstep(cut, cut + 0.035, body);
  if (water < 0.02) discard;
  vec3 c = mix(uShallow * 1.15, mix(uHorizon, vec3(1.0), 0.75), smoothstep(cut + 0.02, cut + 0.12, body));
  gl_FragColor = vec4(throughAir(c, vWorld), water * 0.9 * smoothstep(1.0, 0.8, vUp));
}
`;

export class Plumes {
  constructor(field, footing, stone) {
    this.group = new THREE.Group();
    const kit = new MeshKit(51);
    const jet = new THREE.CylinderGeometry(3.4, 1, 1, 18, 10, true).translate(0, 0.5, 0);
    this.list = BLOWHOLES.map((hole, n) => {
      const y = field.height(hole.x, hole.z);
      const rim = hole.r * 0.5;
      kit.add(new THREE.CylinderGeometry(rim, rim, 0.2, 16), { at: [hole.x, y + 0.02, hole.z], color: '#232a4c', vary: 0 });
      for (let i = 0; i < 11; i += 1) {
        const a = (i / 11) * Math.PI * 2 + n;
        const px = hole.x + Math.cos(a) * rim * 1.25;
        const pz = hole.z + Math.sin(a) * rim * 1.25;
        kit.boulder(0.62 + kit.random() * 0.35, 1, 0.25, { at: [px, field.height(px, pz) + 0.05, pz], size: [1, 0.75, 1], color: ['#6b6f8c', '#dfe3ea'] });
      }
      const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...air, uPower: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(jet, material);
      mesh.position.set(hole.x, y, hole.z);
      mesh.renderOrder = 5;
      mesh.visible = false;
      this.group.add(mesh);
      return { hole, y, mesh, material, power: 0, due: 0 };
    });
    this.group.add(kit.mesh(stone));
  }

  update(dt, sea, eye, spray) {
    for (const plume of this.list) {
      const { hole, mesh } = plume;
      const open = sea > hole.opens;
      plume.power = ease(plume.power, open ? 1 : 0, 1.4, dt);
      mesh.visible = plume.power > 0.03;
      if (!mesh.visible) continue;
      const tall = KITE.liftCeiling * hole.strength * 0.74 * plume.power;
      mesh.scale.set(hole.r * 0.42, tall, hole.r * 0.42);
      mesh.rotation.y += dt * 0.4;
      plume.material.uniforms.uPower.value = plume.power;
      if (Math.hypot(hole.x - eye.x, hole.z - eye.z) > 420) continue;
      plume.due -= dt;
      if (plume.due > 0) continue;
      plume.due = 0.06;
      spray.burst(hole.x, plume.y + 1, hole.z, 2, { color: spray.foam(), size: 0.8, spread: 3.2, up: 26 * plume.power, fall: 11, life: 2.6, box: 1.6, grow: 0.5 });
    }
  }
}
