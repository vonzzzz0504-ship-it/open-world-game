// The woodblock look for everything solid: light falls in soft-edged steps, colours come from the
// vertices, the sea leaves a tide line on whatever it touches, and distance fades into the sky.
import * as THREE from '../../vendor/three.module.min.js';
import { AIR_GLSL, air } from './air.js';

/** Three flat steps of light with short, soft edges between them. */
function makeSteps() {
  const size = 128;
  const data = new Uint8Array(size);
  const edge = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a)));
  for (let i = 0; i < size; i += 1) {
    const facing = (i / (size - 1)) * 2 - 1;
    const step = 0.1 + 0.42 * edge(facing, -0.06, 0.08) + 0.48 * edge(facing, 0.4, 0.56);
    data[i] = Math.round(step * 255);
  }
  const texture = new THREE.DataTexture(data, size, 1, THREE.RedFormat);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

let steps = null;

const VERTEX_HEAD = /* glsl */ `
varying vec3 vWorld;
varying vec3 vUp;
#ifdef USE_GLOW
attribute float glow;
varying float vGlow;
#endif
#ifdef SWAY
uniform float uTime;
#endif
`;

const VERTEX_SWAY = /* glsl */ `
#ifdef SWAY
{
  vec3 root = vec3(0.0);
  #ifdef USE_INSTANCING
  root = instanceMatrix[3].xyz;
  #endif
  float lean = max(position.y, 0.0) * SWAY;
  float gust = sin(uTime * 1.3 + root.x * 0.08 + root.z * 0.05) + 0.5 * sin(uTime * 2.9 + root.x * 0.3 + position.x);
  transformed.x += gust * lean;
  transformed.z += gust * lean * 0.6;
}
#endif
`;

const VERTEX_WORLD = /* glsl */ `
{
  vec4 at = vec4(transformed, 1.0);
  vec3 up = objectNormal;
  #ifdef USE_INSTANCING
  at = instanceMatrix * at;
  up = mat3(instanceMatrix) * up;
  #endif
  vWorld = (modelMatrix * at).xyz;
  vUp = normalize(mat3(modelMatrix) * up);
  #ifdef USE_GLOW
  vGlow = glow;
  #endif
}
`;

const FRAGMENT_HEAD = /* glsl */ `
varying vec3 vWorld;
varying vec3 vUp;
#ifdef USE_GLOW
varying float vGlow;
#endif
${AIR_GLSL}
`;

/** Wear shared by land and buildings: the wet edge that follows the sea, weed below the flood mark, caustics under water. */
const TIDE_WEAR = /* glsl */ `
#ifdef TIDE_WEAR
{
  float ragged = texture2D(uNoise, vWorld.xz * 0.05 + vWorld.y * 0.021).r;
  #ifdef STAIN
  float mark = smoothstep(8.0 + ragged * 2.4, 6.4 + ragged * 1.6, vWorld.y);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.46, 0.62, 0.5) + vec3(0.0, 0.018, 0.014), mark * 0.85);
  #endif
  float wet = smoothstep(uSea + 1.5 + ragged * 1.3, uSea + 0.1, vWorld.y);
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.6, 0.64, 0.7), wet);
  float under = smoothstep(uSea - 0.1, uSea - 0.9, vWorld.y);
  float net = abs(texture2D(uNoise, vWorld.xz * 0.045 + uTime * 0.012).g - texture2D(uNoise, vWorld.xz * 0.052 - uTime * 0.011).r);
  diffuseColor.rgb += uShallow * under * smoothstep(0.07, 0.0, net) * 0.5;
}
#endif
`;

