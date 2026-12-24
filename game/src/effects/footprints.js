// Footprints in soft sand: pressed at each step, then slowly smoothed away.
import * as THREE from '../../vendor/three.module.min.js';
import { air } from '../render/air.js';

const COUNT = 140;
const LASTS = 42;

const VERTEX = /* glsl */ `
attribute float born;
uniform float uTime;
varying vec2 vSole;
varying float vWorn;
void main() {
  vSole = position.xz;
  vWorn = clamp((uTime - born) / ${LASTS.toFixed(1)}, 0.0, 1.0);
  vec4 at = viewMatrix * instanceMatrix * vec4(position, 1.0);
  // Drawn a little nearer along the same line of sight, so the ground's own facets never bury a print.
  at.xyz *= 1.0 - 0.22 / max(length(at.xyz), 0.5);
  gl_Position = projectionMatrix * at;
}
`;

const FRAGMENT = /* glsl */ `
uniform vec3 uShade;
varying vec2 vSole;
varying float vWorn;
/** A round of the sole, pinched so that ball and heel leave separate marks. */
float pad(vec2 at, vec2 size) { return length((vSole - at) / size); }
void main() {
  float sole = min(pad(vec2(0.0, -0.32), vec2(0.62, 0.6)), pad(vec2(0.0, 0.56), vec2(0.5, 0.4)));
  float mark = smoothstep(1.0, 0.86, sole);
  // The far lip of the print catches the light and the near one lies in shade.
  float lip = smoothstep(1.32, 1.08, sole) - mark;
  float strength = max(mark * 0.8, lip * 0.45) * (1.0 - vWorn * vWorn);
  if (strength < 0.02) discard;
  gl_FragColor = vec4(mix(uShade * 3.6, uShade, mark), strength);
}
`;

export class Footprints {
  constructor() {
    this.next = 0;
    this.side = 1;
    this.born = new THREE.InstancedBufferAttribute(new Float32Array(COUNT).fill(-1e4), 1);
    const geometry = new THREE.PlaneGeometry(2, 2.6).rotateX(-Math.PI / 2);
    geometry.setAttribute('born', this.born);
    this.shade = new THREE.Color();
    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: { uTime: air.uTime, uShade: { value: this.shade } },
      transparent: true,
      depthWrite: false,
    });
    this.mesh = new THREE.InstancedMesh(geometry, material, COUNT);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    for (let i = 0; i < COUNT; i += 1) this.mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0));
    this.spot = new THREE.Object3D();
    this.spot.rotation.order = 'YXZ';
  }

  /** One foot down at x, z, heading the way the walker faces; the print lies along the slope. */
  press(x, z, heading, field) {
    this.side = -this.side;
    const px = x + Math.cos(heading) * 0.2 * this.side;
    const pz = z + Math.sin(heading) * 0.2 * this.side;
    const reach = 0.4;
    const ahead = field.height(px + Math.sin(heading) * reach, pz - Math.cos(heading) * reach);
    const behind = field.height(px - Math.sin(heading) * reach, pz + Math.cos(heading) * reach);
    const right = field.height(px + Math.cos(heading) * reach, pz + Math.sin(heading) * reach);
    const left = field.height(px - Math.cos(heading) * reach, pz - Math.sin(heading) * reach);
    const { spot } = this;
    spot.position.set(px, Math.max(field.height(px, pz), (ahead + behind) / 2) + 0.03, pz);
    spot.rotation.set(Math.atan2(ahead - behind, reach * 2), -heading, Math.atan2(right - left, reach * 2));
    spot.scale.set(0.21, 1, 0.26);
    spot.updateMatrix();
    this.mesh.setMatrixAt(this.next, spot.matrix);
    this.born.setX(this.next, air.uTime.value);
    this.mesh.instanceMatrix.needsUpdate = true;
    this.born.needsUpdate = true;
    this.next = (this.next + 1) % COUNT;
  }

  /** Prints are the colour of damp sand at this hour. */
  update() {
    this.shade.copy(air.uMid.value).lerp(air.uHorizon.value, 0.35).multiplyScalar(0.34);
  }
}
