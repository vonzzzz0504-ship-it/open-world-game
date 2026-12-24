// The sea: one sheet that rides up and down with the tide. It reads the ground's height, so foam,
// shallows and sandbars appear exactly where the land is; hulls and swimmers ride the same waves.
import * as THREE from '../../vendor/three.module.min.js';
import { WORLD } from '../config.js';
import { smoothstep } from '../core/noise.js';
import { AIR_GLSL, air } from '../render/air.js';

/** The swell: [east, south, waves per metre, metres high, speed]. */
const SWELL = [
  [0.32, 0.95, 0.052, 0.34, 0.95],
  [-0.71, 0.7, 0.083, 0.2, 1.25],
  [0.93, 0.37, 0.131, 0.11, 1.6],
  [-0.2, -0.98, 0.21, 0.055, 2.1],
];

/** Height of the waves above the tide at a point, over water `depth` metres deep. */
export function waveHeight(x, z, time, depth = 20) {
  let h = 0;
  for (const [dx, dz, k, size, speed] of SWELL) h += Math.sin((x * dx + z * dz) * k * 6.2832 * 0.32 + time * speed) * size;
  return h * smoothstep(0.2, 5, depth);
}

const SWELL_GLSL = SWELL.map(
  ([dx, dz, k, size, speed]) => `swell(h, tilt, p, vec2(${dx.toFixed(3)}, ${dz.toFixed(3)}), ${(k * 6.2832 * 0.32).toFixed(5)}, ${size.toFixed(4)}, ${speed.toFixed(3)});`,
).join('\n  ');

const SEA_VERTEX = /* glsl */ `
${AIR_GLSL}
uniform sampler2D uGround;
uniform float uHalf;
varying vec3 vWorld;
varying vec2 vTilt;
varying float vCalm;

void swell(inout float h, inout vec2 tilt, vec2 p, vec2 dir, float k, float size, float speed) {
  float phase = dot(p, dir) * k + uTime * speed;
  h += sin(phase) * size;
  tilt += dir * cos(phase) * size * k;
}

void main() {
  vec4 at = modelMatrix * vec4(position, 1.0);
  vec2 p = at.xz;
  float h = 0.0;
  vec2 tilt = vec2(0.0);
  ${SWELL_GLSL}
  vec2 uv = p / (uHalf * 2.0) + 0.5;
  float ground = texture2D(uGround, uv).r;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) ground = -28.0;
  float calm = smoothstep(0.2, 5.0, uSea - ground) * smoothstep(420.0, 90.0, distance(p, uEye.xz));
  at.y = uSea + h * calm;
  vWorld = at.xyz;
  vTilt = tilt * calm;
  vCalm = calm;
  gl_Position = projectionMatrix * viewMatrix * at;
}
`;

