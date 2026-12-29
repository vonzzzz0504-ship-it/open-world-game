// Shoots a still as pixel art: three.js light picks a step on a hand-made colour ramp, on a grid of 3 px squares, with dark outlines.
import * as THREE from '../game/vendor/three.module.min.js';
import { hazed } from './studio.js';

export const PIXEL = 3;
const SHADES = 7;

/** An outline colour, then five colours from shadow to highlight. The shot blends them into SHADES steps. */
export const RAMPS = {
  cream: ['#3a2118', '#94603f', '#cf9f68', '#efcf97', '#fdebc4', '#fffdf0'],
  red: ['#2e0a16', '#6d1526', '#a32335', '#d13c46', '#f0706a', '#ffc0ae'],
  blue: ['#08122e', '#123066', '#1c56a6', '#2f83dc', '#66b5fa', '#c6ecff'],
  skin: ['#331412', '#7c3f2c', '#ab6240', '#cf875a', '#eaad7c', '#ffdcb0'],
  nail: ['#7c3f2c', '#b9704f', '#dc9a78', '#f3bf9f', '#ffdcc4', '#fff3e6'],
  sleeve: ['#07211f', '#0e4a48', '#157270', '#22a094', '#5cd0b4', '#c2f7da'],
  slate: ['#080a12', '#141926', '#1e2635', '#2a3547', '#3b4a5e', '#5d7086'],
  steel: ['#121826', '#3b4659', '#66758a', '#95a5b5', '#c5d2db', '#f6fbff'],
  copper: ['#2b0f0a', '#6e2c16', '#a94a20', '#d8712f', '#f7a354', '#ffe0a0'],
  ferrite: ['#050508', '#1b1a24', '#2b2a38', '#403f52', '#5d5c74', '#8f8fa8'],
  brass: ['#2c1c08', '#6f4a10', '#a9761a', '#dca52a', '#f8d255', '#fff5b5'],
  violet: ['#170a33', '#3a1c70', '#5a30a8', '#8050d8', '#ab82f5', '#e0ccff'],
  rice: ['#8c7a72', '#b3a08f', '#d6c6ac', '#efe5cf', '#fdf8ea', '#ffffff'],
  water: ['#0d2a52', '#17508c', '#2480c0', '#43b0e0', '#85dcf5', '#e0fbff'],
  wood: ['#1a0b16', '#3f1f2c', '#63313a', '#8a4a48', '#b06a58', '#d99a76'],
  wall: ['#120d28', '#1a1436', '#241b47', '#302359', '#40306f', '#574190'],
  glow: ['#5a1208', '#c43a10', '#ff7a18', '#ffb52e', '#ffe571', '#fffbe0'],
  leaf: ['#061a1c', '#0f3a34', '#1a5c4a', '#2f8059', '#5dab6c', '#b3e08f'],
  steam: ['#6f6d9c', '#6a6792', '#8d8bb3', '#b3b2d2', '#d9d9ee', '#ffffff'],
};
const NAMES = Object.keys(RAMPS);
export const GRAIN = { none: 0, speckle: 1, streak: 2, hatch: 3, mottle: 4 };

const facts = new THREE.ShaderMaterial({
  glslVersion: THREE.GLSL3, side: THREE.DoubleSide,
  uniforms: { ramp: { value: 0 }, step: { value: 0 }, grain: { value: 0 }, body: { value: 0 } },
  vertexShader: `out vec3 vView; flat out float vPart;
    void main() {
      vec4 p = vec4(position, 1.0); vPart = 0.0;
      #ifdef USE_INSTANCING
        p = instanceMatrix * p; vPart = float(gl_InstanceID);
      #endif
      p = modelViewMatrix * p; vView = p.xyz; gl_Position = projectionMatrix * p;
    }`,
  fragmentShader: `uniform float ramp, step, grain, body; in vec3 vView; flat in float vPart;
    layout(location = 0) out vec4 look; layout(location = 1) out vec4 place;
    void main() { look = vec4(ramp + 1.0, step, grain, 1.0); place = vec4(-vView.z, body, vPart, 1.0); }`,
});

