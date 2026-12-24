// The sky and the great moon: a painted dome with banked clouds, stars that come out at flood, and a
// moon with an iron ring in it, because someone long ago meant for it to be pulled.
import * as THREE from '../../vendor/three.module.min.js';
import { AIR_GLSL, air } from '../render/air.js';

const SKY_VERTEX = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 at = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0);
  gl_Position = at.xyww;
}
`;

const SKY_FRAGMENT = /* glsl */ `
${AIR_GLSL}
varying vec3 vDir;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

/** The moon's face at p, where 1 is its rim: pale highlands, darker seas and rayed craters. */
vec3 moonFace(vec2 p) {
  float r = length(p);
  vec2 bulge = p * (1.0 + 0.22 * r * r);
  float seas = texture2D(uNoise, bulge * 0.115 + vec2(0.33, 0.71)).r;
  float shore = texture2D(uNoise, bulge * 0.42 + 0.2).g;
  float dark = smoothstep(0.44, 0.48, seas + (shore - 0.5) * 0.14);
  float dim = smoothstep(0.57, 0.61, seas + (shore - 0.5) * 0.1);
  vec3 face = uMoonColor * 1.02;
  face = mix(face, uMoonColor * mix(vec3(0.82, 0.62, 0.55), vec3(0.62, 0.73, 0.88), uTide), dark * 0.9);
  face = mix(face, uMoonColor * mix(vec3(0.68, 0.45, 0.46), vec3(0.45, 0.56, 0.78), uTide), dim * 0.8);
  for (int i = 0; i < 9; i += 1) {
    float n = float(i);
    vec2 c = (vec2(hash(vec2(n, 1.7)), hash(vec2(n, 8.3))) - 0.5) * 1.5;
    float size = 0.045 + 0.1 * hash(vec2(n, 4.1));
    float d = length(bulge - c) / size;
    face *= 1.0 - 0.2 * smoothstep(1.0, 0.82, d);
    face *= 1.0 + 0.16 * smoothstep(0.2, 0.0, abs(d - 1.02));
  }
  return face * mix(1.0, 0.84, smoothstep(0.72, 1.0, r));
}

/** Long flat clouds with one hard edge, lit from the moon's side. */
vec4 cloudBank(vec3 dir) {
  float h = dir.y;
  // Whole turns of the noise go once round the sky, so the banks meet themselves in the south.
  float round = atan(dir.x, -dir.z) / 6.2831853;
  float drift = uTime * 0.00013;
  float shape = textureLod(uNoise, vec2(round + drift, h * 1.275) + 0.13, 0.0).b * 0.62 + textureLod(uNoise, vec2(round * 4.0 + drift * 2.8, h * 3.75), 0.0).r * 0.38;
  float band = smoothstep(0.02, 0.09, h) * smoothstep(0.62, 0.2, h);
  float body = smoothstep(0.56, 0.585, shape * (0.62 + 0.5 * band));
  float core = smoothstep(0.64, 0.665, shape * (0.62 + 0.5 * band));
  float moonward = pow(max(dot(dir, uMoonDir), 0.0), 5.0);
  vec3 lit = mix(uHorizon, vec3(1.0), 0.22) * (0.9 + 0.35 * moonward);
  vec3 shade = mix(uMid, uHorizon, 0.32) * 0.94;
  return vec4(mix(lit, shade, core), body * band * 0.86);
}

void main() {
  vec3 dir = normalize(vDir);
  vec3 color = skyColor(dir);

  vec2 cell = vec2(atan(dir.x, dir.z) * 46.0, asin(clamp(dir.y, -1.0, 1.0)) * 46.0);
  vec2 id = floor(cell);
  vec2 spot = fract(cell) - 0.5 - (vec2(hash(id), hash(id + 9.1)) - 0.5) * 0.7;
  float star = smoothstep(0.09, 0.0, length(spot)) * step(0.8, hash(id + 3.7));
  float twinkle = 0.65 + 0.35 * sin(uTime * (1.0 + 3.0 * hash(id + 5.5)) + 40.0 * hash(id));
  color += vec3(0.95, 0.97, 1.0) * star * twinkle * smoothstep(0.1, 0.45, dir.y) * (0.16 + 0.95 * smoothstep(0.35, 0.9, uTide));

  // Halo rings, printed thin, then the moon over them.
  vec3 east = normalize(cross(vec3(0.0, 1.0, 0.0), uMoonDir));
  vec3 north = cross(uMoonDir, east);
  float ahead = dot(dir, uMoonDir);
  vec2 face = vec2(-dot(dir, east), dot(dir, north)) / (max(ahead, 0.001) * tan(uMoonRadius));
  float r = length(face);
  float lit = step(0.0, ahead);
  float pixel = fwidth(r) * 1.2;
  color += uGlow * lit * (0.2 * smoothstep(1.9, 1.0, r) + 0.05 * smoothstep(0.03, 0.0, abs(r - 1.55)) + 0.035 * smoothstep(0.03, 0.0, abs(r - 2.1)));
  float disc = lit * smoothstep(1.0 + pixel, 1.0 - pixel, r);
  if (disc > 0.0) color = mix(color, moonFace(face), disc);

  // The ring it is hauled by.
  float hoop = abs(length(face - vec2(0.0, -0.9)) - 0.2);
  float iron = lit * smoothstep(0.045 + pixel, 0.045 - pixel, hoop);
  vec3 metal = mix(vec3(0.15, 0.09, 0.15), uMoonColor * 0.62, smoothstep(-1.0, -0.72, face.y) * 0.6);
  color = mix(color, metal, iron);
  float stud = lit * smoothstep(0.085 + pixel, 0.085 - pixel, length(face - vec2(0.0, -0.72)));
  color = mix(color, metal * 0.8, stud);

  vec4 cloud = cloudBank(dir);
  color = mix(color, cloud.rgb, cloud.a * mix(1.0, 0.16, lit * smoothstep(1.5, 0.96, r)));
  gl_FragColor = vec4(color, 1.0);
}
`;

export class Sky {
  constructor() {
    const material = new THREE.ShaderMaterial({
      vertexShader: SKY_VERTEX,
      fragmentShader: SKY_FRAGMENT,
      uniforms: { ...air },
      side: THREE.BackSide,
      depthWrite: false,
      depthFunc: THREE.LessEqualDepth,
    });
    this.mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(100, 4), material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }
}

/** Where the moon's iron ring hangs in the world, seen from `eye`, for ropes to run to. */
export function moonRing(eye, distance, out = new THREE.Vector3()) {
  const dir = air.uMoonDir.value;
  const drop = Math.tan(air.uMoonRadius.value) * 1.08;
  const flat = Math.hypot(dir.x, dir.z);
  out.set(dir.x + (dir.x / flat) * dir.y * drop, dir.y - flat * drop, dir.z + (dir.z / flat) * dir.y * drop);
  return out.multiplyScalar(distance).add(eye);
}