const SEA_FRAGMENT = /* glsl */ `
${AIR_GLSL}
uniform sampler2D uGround;
uniform float uHalf;
varying vec3 vWorld;
varying vec2 vTilt;
varying float vCalm;

float groundAt(vec2 p) {
  vec2 uv = p / (uHalf * 2.0) + 0.5;
  vec2 inside = step(vec2(0.0), uv) * step(uv, vec2(1.0));
  return mix(-28.0, texture2D(uGround, uv).r, inside.x * inside.y);
}

void main() {
  vec2 p = vWorld.xz;
  float far = distance(vWorld, uEye);
  float near = smoothstep(260.0, 20.0, far);
  vec4 broad = texture2D(uNoise, p * 0.0042 + uTime * 0.0011);
  vec4 chop = texture2D(uNoise, p * 0.021 + vec2(uTime * 0.008, -uTime * 0.005));
  vec4 fine = texture2D(uNoise, p * 0.083 - vec2(uTime * 0.013, uTime * 0.017));
  float depth = vWorld.y - groundAt(p);
  float wobble = (chop.r - 0.5) * 1.6 + (broad.r - 0.5) * 1.4;

  // Colour falls away in steps, like pulls of the same blue ink.
  float d = depth + wobble * smoothstep(0.4, 3.0, depth);
  vec3 water = mix(uShallow * 1.16 + 0.05, uShallow, smoothstep(0.9, 1.5, d));
  water = mix(water, mix(uShallow, uDeep, 0.38), smoothstep(3.0, 3.9, d));
  water = mix(water, mix(uShallow, uDeep, 0.7), smoothstep(6.6, 8.0, d));
  water = mix(water, uDeep, smoothstep(12.0, 14.5, d));

  vec2 tilt = vTilt + (chop.rg - 0.5) * 0.1 * (0.5 + 0.5 * near) + (fine.rg - 0.5) * 0.13 * near;
  vec3 normal = normalize(vec3(-tilt.x, 1.0, -tilt.y));
  vec3 toEye = normalize(uEye - vWorld);
  float facing = max(dot(normal, toEye), 0.0);
  float mirror = 0.03 + 0.62 * pow(1.0 - facing, 4.0);
  vec3 bounced = reflect(-toEye, normal);
  bounced.y = abs(bounced.y);
  water = mix(water, skyColor(bounced), mirror);

  // Carved wave lines: thin crests that come and go in patches.
  float carve = texture2D(uNoise, vec2(p.x * 0.011 + uTime * 0.0016, p.y * 0.034 + uTime * 0.003)).r + vTilt.y * 0.25;
  float thick = 0.006 + 0.75 * fwidth(carve);
  float line = max(smoothstep(thick * 2.0, thick * 0.6, abs(carve - 0.44)), 0.7 * smoothstep(thick * 2.0, thick * 0.6, abs(carve - 0.6)));
  float patches = smoothstep(0.52, 0.72, broad.g * 0.5 + broad.r * 0.5);
  water += (uHorizon * 0.42) * line * patches * smoothstep(600.0, 40.0, far) * smoothstep(1.5, 5.0, depth);

  // The moon's road: a broken path of light from the horizon to your feet.
  vec3 halfway = normalize(uMoonDir + toEye);
  float shine = max(dot(normalize(vec3(-tilt.x * 1.5, 1.0, -tilt.y * 0.7)), halfway), 0.0);
  float road = pow(shine, 60.0);
  float dashes = texture2D(uNoise, vec2(p.x * 0.031 + chop.r * 0.05, p.y * 0.15 - uTime * 0.02)).r * 0.55 + texture2D(uNoise, vec2(p.x * 0.09, p.y * 0.4 + uTime * 0.03)).g * 0.45;
  float bar = mix(0.8, 0.5, road);
  float glint = smoothstep(bar, bar + 0.02 + fwidth(dashes), dashes);
  water += uMoonColor * road * (0.12 + 0.85 * glint);

  // Foam: a bright lip at the shore, lines rolling in, and streaks when the moon is being hauled.
  float lace = chop.g * 0.55 + fine.r * 0.45;
  float lip = smoothstep(0.55 + lace * 0.6, 0.1, depth);
  float roll = fract(depth * 0.42 + uTime * 0.13 + broad.r * 1.4);
  float lines = smoothstep(0.86, 0.95, roll) * smoothstep(0.42, 0.58, lace) * smoothstep(4.6, 0.8, depth);
  float drag = abs(uHaul) * smoothstep(0.66, 0.74, texture2D(uNoise, p * vec2(0.013, 0.05) + vec2(0.0, uTime * 0.05 * sign(uHaul))).b) * smoothstep(14.0, 1.0, depth);
  float foam = clamp(lip + lines * 0.85 + drag * 0.55, 0.0, 1.0) * smoothstep(1500.0, 500.0, far);
  water = mix(water, mix(uHorizon, vec3(1.0), 0.6) * 0.98, foam);

  float clear = smoothstep(0.0, 3.4, depth) * 0.52 + 0.42 + mirror * 0.4;
  float alpha = clamp(max(clear, foam), 0.0, 1.0);
  alpha = mix(alpha, 1.0, smoothstep(3.0, 7.0, depth));
  gl_FragColor = vec4(throughAir(water, vWorld), alpha);
}
`;

/** A disc of rings, close together at the middle and wide at the rim, that travels with the camera. */
function seaDisc() {
  const rings = 96;
  const spokes = 180;
  const position = [0, 0, 0];
  const index = [];
  for (let r = 1; r <= rings; r += 1) {
    const radius = 1.2 * r + 5200 * (r / rings) ** 5.2;
    for (let s = 0; s < spokes; s += 1) {
      const angle = (s / spokes) * Math.PI * 2;
      position.push(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
    }
  }
  for (let s = 0; s < spokes; s += 1) index.push(0, 1 + ((s + 1) % spokes), 1 + s);
  for (let r = 0; r < rings - 1; r += 1) {
    for (let s = 0; s < spokes; s += 1) {
      const a = 1 + r * spokes + s;
      const b = 1 + r * spokes + ((s + 1) % spokes);
      index.push(a, b, a + spokes, b, b + spokes, a + spokes);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  return geometry;
}

export class Ocean {
  constructor(field) {
    const halves = new Uint16Array(field.data.length);
    for (let i = 0; i < halves.length; i += 1) halves[i] = THREE.DataUtils.toHalfFloat(field.data[i]);
    const ground = new THREE.DataTexture(halves, field.side, field.side, THREE.RedFormat, THREE.HalfFloatType);
    ground.magFilter = THREE.LinearFilter;
    ground.minFilter = THREE.LinearFilter;
    ground.needsUpdate = true;
    this.material = new THREE.ShaderMaterial({
      vertexShader: SEA_VERTEX,
      fragmentShader: SEA_FRAGMENT,
      transparent: true,
      uniforms: { ...air, uGround: { value: ground }, uHalf: { value: WORLD.half } },
    });
    this.mesh = new THREE.Mesh(seaDisc(), this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
  }

  update(eye) {
    this.mesh.position.set(eye.x, 0, eye.z);
  }
}