/** A mesh that shows one ramp. `step` 1 to 5 fixes its brightness; 0 lets the light choose. */
export function part(geometry, ramp, { step = 0, grain = GRAIN.none, shine = 0, count = 0 } = {}) {
  if (!RAMPS[ramp]) throw new Error(`no ramp called ${ramp}`);
  const lit = hazed(new THREE.MeshStandardMaterial({ roughness: 1 - shine * 0.7, side: THREE.DoubleSide }));
  const mesh = count ? new THREE.InstancedMesh(geometry, lit, count) : new THREE.Mesh(geometry, lit);
  mesh.castShadow = !step;
  mesh.receiveShadow = true;
  const own = facts.clone();
  own.uniforms.ramp.value = NAMES.indexOf(ramp);
  own.uniforms.step.value = step;
  own.uniforms.grain.value = grain;
  own.uniforms.body.value = mesh.id;
  mesh.userData = { own };
  return mesh;
}

/** Naive surface nets: turns a signed distance function into a smooth mesh, for shapes such as hands. */
export function sculpt(distance, min, max, cell) {
  const n = min.map((lo, i) => Math.ceil((max[i] - lo) / cell) + 1);
  const at = (i, j, k) => i + n[0] * (j + n[1] * k);
  const point = (i, j, k) => [min[0] + i * cell, min[1] + j * cell, min[2] + k * cell];
  const field = new Float32Array(n[0] * n[1] * n[2]);
  for (let k = 0; k < n[2]; k += 1) for (let j = 0; j < n[1]; j += 1) for (let i = 0; i < n[0]; i += 1) field[at(i, j, k)] = distance(...point(i, j, k));
  const positions = [];
  const normals = [];
  const index = [];
  const vertex = new Map();
  for (let k = 0; k < n[2] - 1; k += 1) for (let j = 0; j < n[1] - 1; j += 1) for (let i = 0; i < n[0] - 1; i += 1) {
    const sum = [0, 0, 0];
    let hits = 0;
    for (let a = 0; a < 8; a += 1) for (let axis = 0; axis < 3; axis += 1) {
      if (a & (1 << axis)) continue;
      const b = a | (1 << axis);
      const va = field[at(i + (a & 1), j + ((a >> 1) & 1), k + (a >> 2))];
      const vb = field[at(i + (b & 1), j + ((b >> 1) & 1), k + (b >> 2))];
      if (va < 0 === vb < 0) continue;
      for (let c = 0; c < 3; c += 1) sum[c] += ((a >> c) & 1) + (c === axis ? va / (va - vb) : 0);
      hits += 1;
    }
    if (!hits) continue;
    const base = point(i, j, k);
    const p = base.map((v, c) => v + (sum[c] / hits) * cell);
    const e = cell * 0.5;
    const g = new THREE.Vector3(
      distance(p[0] + e, p[1], p[2]) - distance(p[0] - e, p[1], p[2]),
      distance(p[0], p[1] + e, p[2]) - distance(p[0], p[1] - e, p[2]),
      distance(p[0], p[1], p[2] + e) - distance(p[0], p[1], p[2] - e),
    ).normalize();
    vertex.set(at(i, j, k), positions.length / 3);
    positions.push(...p);
    normals.push(g.x, g.y, g.z);
  }
  const unit = [1, n[0], n[0] * n[1]];
  for (let k = 1; k < n[2] - 1; k += 1) for (let j = 1; j < n[1] - 1; j += 1) for (let i = 1; i < n[0] - 1; i += 1) for (let axis = 0; axis < 3; axis += 1) {
    const here = at(i, j, k);
    if (field[here] < 0 === field[here + unit[axis]] < 0) continue;
    const u = unit[(axis + 1) % 3];
    const v = unit[(axis + 2) % 3];
    const [a, b, c, d] = [here, here - u, here - u - v, here - v].map((cellAt) => vertex.get(cellAt));
    if (field[here] < 0) index.push(a, b, c, a, c, d);
    else index.push(a, c, b, a, d, c);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(index);
  return geometry;
}

const GLYPHS = {
  A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14], E: [31, 16, 16, 30, 16, 16, 31],
  F: [31, 16, 16, 30, 16, 16, 16], G: [14, 17, 16, 23, 17, 17, 15], I: [14, 4, 4, 4, 4, 4, 14], L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17], N: [17, 25, 25, 21, 19, 19, 17], P: [30, 17, 17, 30, 16, 16, 16], R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4], 0: [14, 17, 19, 21, 25, 17, 14], 1: [4, 12, 4, 4, 4, 4, 14], '°': [6, 9, 9, 6, 0, 0, 0],
  '>': [16, 24, 28, 30, 28, 24, 16], ' ': [0, 0, 0, 0, 0, 0, 0],
};

