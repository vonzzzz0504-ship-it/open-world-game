// The land you see: the heightfield cut into tiles, each drawn coarser the farther it lies, and
// painted by height, slope and island.
import * as THREE from '../../vendor/three.module.min.js';
import { WORLD } from '../config.js';
import { fbm, noise2, smoothstep } from '../core/noise.js';
import { printMaterial } from '../render/printMaterial.js';
import { PLACES } from './atlas.js';
import { distanceToRoad, placeAt } from './heightfield.js';

const TILE = 64;
const TILES = WORLD.cells / TILE;
/** Sample strides, near to far, and how many metres away each one takes over. */
const STRIDES = [1, 2, 4, 8];
const REACH = [190, 430, 980, Infinity];
const HIDDEN_BELOW = -13.5;

const c = (hex) => new THREE.Color(hex);
const PAINT = {
  abyss: c('#35506a'), bed: c('#5f7d6c'), weed: c('#4d7a55'), sand: c('#efd6a4'), sandPink: c('#eebf9c'), shell: c('#f7ebcb'),
  coral: c('#d9766f'), chalk: c('#f2ead6'),
};
const BIOMES = {
  meadow: { low: c('#a9b85c'), high: c('#7f9f55'), rock: c('#b98f6d'), top: c('#cdbb78') },
  heath: { low: c('#c3ad62'), high: c('#b58a72'), rock: c('#a27a69'), top: c('#d8b27e') },
  reef: { low: c('#efd6a4'), high: c('#e8c79a'), rock: c('#b3937c'), top: c('#f2ead6') },
  ochre: { low: c('#d59a55'), high: c('#c67646'), rock: c('#c4643f'), top: c('#e3a865') },
  basalt: { low: c('#8d9468'), high: c('#75708c'), rock: c('#57536f'), top: c('#9b93ad') },
  jungle: { low: c('#7ba454'), high: c('#4b8a57'), rock: c('#8a7a62'), top: c('#93b45f') },
  slate: { low: c('#9aa287'), high: c('#8790a5'), rock: c('#6f7a95'), top: c('#c5cad4') },
};

const seasoned = new THREE.Color();
const lands = PLACES.map((place) => ({ place, biome: BIOMES[place.biome] }));

/** The paint for one point of ground. */
function paintGround(out, x, z, h, steep) {
  const broad = fbm(x * 0.013, z * 0.013, 3);
  const fine = noise2(x * 0.09, z * 0.09);
  out.copy(PAINT.abyss).lerp(PAINT.bed, smoothstep(-15, -8, h));
  if (h > -9.5) {
    seasoned.copy(PAINT.sand).lerp(PAINT.sandPink, smoothstep(-0.1, 0.45, broad));
    if (h < -2) {
      const weed = smoothstep(0.16, 0.34, fbm(x * 0.03 + 9, z * 0.03, 3));
      seasoned.lerp(PAINT.weed, weed * 0.75 * smoothstep(5, 14, distanceToRoad(x, z)));
      seasoned.lerp(PAINT.coral, smoothstep(0.1, 0.55, fbm(x * 0.022 + 40, z * 0.022, 2)) * 0.38 * smoothstep(6, 20, distanceToRoad(x, z)));
    }
    out.lerp(seasoned, smoothstep(-9.5, -5.6, h));
    if (h > 0) out.lerp(PAINT.shell, smoothstep(2, 6.5, h) * 0.55);
  }
  const at = placeAt(x, z, 1.7);
  const biome = at ? lands.find((land) => land.place === at).biome : BIOMES.heath;
  const grown = smoothstep(7.1 + broad * 1.4, 9.0 + broad * 1.4, h);
  if (grown > 0) {
    seasoned.copy(biome.low).lerp(biome.high, smoothstep(-0.14, 0.2, broad + fine * 0.12));
    seasoned.lerp(biome.top, smoothstep(24, 38, h) * 0.8);
    out.lerp(seasoned, grown);
  }
  const bare = smoothstep(0.62, 0.95, steep + fine * 0.12) * smoothstep(-13, -9, h);
  if (bare > 0) out.lerp(seasoned.copy(biome.rock).offsetHSL(0, 0, fine * 0.04), bare);
  return out;
}

function gridIndex(quads) {
  const across = quads + 3;
  const index = [];
  for (let j = 0; j < quads + 2; j += 1) {
    for (let i = 0; i < quads + 2; i += 1) {
      const a = j * across + i;
      index.push(a, a + across, a + 1, a + 1, a + across, a + across + 1);
    }
  }
  return new THREE.Uint16BufferAttribute(index, 1);
}

