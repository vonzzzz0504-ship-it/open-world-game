// Moon-ropes: lines of light that run from the keeper's hands, and from every lit lamp, up to the
// iron ring. Each is a ribbon turned to the eye that never gets thinner than a pen stroke.
import * as THREE from '../../vendor/three.module.min.js';
import { AIR_GLSL, air } from '../render/air.js';
import { moonRing } from '../world/sky.js';

const REACH = 1450;

const VERTEX = /* glsl */ `
${AIR_GLSL}
uniform vec3 uFrom, uTo;
uniform float uSag, uWidth, uHum;
varying float vAlong;
varying float vAcross;
varying float vMetres;
vec3 lineAt(float t) {
  float s = t * t * (0.35 + 0.65 * t);
  vec3 p = mix(uFrom, uTo, s);
  p.y -= uSag * 4.0 * s * (1.0 - s);
  p.x += uHum * sin(t * 60.0 + uTime * 46.0) * sin(3.14159 * pow(t, 0.5)) * (1.0 - t);
  return p;
}
void main() {
  float t = position.x;
  vec3 p = lineAt(t);
  vec3 ahead = normalize(lineAt(min(t + 0.01, 1.0)) - lineAt(max(t - 0.01, 0.0)));
  vec3 toEye = uEye - p;
  float far = length(toEye);
  vec3 aside = normalize(cross(ahead, toEye / max(far, 0.001)));
  p += aside * position.y * max(uWidth, far * 0.00125);
  vAlong = t;
  vAcross = position.y;
  vMetres = distance(uFrom, p);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
${AIR_GLSL}
uniform vec3 uTint;
uniform float uBright;
varying float vAlong;
varying float vAcross;
varying float vMetres;
void main() {
  float twist = 0.5 + 0.5 * sin(vMetres * mix(9.0, 0.35, smoothstep(6.0, 60.0, vMetres)) + vAcross * 1.7 - uTime * uHaul * 9.0);
  float bead = smoothstep(0.9, 1.0, sin(sqrt(vMetres) * 1.7 - uTime * (1.2 - uHaul * 5.0)));
  vec3 c = uTint * (0.72 + 0.4 * step(0.5, twist)) + vec3(1.0, 0.95, 0.8) * bead * 0.9;
  float edge = smoothstep(1.0, 0.72, abs(vAcross));
  gl_FragColor = vec4(c * (0.75 + uBright), edge * smoothstep(1.0, 0.985, vAlong) * clamp(uBright, 0.0, 1.0));
}
`;

let ribbon;
function ribbonGeometry() {
  if (ribbon) return ribbon;
  const steps = 120;
  const position = [];
  const index = [];
  for (let i = 0; i <= steps; i += 1) {
    position.push(i / steps, -1, 0, i / steps, 1, 0);
    if (i < steps) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  ribbon = new THREE.BufferGeometry();
  ribbon.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  ribbon.setIndex(index);
  return ribbon;
}

export class MoonRope {
  constructor(tint = '#ffe9b0', width = 0.05) {
    this.own = {
      uFrom: { value: new THREE.Vector3() },
      uTo: { value: new THREE.Vector3() },
      uTint: { value: new THREE.Color(tint) },
      uSag: { value: 40 },
      uWidth: { value: width },
      uHum: { value: 0 },
      uBright: { value: 0 },
    };
    this.mesh = new THREE.Mesh(ribbonGeometry(), new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: { ...air, ...this.own },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
  }

  /** Run the line from a point to the ring; `strain` 0 hangs it slack, 1 draws it singing tight. */
  update(from, eye, strain, bright) {
    this.own.uFrom.value.copy(from);
    moonRing(eye, REACH, this.own.uTo.value);
    this.own.uSag.value = 70 - 66 * strain;
    this.own.uHum.value = strain * 0.05;
    this.own.uBright.value = bright;
    this.mesh.visible = bright > 0.01;
  }
}