/** Writes text on the pixel grid with a dark edge. x and y are grid squares. */
export function write(ink, text, x, y, color = '#ffffff') {
  for (const [dx, dy, fill] of [[-1, 0, '#07060f'], [1, 0, '#07060f'], [0, -1, '#07060f'], [0, 1, '#07060f'], [1, 1, '#07060f'], [0, 0, color]]) {
    ink.fillStyle = fill;
    [...text].forEach((letter, i) => {
      if (!GLYPHS[letter]) throw new Error(`no glyph for ${letter}`);
      GLYPHS[letter].forEach((row, r) => { for (let c = 0; c < 5; c += 1) if (row & (16 >> c)) ink.fillRect(x + i * 6 + c + dx, y + r + dy, 1, 1); });
    });
  }
}

export function canvas(w, h) {
  const sheet = Object.assign(document.createElement('canvas'), { width: w, height: h });
  return sheet.getContext('2d');
}

/** Draws the still: `backdrop(ink, spot)` paints what shows past the meshes, `overlay(ink, spot)` paints marks over them,
 *  and `labels(ink, spot)` writes on squares of LETTER px, which stay readable on a phone. */
export const LETTER = 4;
export function shootPixels({ scene, camera, backdrop, overlay, labels }) {
  const W = innerWidth;
  const H = innerHeight;
  // The grid is fixed, so a small preview shows the same squares as the full size.
  const w = 1080 / PIXEL;
  const h = 1920 / PIXEL;
  const renderer = new THREE.WebGLRenderer({ preserveDrawingBuffer: true });
  renderer.setSize(W, H);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.BasicShadowMap;
  renderer.setClearColor(0x000000, 0);
  document.body.append(renderer.domElement);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();

  const nearest = { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
  const light = new THREE.WebGLRenderTarget(w, h, nearest);
  const info = new THREE.WebGLRenderTarget(w, h, { ...nearest, count: 2 });
  renderer.setRenderTarget(light);
  renderer.render(scene, camera);
  scene.traverse((o) => { if (o.userData.own) o.material = o.userData.own; });
  renderer.setRenderTarget(info);
  renderer.render(scene, camera);

  const texture = (ink) => Object.assign(new THREE.CanvasTexture(ink.canvas), { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
  const layer = (paint, size) => {
    const ink = canvas(1080 / size, 1920 / size);
    paint(ink, (...p) => {
      const v = new THREE.Vector3(...p).project(camera);
      return [Math.round((v.x * 0.5 + 0.5) * ink.canvas.width), Math.round((0.5 - v.y * 0.5) * ink.canvas.height)];
    });
    return { value: texture(ink) };
  };
  const ramps = canvas(SHADES + 1, NAMES.length);
  NAMES.forEach((name, row) => {
    const [edge, ...tones] = RAMPS[name].map((color) => new THREE.Color().setStyle(color, THREE.LinearSRGBColorSpace));
    for (let i = 0; i <= SHADES; i += 1) {
      const t = ((i - 1) / (SHADES - 1)) * (tones.length - 1);
      const color = i ? tones[Math.floor(t)].clone().lerp(tones[Math.min(Math.floor(t) + 1, tones.length - 1)], t % 1) : edge;
      ramps.fillStyle = `#${color.getHexString(THREE.LinearSRGBColorSpace)}`;
      ramps.fillRect(i, row, 1, 1);
    }
  });

  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: {
      light: { value: light.texture }, look: { value: info.textures[0] }, place: { value: info.textures[1] },
      ramps: { value: texture(ramps) }, rows: { value: NAMES.length }, behind: layer(backdrop, PIXEL), front: layer(overlay, PIXEL), words: layer(labels, LETTER),
    },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D light, look, place, ramps, behind, front, words; uniform float rows; varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      vec3 shade(float row, float i) { return texture2D(ramps, vec2((i + 0.5) / ${SHADES + 1}.0, 1.0 - (row - 0.5) / rows)).rgb; }
      void main() {
        ivec2 size = textureSize(look, 0);
        ivec2 at = ivec2(vUv * vec2(size));
        vec4 here = texelFetch(look, at, 0);
        vec4 spot = texelFetch(place, at, 0);
        float far = here.a > 0.0 ? spot.x : 1e5;
        vec3 c = texture2D(behind, vUv).rgb;
        if (here.a > 0.0) {
          float l = here.y > 0.0 ? 0.07 + (here.y - 1.0) * 0.215 : texelFetch(light, at, 0).r;
          // shortcut: grain sits on the screen, not on the part. Move it to object space before the camera moves.
          vec2 px = vec2(at);
          if (here.z > 3.5) l += (hash(floor(px / 3.0)) + hash(floor((px + 1.0) / 2.0)) - 1.0) * 0.07;
          else if (here.z > 2.5) l -= step(mod(px.x + px.y, 9.0), 2.0) * 0.17;
          else if (here.z > 1.5) l += (hash(vec2(floor(px.x / 13.0 + hash(vec2(px.y, 3.0)) * 9.0), px.y)) - 0.5) * 0.2;
          else if (here.z > 0.5) l += (step(0.93, hash(px)) - step(hash(floor(px / 2.0) + 7.0), 0.06)) * 0.15;
          // Edges facing the light catch a highlight, the others a shadow, and corners behind something nearer go dark.
          for (int i = 0; i < 4; i++) {
            ivec2 to = clamp(at + ivec2(i == 0 ? -1 : i == 1 ? 1 : 0, i == 2 ? 1 : i == 3 ? -1 : 0), ivec2(0), size - 1);
            vec4 its = texelFetch(place, to, 0);
            if (its.a == 0.0 || its.x > far + 0.06) l += i == 0 || i == 2 ? 0.11 : -0.11;
          }
          float hidden = 0.0;
          for (int i = 0; i < 16; i++) {
            float turn = float(i) * 0.785398;
            ivec2 to = clamp(at + ivec2(round(vec2(cos(turn), sin(turn)) * (i < 8 ? 3.0 : 7.0))), ivec2(0), size - 1);
            vec4 its = texelFetch(place, to, 0);
            float gap = far - its.x;
            if (its.a > 0.0 && gap > 0.05 && gap < 1.0) hidden += 1.0 - gap * 0.7;
          }
          l -= hidden * 0.02;
          c = shade(here.x, 1.0 + floor(clamp(l, 0.0, 0.999) * ${SHADES}.0));
        }
        // The nearest neighbour in front of this square draws its outline here; folds of one body get a softer line.
        float line = 0.0, fold = 0.0, best = far - 0.07;
        for (int i = 0; i < 4; i++) {
          ivec2 to = clamp(at + ivec2(i == 0 ? 1 : i == 1 ? -1 : 0, i == 2 ? 1 : i == 3 ? -1 : 0), ivec2(0), size - 1);
          vec4 near = texelFetch(look, to, 0);
          vec4 its = texelFetch(place, to, 0);
          if (near.a == 0.0 || its.x > best) continue;
          if (its.y == spot.y && its.z == spot.z && here.a > 0.0) { if (its.x < far - 0.16) fold = near.x; continue; }
          best = its.x; line = near.x;
        }
        if (line > 0.0) c = shade(line, 0.0);
        else if (fold > 0.0) c = shade(fold, 1.0);
        vec4 over = texture2D(front, vUv);
        c = mix(c, over.rgb, step(0.5, over.a));
        over = texture2D(words, vUv);
        gl_FragColor = vec4(mix(c, over.rgb, step(0.5, over.a)), 1.0);
      }`,
  }));
  quad.frustumCulled = false;
  renderer.setRenderTarget(null);
  renderer.render(quad, new THREE.Camera());
  renderer.getContext().finish();
}