export class Terrain {
  constructor(field) {
    this.field = field;
    this.group = new THREE.Group();
    this.material = printMaterial({ land: true });
    this.indexes = STRIDES.map((stride) => gridIndex(TILE / stride));
    this.tiles = [];
    for (let j = 0; j < TILES; j += 1) {
      for (let i = 0; i < TILES; i += 1) this.addTile(i, j);
    }
  }

  addTile(i, j) {
    let peak = -99;
    for (let v = 0; v <= TILE; v += 4) {
      for (let u = 0; u <= TILE; u += 4) peak = Math.max(peak, this.field.data[(j * TILE + v) * this.field.side + i * TILE + u]);
    }
    if (peak < HIDDEN_BELOW) return;
    const half = (TILE * WORLD.cell) / 2;
    const x = i * TILE * WORLD.cell - WORLD.half + half;
    const z = j * TILE * WORLD.cell - WORLD.half + half;
    this.tiles.push({ i, j, x, z, half, levels: STRIDES.map(() => null), shown: null });
  }

  /** Build a tile at one level of detail: a grid with a skirt one sample wide hanging from its edge. */
  build(tile, level) {
    const stride = STRIDES[level];
    const quads = TILE / stride;
    const across = quads + 3;
    const position = new Float32Array(across * across * 3);
    const normal = new Float32Array(across * across * 3);
    const color = new Float32Array(across * across * 3);
    const { data, side } = this.field;
    const paint = new THREE.Color();
    const reach = stride;
    const at = (u, v) => data[Math.min(side - 1, Math.max(0, v)) * side + Math.min(side - 1, Math.max(0, u))];
    let o = 0;
    for (let b = -1; b <= quads + 1; b += 1) {
      for (let a = -1; a <= quads + 1; a += 1) {
        const skirt = a < 0 || b < 0 || a > quads || b > quads;
        const u = tile.i * TILE + Math.min(quads, Math.max(0, a)) * stride;
        const v = tile.j * TILE + Math.min(quads, Math.max(0, b)) * stride;
        const h = at(u, v);
        const x = u * WORLD.cell - WORLD.half;
        const z = v * WORLD.cell - WORLD.half;
        const sx = (at(u + reach, v) - at(u - reach, v)) / (2 * reach * WORLD.cell);
        const sz = (at(u, v + reach) - at(u, v - reach)) / (2 * reach * WORLD.cell);
        const size = Math.hypot(sx, 1, sz);
        position[o] = x;
        position[o + 1] = skirt ? h - 1.6 * stride : h;
        position[o + 2] = z;
        normal[o] = -sx / size;
        normal[o + 1] = 1 / size;
        normal[o + 2] = -sz / size;
        paintGround(paint, x, z, h, Math.hypot(sx, sz));
        color[o] = paint.r;
        color[o + 1] = paint.g;
        color[o + 2] = paint.b;
        o += 3;
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
    geometry.setIndex(this.indexes[level]);
    geometry.computeBoundingSphere();
    const mesh = new THREE.Mesh(geometry, this.material);
    mesh.receiveShadow = true;
    mesh.castShadow = level === 0;
    mesh.visible = false;
    mesh.matrixAutoUpdate = false;
    this.group.add(mesh);
    tile.levels[level] = mesh;
    return mesh;
  }

  /** Show each tile at the detail its distance asks for, building at most `budget` new ones a frame. */
  update(eye, budget = 2) {
    let left = budget;
    for (const tile of this.tiles) {
      const dx = Math.max(0, Math.abs(eye.x - tile.x) - tile.half);
      const dz = Math.max(0, Math.abs(eye.z - tile.z) - tile.half);
      const far = Math.hypot(dx, dz);
      let level = REACH.findIndex((reach) => far < reach);
      if (!tile.levels[level]) {
        if (left > 0) {
          this.build(tile, level);
          left -= 1;
        } else {
          const ready = tile.levels.findIndex(Boolean);
          if (ready < 0) continue;
          level = tile.levels[level + 1] ? level + 1 : ready;
        }
      }
      const mesh = tile.levels[level];
      if (tile.shown === mesh) continue;
      if (tile.shown) tile.shown.visible = false;
      mesh.visible = true;
      tile.shown = mesh;
    }
    return left;
  }
}
