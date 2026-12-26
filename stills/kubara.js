// KUBARA: a terraced valley of cubes under a stone ring, where a hooded lamplighter watches the river tortoise pass.
import * as THREE from '../game/vendor/three.module.min.js';
import { fbm, noise2, seededRandom } from '../game/src/core/noise.js';
import { hazed } from './studio.js';

const random = seededRandom(4711);
const pick = (list) => list[Math.floor(random() * list.length)];
const STRATA = [0xc9694f, 0xe09a6c, 0xf0c896, 0xb9566a, 0x86496f, 0xd98058];
const TURF = [0x3fae93, 0x4dbb98, 0x36a08f];
const LEAVES = [[0xf0665f, 0xf7897a], [0xf4a63c, 0xf9c25e], [0xd2497f, 0xe76d98]];
const LAMP = 0xffb45a;

/** Cubes on a whole-number grid, meshed with only the faces that touch air. */
class Cubes {
  cells = new Map();

  key(x, y, z) { return (x + 2048) + (y + 2048) * 4096 + (z + 2048) * 16777216; }

  set(x, y, z, color, glow = 0) { this.cells.set(this.key(Math.round(x), Math.round(y), Math.round(z)), { x: Math.round(x), y: Math.round(y), z: Math.round(z), color, glow }); }

  has(x, y, z) { return this.cells.has(this.key(x, y, z)); }

  box(x, y, z, w, h, d, color, glow) {
    for (let i = 0; i < w; i += 1) for (let j = 0; j < h; j += 1) for (let k = 0; k < d; k += 1) this.set(x + i, y + j, z + k, color, glow);
  }

  disc(x, y, z, r, color, glow) {
    for (let i = -Math.ceil(r); i <= r; i += 1) for (let k = -Math.ceil(r); k <= r; k += 1) if (Math.hypot(i, k) <= r) this.set(x + i, y, z + k, typeof color === 'function' ? color(i, k) : color, glow);
  }