const LAND_DETAIL = /* glsl */ `
#ifdef LAND
{
  float broad = texture2D(uNoise, vWorld.xz * 0.0085).r;
  float fine = texture2D(uNoise, vWorld.xz * 0.085).g;
  float speck = texture2D(uNoise, vWorld.xz * 0.21).a;
  float cliff = smoothstep(0.83, 0.68, vUp.y);
  float near = smoothstep(150.0, 20.0, distance(vWorld, uEye));
  float grown = smoothstep(7.5, 10.5, vWorld.y) * (1.0 - cliff);
  float dapple = smoothstep(0.46, 0.54, broad * 0.6 + fine * 0.4);
  diffuseColor.rgb *= mix(1.0, mix(0.84, 1.1, dapple), grown);
  diffuseColor.rgb *= 1.0 + (speck - 0.5) * 0.24 * near * (1.0 - cliff);
  float seam = texture2D(uNoise, vec2(vWorld.y * 0.034 + broad * 0.22, 0.31 + (vWorld.x - vWorld.z) * 0.0012)).r;
  float seamFine = texture2D(uNoise, vec2(vWorld.y * 0.15, 0.7 + (vWorld.x + vWorld.z) * 0.004)).g;
  diffuseColor.rgb *= mix(1.0, mix(0.7, 1.2, smoothstep(0.4, 0.6, seam)) * mix(0.88, 1.08, smoothstep(0.42, 0.58, seamFine)), cliff);
  float flat_ = (1.0 - cliff) * smoothstep(6.5, 4.0, vWorld.y) * smoothstep(-11.0, -7.0, vWorld.y);
  float ripple = sin((vWorld.x * 0.55 + vWorld.z * 0.95) * 1.5 + broad * 26.0 + fine * 3.0);
  diffuseColor.rgb *= 1.0 - flat_ * near * smoothstep(0.35, 0.95, ripple) * 0.13;
  float pool = smoothstep(0.66, 0.7, fine * 0.55 + broad * 0.45) * flat_ * step(vWorld.y, -1.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, skyColor(vec3(0.0, 0.32, -0.94)) * 0.75, pool * 0.75);
}
#endif
`;

const RIM = /* glsl */ `
{
  vec3 toEye = normalize(uEye - vWorld);
  float edge = pow(1.0 - max(dot(toEye, normalize(vUp)), 0.0), 3.0);
  float moonSide = smoothstep(-0.1, 0.7, dot(normalize(vUp), uMoonDir));
  outgoingLight += uMoonColor * diffuseColor.rgb * edge * moonSide * 0.55;
}
`;

/**
 * A solid material. Options: `land` (terrain detail), `stain` (weed below the flood mark), `wear`
 * (wet edge and caustics, on by default), `glow` (the geometry has a glow attribute), `sway`
 * (metres of lean per metre of height), `both` (draw back faces), `blade` (light both
 * faces alike and leave out the ink line: alpha 0 tells the ink pass so).
 */
export function printMaterial({ land = false, stain = false, wear = true, glow = false, sway = 0, both = false, blade = false } = {}) {
  steps ??= makeSteps();
  const material = new THREE.MeshToonMaterial({
    vertexColors: true,
    gradientMap: steps,
    side: both ? THREE.DoubleSide : THREE.FrontSide,
  });
  material.defines = { ...material.defines };
  if (land) material.defines.LAND = 1;
  if (stain) material.defines.STAIN = 1;
  if (wear) material.defines.TIDE_WEAR = 1;
  if (glow) material.defines.USE_GLOW = 1;
  if (blade) material.defines.BLADE = 1;
  if (sway) material.defines.SWAY = sway.toFixed(4);
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, air);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERTEX_HEAD}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERTEX_SWAY}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n${VERTEX_WORLD}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAGMENT_HEAD}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${LAND_DETAIL}\n${TIDE_WEAR}`)
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n#ifdef USE_GLOW\ntotalEmissiveRadiance += vColor.rgb * vGlow;\n#endif',
      )
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n#ifdef BLADE\nnormal = normalize(vNormal);\n#endif')
      .replace('#include <opaque_fragment>', `${RIM}\n#include <opaque_fragment>`)
      .replace('#include <fog_fragment>', 'gl_FragColor.rgb = throughAir(gl_FragColor.rgb, vWorld);\n#ifdef BLADE\ngl_FragColor.a = 0.0;\n#endif');
  };
  material.customProgramCacheKey = () => JSON.stringify(material.defines);
  return material;
}
