// The light and the air: one set of uniforms every material shares, coloured by the tide, so sky,
// sea, land and distant landmarks always agree about the hour.
import * as THREE from '../../vendor/three.module.min.js';
import { LIGHT_KEYS, MOON } from '../config.js';
import { clamp, lerp, seededRandom, smoothstep } from '../core/noise.js';

export const air = {
  uZenith: { value: new THREE.Color() },
  uMid: { value: new THREE.Color() },
  uHorizon: { value: new THREE.Color() },
  uGlow: { value: new THREE.Color() },
  uMoonColor: { value: new THREE.Color() },
  uDeep: { value: new THREE.Color() },
  uShallow: { value: new THREE.Color() },
  uMoonDir: { value: new THREE.Vector3(0, 0.3, -1).normalize() },
  uMoonRadius: { value: 0.14 },
  uTime: { value: 0 },
  uSea: { value: 0 },
  uTide: { value: 0.5 },
  uHaul: { value: 0 },
  uNoise: { value: null },
  uEye: { value: new THREE.Vector3() },
};

/** Light the scene reads each frame: the moon's key light and the sky's fill. */
export const fill = { key: new THREE.Color(), sky: new THREE.Color(), ground: new THREE.Color() };

const keys = Object.fromEntries(
  Object.entries(LIGHT_KEYS).map(([name, list]) => [name, list.map((hex) => new THREE.Color(hex))]),
);

function mixKey(out, name, t) {
  const [ebb, slack, flood] = keys[name];
  if (t < 0.5) out.lerpColors(ebb, slack, smoothstep(0.08, 0.5, t));
  else out.lerpColors(slack, flood, smoothstep(0.5, 0.94, t));
  return out;
}

/** Colour the whole world for a tide between 0 (ebb) and 1 (flood) and put the moon where it belongs. */
export function setHour(t) {
  mixKey(air.uZenith.value, 'zenith', t);
  mixKey(air.uMid.value, 'mid', t);
  mixKey(air.uHorizon.value, 'horizon', t);
  mixKey(air.uGlow.value, 'glow', t);
  mixKey(air.uMoonColor.value, 'moon', t);
  mixKey(air.uDeep.value, 'deep', t);
  mixKey(air.uShallow.value, 'shallow', t);
  mixKey(fill.key, 'key', t);
  mixKey(fill.sky, 'skyFill', t);
  mixKey(fill.ground, 'groundFill', t);
  const elevation = THREE.MathUtils.degToRad(lerp(MOON.lowElevation, MOON.highElevation, t));
  const azimuth = THREE.MathUtils.degToRad(MOON.azimuth);
  air.uMoonDir.value.set(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), -Math.cos(azimuth) * Math.cos(elevation));
  air.uMoonRadius.value = THREE.MathUtils.degToRad(lerp(MOON.lowRadius, MOON.highRadius, t));
  air.uTide.value = t;
}

/** A tiling picture of four kinds of noise, one a channel: broad, fine, streaky and speckled. */
export function makeNoiseTexture(size = 256) {
  const random = seededRandom(1177);
  const data = new Uint8Array(size * size * 4);
  const layer = (cellsX, cellsY) => {
    const grid = Float32Array.from({ length: cellsX * cellsY }, random);
    return (u, v) => {
      const x = u * cellsX;
      const y = v * cellsY;
      const xi = Math.floor(x);
      const yi = Math.floor(y);
      const fx = smoothstep(0, 1, x - xi);
      const fy = smoothstep(0, 1, y - yi);
      const at = (i, j) => grid[((yi + j) % cellsY) * cellsX + ((xi + i) % cellsX)];
      return lerp(lerp(at(0, 0), at(1, 0), fx), lerp(at(0, 1), at(1, 1), fx), fy);
    };
  };
  const stack = (sizes) => {
    const layers = sizes.map(([x, y]) => layer(x, y));
    let total = 0;
    layers.forEach((_, i) => { total += 0.5 ** i; });
    return (u, v) => layers.reduce((sum, f, i) => sum + f(u, v) * 0.5 ** i, 0) / total;
  };
  const kinds = [
    stack([[6, 6], [12, 12], [24, 24], [48, 48]]),
    stack([[20, 20], [40, 40], [80, 80]]),
    stack([[4, 24], [8, 48], [16, 96]]),
    stack([[64, 64], [128, 128]]),
  ];
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const o = (y * size + x) * 4;
      kinds.forEach((kind, c) => {
        data[o + c] = clamp((kind(x / size, y / size) - 0.5) * 1.9 + 0.5, 0, 1) * 255;
      });
    }
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/** GLSL every shader includes: the sky's colour in a direction, and what distance does to a colour. */
export const AIR_GLSL = /* glsl */ `
uniform vec3 uZenith, uMid, uHorizon, uGlow, uMoonColor, uDeep, uShallow, uMoonDir, uEye;
uniform float uMoonRadius, uTime, uSea, uTide, uHaul;
uniform sampler2D uNoise;

vec3 skyColor(vec3 dir) {
  float h = max(dir.y, 0.0);
  vec3 c = mix(uHorizon, uMid, smoothstep(0.0, 0.27, h));
  c = mix(c, uZenith, smoothstep(0.17, 0.74, h));
  float m = max(dot(dir, uMoonDir), 0.0);
  return c + uGlow * (pow(m, 6.0) * 0.16 + pow(m, 48.0) * 0.32);
}

vec3 throughAir(vec3 color, vec3 world) {
  vec3 ray = world - uEye;
  float far = length(ray);
  vec3 dir = ray / max(far, 0.001);
  float low = exp(-max(world.y, 0.0) * 0.0085);
  float haze = 1.0 - exp(-pow(far * 0.00064, 1.35) * mix(0.62, 1.0, low));
  vec3 veil = skyColor(normalize(vec3(dir.x, clamp(dir.y, 0.015, 0.12), dir.z)));
  return mix(color, veil, min(haze, 0.88));
}
`;