  mesh(size, material) {
    const position = [];
    const normal = [];
    const color = [];
    const glow = [];
    const index = [];
    const tint = new THREE.Color();
    for (const cell of this.cells.values()) {
      const c = [cell.x, cell.y, cell.z];
      tint.set(cell.color).multiplyScalar(0.9 + random() * 0.2);
      for (let axis = 0; axis < 3; axis += 1) {
        for (const way of [0, 1]) {
          const next = [...c];
          next[axis] += way ? 1 : -1;
          if (this.has(...next)) continue;
          const first = position.length / 3;
          for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
            const p = [...c];
            p[axis] += way;
            p[(axis + 1) % 3] += a;
            p[(axis + 2) % 3] += b;
            position.push(p[0] * size, p[1] * size, p[2] * size);
            normal.push(...[0, 1, 2].map((i) => (i === axis ? way * 2 - 1 : 0)));
            color.push(tint.r, tint.g, tint.b);
            glow.push(cell.glow);
          }
          index.push(...(way ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map((i) => first + i));
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
    geometry.setAttribute('glow', new THREE.Float32BufferAttribute(glow, 1));
    geometry.setIndex(index);
    const mesh = new THREE.Mesh(geometry, material(size));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
}

/** A cube material whose edges catch light as if rounded, with a per-cube glow. */
const cubeMaterial = (options) => (size) => hazed(new THREE.MeshStandardMaterial({ vertexColors: true, ...options }), (shader) => {
  shader.uniforms.cubeSize = { value: size };
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float glow; varying float vGlow; varying vec3 vCell; varying vec3 vFace; uniform float cubeSize;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow; vCell = position / cubeSize; vFace = normal;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying float vGlow; varying vec3 vCell; varying vec3 vFace; uniform mat3 normalMatrix;')
    .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
      vec3 inCube = fract(vCell) - 0.5;
      vec3 lean = sign(inCube) * smoothstep(0.40, 0.5, abs(inCube)) * (1.0 - abs(vFace));
      normal = normalize(normalMatrix * (vFace + lean * 0.55));`)
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vGlow;');
});
const STONE = cubeMaterial({ roughness: 0.86, envMapIntensity: 0.4 });
const WATER = cubeMaterial({ roughness: 0.12, envMapIntensity: 1.1 });

const riverX = (z) => -6 * Math.sin(z * 0.047 + 0.5) - 3 * Math.sin(z * 0.12);
const riverY = (z) => 4 * Math.max(0, Math.floor((-z - 14) / 24));
const onLedge = (x, z) => z > 13 + Math.abs(x + 5) * 0.32 + noise2(x * 0.3, z * 0.3) * 1.5 && x < 14;

/** Top of the ground at a column, and whether the river runs there. */
function ground(x, z) {
  if (onLedge(x, z)) return { top: 16 + (z > 21 ? 1 : 0), river: false };
  const level = riverY(z);
  const bank = Math.abs(x - riverX(z)) - 6 - noise2(z * 0.13, 3.1) * 1.8;
  if (bank < 0) return { top: level - 1, river: true };
  const slope = bank * (0.5 + Math.max(0, -z) * 0.0035) + fbm(x * 0.045, z * 0.045, 3) * 11;
  const step = Math.max(0, slope) / 5;
  const rise = Math.floor(step) * 5 + (step % 1 > 0.82 ? 2 : 0);
  return { top: level + 1 + Math.min(rise, 34 + noise2(x * 0.06, z * 0.06) * 10 | 0), river: false };
}

function land(world, water) {
  for (let z = -170; z <= 32; z += 1) {
    const wide = 34 + Math.max(0, 20 - z) * 0.42;
    for (let x = Math.floor(-wide); x <= wide; x += 1) {
      const { top, river } = ground(x, z);
      const low = Math.min(ground(x - 1, z).top, ground(x + 1, z).top, ground(x, z + 1).top, ground(x, z - 1).top);
      const wave = noise2(x * 0.05, z * 0.05) * 2.5;
      for (let y = Math.min(low, top); y <= top; y += 1) {
        let color = STRATA[((Math.floor((y + wave) / 2) % STRATA.length) + STRATA.length) % STRATA.length];
        if (river) color = 0xe8c79a;
        else if (y === top) color = top <= riverY(z) + 1 ? 0xf1d3a2 : pick(TURF);
        else if (y === top - 1 && top > riverY(z) + 1) color = 0x24796f;
        world.set(x, y, z, color);
      }
      if (!river) continue;
      const level = riverY(z);
      const fall = riverY(z) - riverY(z + 1);
      const calm = noise2(x * 0.18, z * 0.35);
      const foam = riverY(z - 1) > level || riverY(z - 2) > level;
      water.set(x, level, z, foam && random() < 0.75 ? 0xf4fffb : calm > 0.35 ? 0x5fd6cf : calm < -0.3 ? 0x1c8fa3 : 0x2fb0b8);
      for (let y = level - 1; y >= level - fall; y -= 1) water.set(x, y, z, random() < 0.45 ? 0xe9fffb : 0x7fe3dc);
    }
  }
}

/** The stone ring at the valley's head, turf on its back and a fall from its crown. */
function ring(world, water) {
  const [cx, cy, cz, big, small] = [Math.round(riverX(-118)), 45, -118, 25, 6];
  for (let x = -34; x <= 34; x += 1) {
    for (let y = -34; y <= 34; y += 1) {
      const turn = Math.atan2(y, x);
      const thick = small * (1 + 0.28 * noise2(turn * 2.2 + 9, 4) + 0.3 * Math.max(0, -Math.sin(turn)));
      for (let z = -9; z <= 9; z += 1) {
        if (Math.hypot(Math.hypot(x, y) - big, z * 1.1) > thick + noise2(x * 0.3 + z, y * 0.3) * 0.9) continue;
        const band = Math.floor((Math.hypot(x, y) - big + 8 + noise2(turn * 5, 1) * 1.6) / 2);
        world.set(cx + x, cy + y, cz + z, STRATA[band % STRATA.length]);
      }
    }
  }
  for (const { x, y, z } of [...world.cells.values()]) if (y > cy + 4 && Math.abs(z - cz) < 10 && !world.has(x, y + 1, z)) { world.set(x, y, z, pick(TURF)); if (random() < 0.35) world.set(x, y - 1, z, 0x24796f); }
  for (let x = -2; x <= 2; x += 1) for (let y = cy + big - 4; y > 14; y -= 1) if (random() < 0.96 - Math.abs(x) * 0.12) water.set(cx + x, y, cz + 5 + (Math.abs(x) < 2 ? 1 : 0), random() < 0.6 ? 0xffffff : 0x9cebe4);
}

/** A parasol tree: a bent trunk and separate plates of leaves. */
function tree(world, x, y, z, tall, leaves = pick(LEAVES)) {
  const bend = random() < 0.5 ? -1 : 1;
  for (let i = 0; i < tall; i += 1) world.set(x + (i > tall * 0.5 ? bend : 0), y + i, z, 0x5d3a55);
  const plates = [[tall - 3, 2.3, -bend * 2], [tall, 3.7, bend], [tall + 2, 2.4, bend]];
  for (const [up, r, off] of plates) {
    world.disc(x + off, y + up, z, r, () => pick(leaves));
    for (let i = 0; i < 5; i += 1) { const a = random() * 6.28; world.set(x + off + Math.cos(a) * r, y + up - 1, z + Math.sin(a) * r, leaves[0]); }
  }
}

/** A house of drums, each floor wider than the one below, with lit windows and a stepped cap. */
function house(world, x, y, z, floors, r, cap) {
  world.disc(x, y - 1, z, r + 1.6, 0xb9566a);
  let top = y;
  for (let f = 0; f < floors; f += 1) {
    const wide = r + f * 0.5;
    for (let j = 0; j < 4; j += 1) world.disc(x, top + j, z, wide, (i, k) => (j === 3 ? 0x86496f : (i + k + f) % 7 === 0 ? 0xe6cfae : 0xf8e6c6));
    const edge = Math.floor(wide);
    for (const [i, k] of [[0, edge], [edge, 0], [-edge, 0]]) for (const j of [1, 2]) world.set(x + i, top + j, z + k, LAMP, 2.4);
    top += 4;
  }
  for (let i = 0, wide = r + floors * 0.5 + 1.6; wide > 0; i += 1, wide -= i < 2 ? 0.7 : 1.3) world.disc(x, top + i, z, wide, () => (random() < 0.25 ? cap[1] : cap[0])), world.set(x, top + i + 1, z, LAMP, 2.4);
}

function bridge(world, z) {
  const mid = Math.round(riverX(z));
  const y = riverY(z) + 4;
  for (let i = -13; i <= 13; i += 1) {
    const arch = Math.round(3.4 * Math.cos((i / 13) * 1.5));
    for (let k = -1; k <= 1; k += 1) world.set(mid + i, y + arch, z + k, i % 2 ? 0xd98058 : 0xe9a877);
    for (const k of [-2, 2]) world.set(mid + i, y + arch + 1, z + k, 0x7c4468);
    if (i % 6 === 0) for (const k of [-2, 2]) { world.box(mid + i, y + arch + 2, z + k, 1, 2, 1, 0x7c4468); world.set(mid + i, y + arch + 4, z + k, LAMP, 3); }
    if (Math.abs(i) > 10) world.box(mid + i, y - 6, z - 1, 1, 6 + arch, 3, 0xb9566a);
  }
}

/** The river tortoise, half-size cubes: a garden terrace on a walking shell. */
function tortoise() {
  const t = new Cubes();
  const skin = [0x6f79b8, 0x7d88c6];
  for (let y = 0; y < 9; y += 1) for (let x = -9; x <= 9; x += 1) for (let z = -12; z <= 12; z += 1) {
    if ((x / 9.4) ** 2 + (z / 12.4) ** 2 + (y / 9.4) ** 2 > 1) continue;
    t.set(x, y + 7, z, y === 0 ? 0xf8e6c6 : (Math.floor((x + 40) / 4) + Math.floor((z + 40) / 4)) % 2 ? 0x8d4f7c : 0xa9628c);
  }
  for (const x of [-7, 4]) for (const z of [-9, 5]) t.box(x, 0, z, 4, 8, 4, skin[0]);
  for (let i = 0; i < 13; i += 1) t.box(-2 - Math.round(i * 0.1), 7 + Math.round(i * 0.95), 11 + Math.round(Math.sin(i * 0.24) * 5), 4, 3, 4, skin[i % 2]);
  t.box(-5, 19, 14, 7, 5, 8, skin[1]);
  t.box(-4, 19, 22, 5, 3, 1, skin[0]);
  for (const x of [-5, 1]) { t.set(x, 22, 19, 0x1d1830); t.set(x, 22, 20, 0xffffff); }
  for (const x of [-6, 2]) t.box(x, 23, 14, 1, 2, 3, LEAVES[0][0]);
  t.disc(0, 16, -1, 6.3, () => pick(TURF));
  t.disc(0, 17, -2, 4, () => pick(TURF));
  tree(t, 0, 18, -2, 9, LEAVES[1]);
  for (const [x, z] of [[5, 2], [-5, 0], [3, 4], [-3, 4]]) t.set(x, 17, z, 0xffe3ec);
  return t;
}

/** The lamplighter seen from behind: a bell-shaped cloak, a leaning hood, a pack and a ring-topped staff. */
function lamplighter() {
  const p = new Cubes();
  const cloth = [0xf2b531, 0xeaa826];
  for (const x of [-4, 2]) p.box(x, 0, -1, 3, 3, 4, 0x4a2f52);
  for (let y = 2; y < 17; y += 1) {
    const r = 7.6 - y * 0.24 - (y > 13 ? (y - 13) * 0.5 : 0);
    p.disc(0, y, 0, r, (i, k) => (y === 3 ? 0xfff0cf : y === 5 ? ((i + k) % 2 ? 0xc33f5c : 0xfff0cf) : y < 6 ? 0xc33f5c : cloth[(i * 3 + k + y) % 4 === 0 ? 1 : 0]));
  }
  p.disc(0, 16, 0, 5.4, 0xc33f5c);
  for (let y = 17; y < 30; y += 1) {
    const up = y - 17;
    const r = up < 6 ? 4.9 - (up - 2.5) ** 2 * 0.06 : 4.4 - (up - 5) * 0.62;
    p.disc(-Math.round(Math.max(0, up - 6) * 0.45), y, Math.round(Math.max(0, up - 7) * 0.5), Math.max(r, 0.5), cloth[y % 3 ? 0 : 1]);
  }
  p.set(-3, 29, 4, LAMP, 5);
  p.box(-4, 6, 5, 8, 8, 4, 0x2f8f8a);
  p.box(-4, 11, 9, 8, 2, 1, 0x24706d);
  p.box(-1, 9, 9, 2, 3, 1, 0xfff0cf);
  p.box(-6, 14, 5, 12, 3, 3, 0xf0665f);
  for (const x of [-4, 3]) p.box(x, 13, 5, 1, 5, 4, 0xfff0cf);
  p.box(7, 9, -2, 3, 3, 3, 0xc33f5c);
  p.box(9, 0, -1, 1, 32, 1, 0x6b4060);
  for (let a = 0; a < 6.28; a += 0.12) p.set(9 + Math.cos(a) * 4, 36 + Math.sin(a) * 4, -1, 0x8a5478);
  p.box(8, 35, -2, 3, 3, 3, 0xffc268, 4);
  return p;
}

/** A paper lantern hung from y = 0: dark ribs, lit panes and a stepped cap. */
function hangingLantern() {
  const l = new Cubes();
  for (const [y, r] of [[-1, 1.5], [-2, 3], [-3, 4.6], [-12, 3.6], [-13, 2]]) l.disc(0, y, 0, r, 0x7c4468);
  for (let y = -11; y < -3; y += 1) l.disc(0, y, 0, y === -11 || y === -4 ? 3.6 : 4.4, (i, k) => (i === 0 || k === 0 || y === -8 ? 0xe0784a : LAMP), 1.8);
  l.box(0, -18, 0, 1, 5, 1, 0xf0665f);
  return l;
}

export function build() {
  const scene = new THREE.Scene();
  const world = new Cubes();
  const water = new Cubes();
  land(world, water);
  ring(world, water);
  for (const z of [-45, -88]) bridge(world, z);

  const houses = [[-17, -20, 3, 3], [-25, -30, 2, 3], [19, -44, 4, 3], [27, -37, 2, 3], [-21, -56, 4, 4], [-32, -62, 3, 3], [23, -72, 3, 4], [-24, -92, 3, 4], [33, -84, 4, 4]];
  const caps = [[0xd2497f, 0xe76d98], [0x5a63b5, 0x7680cf], [0xf0665f, 0xf7897a]];
  houses.forEach(([x, z, floors, r], i) => house(world, x, ground(x, z).top + 1, z, floors, r, caps[i % 3]));
  const clear = (x, z) => houses.every(([hx, hz]) => Math.hypot(x - hx, z - hz) > 8);
  for (let i = 0; i < 520; i += 1) {
    const z = Math.round(6 - random() * 165);
    const x = Math.round((random() * 2 - 1) * (34 - z * 0.38));
    const here = ground(x, z);
    if (here.river || onLedge(x, z) || here.top <= riverY(z) + 1 || !clear(x, z) || noise2(x * 0.07, z * 0.07) < -0.15 || Math.abs(x - riverX(z)) < 10) continue;
    tree(world, x, here.top + 1, z, 5 + Math.floor(random() * 5));
  }
  scene.add(world.mesh(1, STONE), water.mesh(1, WATER));

  // Flowers, grass and glowing reeds in quarter-size cubes, and eighth-size ones near the lens.
  const small = new Cubes();
  const tiny = new Cubes();
  for (let i = 0; i < 5200; i += 1) {
    const near = i < 1700;
    const x = near ? -14 + random() * 24 : (random() * 2 - 1) * 45;
    const z = near ? 12 + random() * 13 : 10 - random() * 90;
    const here = ground(Math.floor(x), Math.floor(z));
    if (here.river || (near && Math.hypot(x + 3.4, z - 17) < 1.6)) continue;
    const [plot, fine] = near ? [tiny, 8] : [small, 4];
    const y = (here.top + 1) * fine;
    const [px, pz] = [Math.floor(x * fine), Math.floor(z * fine)];
    const tall = 1 + Math.floor(random() * 3);
    if (here.top <= riverY(z) + 1) {
      if (random() < 0.25) { small.box(px, y, pz, 1, tall + 3, 1, 0x2b8a80); small.box(px, y + tall + 3, pz, 1, 2, 1, 0x7ffcf0, 3); }
    } else {
      plot.box(px, y, pz, 1, tall, 1, pick(TURF));
      if (random() < 0.4) plot.set(px, y + tall, pz, pick([0xfff3d6, 0xff9db0, 0xffd166, 0xf0665f]));
    }
  }
  scene.add(small.mesh(0.25, STONE), tiny.mesh(0.125, STONE));

  // The framing tree on the right of the ledge, with lanterns on strings.
  const frame = new Cubes();
  const bark = [0x5d3a55, 0x6c4663];
  for (let y = 0; y < 44; y += 1) frame.disc(17 - Math.round(Math.sin(y * 0.07) * 4), 32 + y, 32, 2.6 - y * 0.03 + (y < 4 ? 1.4 - y * 0.35 : 0), () => pick(bark));
  for (const [x, y, z, r] of [[11, 63, 30, 7], [18, 60, 33, 9], [4, 66, 31, 5], [14, 67, 34, 9]]) {
    for (const [up, wide] of [[0, r], [1, r - 1], [2, r - 4]]) frame.disc(x, y + up, z, wide, () => pick(LEAVES[0]));
    for (let i = 0; i < r * 4; i += 1) { const a = random() * 6.28; const q = r * (0.6 + random() * 0.38); frame.box(x + Math.cos(a) * q, y - 1 - Math.floor(random() * 2), z + Math.sin(a) * q, 1, 2, 1, LEAVES[0][0]); }
  }
  for (const [x, z, long] of [[5, 31, 7], [8, 33, 13]]) {
    frame.box(x, 65 - long, z, 1, long + 1, 1, 0x3c2a45);
    const lantern = hangingLantern().mesh(0.09, STONE);
    lantern.position.set(x / 2 + 0.25, (65 - long) / 2, z / 2 + 0.25);
    scene.add(lantern);
  }
  scene.add(frame.mesh(0.5, STONE));

  const beast = tortoise().mesh(0.62, STONE);
  beast.position.set(riverX(-23) - 0.5, -1, -23);
  beast.rotation.y = 0.5;
  scene.add(beast);
  const walker = lamplighter().mesh(0.115, STONE);
  walker.position.set(-3.4, 17, 17);
  walker.rotation.y = 0.32;
  scene.add(walker);

  // A pale ringless moon, far beyond the haze.
  const moon = new THREE.Mesh(new THREE.SphereGeometry(120, 64, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd9c4).multiplyScalar(1.15), fog: false }));
  moon.position.set(20, 330, -760);
  moon.material.transparent = true;
  moon.material.opacity = 0.55;
  hazed(moon.material, (shader) => { shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>', ''); });
  scene.add(moon);

  for (const [x, y, z, power] of [[-2.2, 21.2, 17, 18], [3, 26, 16, 26], [-17, 14, -14, 160], [18, 20, -38, 220]]) {
    const lamp = new THREE.PointLight(0xffa24d, power, 26);
    lamp.position.set(x, y, z);
    scene.add(lamp);
  }

  const camera = new THREE.PerspectiveCamera(58, 1, 0.5, 2000);
  camera.position.set(-1, 24, 31);
  camera.lookAt(-0.5, 18, -40);
  return {
    scene, camera, focus: 14, lens: 0.05, reach: 95, center: [0, 14, -48],
    sun: { from: [-0.78, 0.62, 0.12], color: 0xffc58a, power: 9, softness: 0.03 },
    sky: { zenith: 0x3f74b8, horizon: 0xffb48f, glow: 0xffb070, power: 0.82, glowPower: 0.7 },
    haze: { density: 0.0027, height: 24 }, bounce: { color: 0xc98a78, power: 0.9 }, exposure: 0.78, bloom: 0.28, vivid: 1.14,
  };
}
