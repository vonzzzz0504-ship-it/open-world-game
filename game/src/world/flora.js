// Everything that grows: grass, flowers and trees above the flood mark, coral gardens and kelp below
// it. Each kind is one instanced mesh, refilled from small seeded patches as the camera travels.
import * as THREE from '../../vendor/three.module.min.js';
import { MeshKit, boulderGeometry, smoothPath } from '../core/meshKit.js';
import { fbm, noise2, seededRandom } from '../core/noise.js';
import { printMaterial } from '../render/printMaterial.js';
import { START, TERRACES } from './atlas.js';
import { distanceToRoad, placeAt } from './heightfield.js';

function grassShape() {
  const kit = new MeshKit(1);
  for (let i = 0; i < 11; i += 1) {
    const a = i * 2.4;
    const out = 0.09 * Math.sqrt(i);
    const x = Math.cos(a) * out;
    const z = Math.sin(a) * out;
    const tall = 0.52 - out * 0.45 + (i % 3) * 0.05;
    const lean = 0.06 + out * 0.55;
    const [tx, tz] = [x + Math.cos(a) * lean, z + Math.sin(a) * lean];
    const [sx, sz] = [-Math.sin(a + 0.7) * 0.034, Math.cos(a + 0.7) * 0.034];
    kit.sheet([[[x - sx, -0.05, z - sz], [x + sx, -0.05, z + sz]], [[tx, tall, tz], [tx + 0.004, tall, tz]]], { color: ['#7f9a4a', '#dfe58f'], vary: 0 });
  }
  const geometry = kit.geometry();
  // Blades take the light of the ground they stand on.
  const n = geometry.attributes.normal;
  for (let i = 0; i < n.count; i += 1) n.setXYZ(i, 0, 1, 0);
  return geometry;
}

function flowerShape() {
  const kit = new MeshKit(2);
  for (let i = 0; i < 4; i += 1) {
    const a = i * 1.9;
    const x = Math.cos(a) * 0.24;
    const z = Math.sin(a) * 0.24;
    const h = 0.42 + i * 0.07;
    kit.tube([[x, 0, z], [x * 1.2, h, z * 1.2]], 0.014, 3, { color: '#7f9f55' });
    kit.cone(0.11, 0.09, 5, { at: [x * 1.2, h + 0.09, z * 1.2], turn: [Math.PI, 0, 0], color: '#ffffff', glow: 0.12 });
  }
  return kit.geometry();
}

function palmShape(fronds) {
  const kit = new MeshKit(3);
  const trunk = smoothPath([[0, -0.6, 0], [0.5, 3, 0.1], [1.5, 6.2, 0.2], [2.9, 9, 0.2]], 7);
  kit.tube(trunk, [0.42, 0.34, 0.29, 0.26, 0.24, 0.22, 0.2, 0.19], 6, { color: ['#8f6a55', '#c9a27c'] });
  const [tx, ty, tz] = [2.9, 9.05, 0.2];
  for (let i = 0; i < fronds; i += 1) {
    const a = (i / fronds) * Math.PI * 2 + 0.3;
    const long = 3.9 + (i % 3) * 0.5;
    const rise = 0.6 + (i % 2) * 0.55;
    const rows = Array.from({ length: 6 }, (_, k) => {
      const t = k / 5;
      const r = t * long;
      const y = ty + rise * Math.sin(t * 2.6) - t * t * 2.3;
      const half = 0.62 * Math.sin(Math.min(1, t * 1.25 + 0.12) * Math.PI) + 0.03;
      const cx = tx + Math.cos(a) * r;
      const cz = tz + Math.sin(a) * r;
      return [[cx - Math.sin(a) * half, y - half * 0.55, cz + Math.cos(a) * half], [cx, y, cz], [cx + Math.sin(a) * half, y - half * 0.55, cz - Math.cos(a) * half]];
    });
    kit.sheet(rows, { color: ['#5f9a58', '#b5cf72'], vary: 0.05 });
  }
  kit.ball(0.26, 0, { at: [tx + 0.2, ty - 0.35, tz + 0.2], color: '#d98a4e' }).ball(0.26, 0, { at: [tx - 0.25, ty - 0.3, tz], color: '#c97a48' });
  return kit.geometry();
}

function crownTreeShape(detail) {
  const kit = new MeshKit(4);
  kit.tube(smoothPath([[0, -0.6, 0], [0.2, 1.8, 0], [-0.1, 3.4, 0.2], [0.2, 5, 0.1]], 5), [0.5, 0.36, 0.3, 0.26, 0.2, 0.14], 6, { color: ['#7a5644', '#b08a68'] });
  for (const [x, y, z, r, seed] of [[0, 5.9, 0, 2.6, 1], [1.9, 5, 0.7, 1.8, 2], [-1.7, 5.2, -0.8, 1.9, 3], [0.2, 4.9, 1.9, 1.5, 4], [0.3, 7.4, -0.4, 1.7, 5]].slice(0, detail > 1 ? 5 : 3)) {
    kit.add(boulderGeometry(r, detail, 0.3, seed * 7), { at: [x, y, z], size: [1, 0.72, 1], color: ['#86a95c', '#d8e08f'], vary: 0.07 });
  }
  return kit.geometry();
}

function flameTreeShape(detail) {
  const kit = new MeshKit(6);
  kit.tube([[0, -0.6, 0], [0, 1.6, 0]], [0.3, 0.22], 5, { color: '#8a6350' });
  const profile = [[0.1, 0.9], [1.15, 1.9], [1.35, 3.4], [0.95, 5.6], [0.5, 7.6], [0.02, 9.6]].map(([r, y]) => new THREE.Vector2(r, y));
  kit.add(new THREE.LatheGeometry(profile, detail > 1 ? 9 : 6), { color: ['#6f9163', '#cbd584'], vary: 0.09 });
  return kit.geometry();
}

function bushShape() {
  const kit = new MeshKit(7);
  for (const [x, y, z, r] of [[0, 0.42, 0, 0.9], [0.8, 0.3, 0.3, 0.6], [-0.6, 0.3, 0.5, 0.65]]) kit.add(boulderGeometry(r, 1, 0.34, x * 9 + 2), { at: [x, y, z], size: [1, 0.72, 1], color: ['#7f9f58', '#cfd98a'], vary: 0.09 });
  return kit.geometry();
}

function stoneShape() {
  const kit = new MeshKit(8);
  kit.add(boulderGeometry(0.9, 1, 0.34, 5), { at: [0, 0.25, 0], size: [1.15, 0.72, 0.9], color: ['#9a8488', '#e0cdb8'], vary: 0.07 });
  kit.add(boulderGeometry(0.4, 1, 0.3, 9), { at: [1.1, 0.1, 0.5], color: ['#9a8488', '#d8c4b0'], vary: 0.07 });
  return kit.geometry();
}

function fanCoralShape() {
  const kit = new MeshKit(9);
  for (const turn of [0.2, 1.7]) {
    kit.within(new THREE.Matrix4().makeRotationY(turn));
    for (let i = 0; i < 7; i += 1) {
      const a = -1.15 + i * 0.38;
      const long = 1.9 - Math.abs(i - 3) * 0.2;
      kit.tube([[0, -0.2, 0], [Math.sin(a) * long * 0.45, Math.cos(a) * long * 0.62, 0.05], [Math.sin(a) * long, Math.cos(a) * long + 0.25, 0]], [0.17, 0.12, 0.05], 4, { color: ['#d8d0d0', '#ffffff'] });
      kit.tube([[Math.sin(a) * long * 0.5, Math.cos(a) * long * 0.66, 0], [Math.sin(a + 0.3) * long * 0.95, Math.cos(a + 0.3) * long * 0.98, 0.12]], [0.09, 0.035], 4, { color: ['#d8d0d0', '#ffffff'] });
    }
  }
  return kit.geometry();
}

function pipeCoralShape() {
  const kit = new MeshKit(10);
  for (let i = 0; i < 8; i += 1) {
    const a = i * 2.4;
    const r = 0.16 * Math.sqrt(i) * 1.7;
    const h = 1.5 - r * 0.8 + (i % 3) * 0.3;
    kit.column(0.22, 0.13, h, 7, { at: [Math.cos(a) * r, -0.15, Math.sin(a) * r], turn: [Math.sin(a) * 0.16, 0, -Math.cos(a) * 0.16], color: ['#cfc6d0', '#ffffff'] });
    kit.column(0.13, 0.13, 0.03, 7, { at: [Math.cos(a) * r * 1.25, h - 0.14, Math.sin(a) * r * 1.25], color: '#6b4a5f' });
  }
  return kit.geometry();
}

function domeCoralShape() {
  const kit = new MeshKit(11);
  kit.add(boulderGeometry(1, 2, 0.12, 3), { at: [0, 0.15, 0], size: [1, 0.72, 1], color: ['#c9bccb', '#ffffff'], vary: 0.12 });
  kit.add(boulderGeometry(0.55, 1, 0.12, 6), { at: [1, 0, 0.5], size: [1, 0.8, 1], color: ['#c9bccb', '#ffffff'], vary: 0.12 });
  return kit.geometry();
}

function kelpShape() {
  const kit = new MeshKit(12);
  for (let i = 0; i < 4; i += 1) {
    const a = i * 1.7;
    const x = Math.cos(a) * 0.35;
    const z = Math.sin(a) * 0.35;
    const tall = 2.6 + i * 0.5;
    const rows = Array.from({ length: 6 }, (_, k) => {
      const t = k / 5;
      const w = 0.2 * Math.sin(t * 2.7 + 0.35);
      const bend = Math.sin(t * 3 + i) * 0.3;
      return [[x - w * Math.sin(a) + bend, t * tall, z + w * Math.cos(a)], [x + w * Math.sin(a) + bend, t * tall, z - w * Math.cos(a)]];
    });
    kit.sheet(rows, { color: ['#4f6f4a', '#b3b45a'], vary: 0.04 });
  }
  return kit.geometry();
}

function starShape() {
  const kit = new MeshKit(13);
  for (let i = 0; i < 5; i += 1) {
    const a = i * 1.2566;
    kit.tube([[0, 0.09, 0], [Math.cos(a) * 0.52, 0.05, Math.sin(a) * 0.52]], [0.17, 0.05], 5, { color: '#ffffff' });
  }
  return kit.geometry();
}

const GREENS = { meadow: '#d3dd8f', heath: '#e6cf9a', jungle: '#a3dc93', ochre: '#f0c07d', basalt: '#b9bda6', slate: '#c5cfb8', reef: '#ffffff' };
const CORALS = ['#ff7f77', '#ffab5e', '#e97fae', '#a487d8', '#ffd07a', '#62cdbf'];
const PETALS = ['#ff9a86', '#ffe08a', '#f6f0ff', '#c9a5f0'];

const wooded = (x, z) => fbm(x * 0.011 + 3, z * 0.011 - 8, 3);
const reefs = (x, z) => fbm(x * 0.024 - 12, z * 0.024 + 5, 3);

/** What grows where: `grow` returns a size, or 0 for bare ground. */
function kinds(materials) {
  const land = (h, steep) => h > 9.2 && steep < 0.72;
  const tree = (h, steep, biome, x, z) => (h > 9.8 && h < 36 && steep < 0.6 && (biome === 'meadow' || biome === 'jungle') && wooded(x, z) > (biome === 'jungle' ? -0.12 : 0.05) ? 0.8 : 0);
  const flame = (h, steep, biome, x, z) => (h > 10 && steep < 0.7 && (biome === 'heath' || biome === 'slate' || biome === 'meadow') && wooded(x + 300, z) > 0.12 ? 0.8 : 0);
  const palm = (h, steep) => (h > 7.6 && h < 10.8 && steep < 0.5 ? 0.8 : 0);
  const reef = (gate) => (h, steep, biome, x, z) => (h < -1.9 && h > -10.5 && steep < 0.8 && reefs(x, z) > gate ? 0.75 : 0);
  return [
    { shape: grassShape(), material: materials.blade, spacing: 0.92, reach: 52, grow: (h, s, b, x, z) => (land(h, s) && noise2(x * 0.05, z * 0.05) > -0.4 ? 0.9 : 0), tint: 'green' },
    { shape: flowerShape(), material: materials.blade, spacing: 3.1, reach: 75, grow: (h, s, b, x, z) => (land(h, s) && b !== 'basalt' && noise2(x * 0.03 + 7, z * 0.03) > 0.12 ? 0.9 : 0), tint: PETALS },
    { shape: bushShape(), material: materials.leaf, spacing: 9, reach: 260, grow: (h, s, b, x, z) => (land(h, s) && wooded(x, z) > -0.05 ? 0.8 : 0), tint: 'green' },
    { shape: stoneShape(), material: materials.stone, spacing: 13, reach: 240, grow: (h, s) => (h > -10 && s < 1 ? 0.7 : 0), chance: 0.35 },
    { shape: crownTreeShape(2), far: crownTreeShape(1), material: materials.leaf, spacing: 10.5, reach: 1700, near: 170, grow: tree, tint: 'green', trunk: 0.5, tall: 5, chance: 0.75 },
    { shape: flameTreeShape(2), far: flameTreeShape(1), material: materials.leaf, spacing: 11.5, reach: 1700, near: 170, grow: flame, tint: 'green', trunk: 0.45, tall: 7, chance: 0.6 },
    { shape: palmShape(9), far: palmShape(6), material: materials.palm, spacing: 12, reach: 1500, near: 170, grow: palm, trunk: 0.4, tall: 6, chance: 0.42 },
    { shape: fanCoralShape(), material: materials.stone, spacing: 5.2, reach: 150, grow: reef(0.02), tint: CORALS, chance: 0.6, road: 9 },
    { shape: pipeCoralShape(), material: materials.stone, spacing: 6.1, reach: 150, grow: reef(0.08), tint: CORALS, chance: 0.6, road: 9 },
    { shape: domeCoralShape(), material: materials.stone, spacing: 7.3, reach: 170, grow: reef(-0.04), tint: CORALS, chance: 0.55, road: 9 },
    { shape: kelpShape(), material: materials.kelp, spacing: 4.6, reach: 130, grow: (h, s, b, x, z) => (h < -3.4 && h > -10.5 && reefs(x + 90, z) > 0.1 ? 0.8 : 0), chance: 0.7, road: 11 },
    { shape: starShape(), material: materials.stone, spacing: 9, reach: 70, grow: (h, s) => (h < 1 && h > -8 && s < 0.4 ? 0.8 : 0), tint: CORALS, chance: 0.4 },
  ];
}

export class Flora {
  constructor(field, footing) {
    this.field = field;
    this.footing = footing;
    this.group = new THREE.Group();
    const materials = {
      blade: printMaterial({ wear: false, both: true, blade: true, sway: 0.13, glow: true }),
      leaf: printMaterial({ wear: false, sway: 0.011 }),
      palm: printMaterial({ wear: false, both: true, sway: 0.014 }),
      kelp: printMaterial({ both: true, sway: 0.06 }),
      stone: printMaterial({}),
    };
    this.beds = [];
    kinds(materials).forEach((kind, seed) => {
      const patches = new Map();
      const shared = { kind, seed, patches, patch: Math.max(18, Math.min(150, kind.reach / 4)) };
      this.addBed({ ...shared, shape: kind.shape, from: 0, to: kind.near ?? kind.reach, shadow: kind.reach > 100 });
      if (kind.far) this.addBed({ ...shared, shape: kind.far, from: kind.near, to: kind.reach, shadow: false });
    });
  }

  addBed(bed) {
    bed.room = 256;
    bed.at = new THREE.Vector3(1e9, 0, 0);
    bed.mesh = this.makeMesh(bed);
    this.beds.push(bed);
  }

  makeMesh(bed) {
    const mesh = new THREE.InstancedMesh(bed.shape, bed.kind.material, bed.room);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(bed.room * 3), 3);
    mesh.frustumCulled = false;
    mesh.castShadow = bed.shadow;
    mesh.receiveShadow = true;
    mesh.count = 0;
    this.group.add(mesh);
    return mesh;
  }

  /** The plants of one square patch, always the same for the same patch. */
  sow(bed, i, j) {
    const { kind, patch } = bed;
    const random = seededRandom((i * 73856093) ^ (j * 19349663) ^ (bed.seed * 83492791));
    const plants = [];
    const steps = Math.floor(patch / kind.spacing);
    for (let v = 0; v < steps; v += 1) {
      for (let u = 0; u < steps; u += 1) {
        const x = i * patch + (u + random()) * kind.spacing;
        const z = j * patch + (v + random()) * kind.spacing;
        const luck = random();
        const spin = random() * Math.PI * 2;
        const vary = random();
        const pick = random();
        if (luck > (kind.chance ?? 1)) continue;
        const h = this.field.height(x, z);
        if (h < -11) continue;
        const steep = this.field.steepness(x, z);
        const place = placeAt(x, z, 1.7);
        const biome = place ? place.biome : 'reef';
        const size = kind.grow(h, steep, biome, x, z) * (0.7 + vary * 0.75);
        if (size <= 0) continue;
        if (kind.road && distanceToRoad(x, z) < kind.road) continue;
        if (kind.spacing > 2 && this.crowded(x, z, kind.trunk ? 5 : 1.2, kind.trunk)) continue;
        const color = new THREE.Color('#ffffff');
        if (kind.tint === 'green') color.set(GREENS[biome]);
        else if (kind.tint) color.set(kind.tint[Math.floor(pick * kind.tint.length)]);
        color.multiplyScalar(0.88 + vary * 0.2);
        plants.push({ x, y: h, z, size, spin, color });
        if (kind.trunk) this.footing.post(x, z, kind.trunk * size, h - 1, h + kind.tall * size);
      }
    }
    return plants;
  }

  crowded(x, z, gap, tree) {
    if (tree && TERRACES.some((pad) => Math.hypot(x - pad.x, z - pad.z) < pad.r + 4)) return true;
    // Nothing tall may stand between the overlook and the sea.
    if (Math.abs(x - START.x) < 34 && z < START.z + 12 && z > START.z - 95) return true;
    return this.footing.near(x, z).some((solid) => Math.hypot(x - solid.x, z - solid.z) < (solid.r ?? solid.r1 ?? Math.max(solid.w, solid.d)) + gap);
  }

  /** Refill any bed the camera has walked out of. Pass `all` once at the start to fill every bed. */
  update(eye, all = false) {
    let filled = 0;
    for (const bed of this.beds) {
      const slack = Math.min(90, bed.to * 0.14);
      if (Math.hypot(eye.x - bed.at.x, eye.z - bed.at.z) < slack) continue;
      if (!all && filled > 0) return;
      this.fill(bed, eye);
      filled += 1;
    }
  }

  fill(bed, eye) {
    bed.at.set(eye.x, 0, eye.z);
    const { patch, patches, from, to } = bed;
    const chosen = [];
    const lo = (v) => Math.floor((v - to) / patch);
    const hi = (v) => Math.floor((v + to) / patch);
    for (let i = lo(eye.x); i <= hi(eye.x); i += 1) {
      for (let j = lo(eye.z); j <= hi(eye.z); j += 1) {
        const key = i * 8192 + j;
        if (!patches.has(key)) patches.set(key, this.sow(bed, i, j));
        for (const plant of patches.get(key)) {
          const far = Math.hypot(plant.x - eye.x, plant.z - eye.z);
          if (far >= from && far < to) chosen.push(plant);
        }
      }
    }
    if (chosen.length > bed.room) {
      while (bed.room < chosen.length) bed.room *= 2;
      this.group.remove(bed.mesh);
      bed.mesh.dispose();
      bed.mesh = this.makeMesh(bed);
    }
    const { mesh } = bed;
    const m = mesh.instanceMatrix.array;
    const c = mesh.instanceColor.array;
    chosen.forEach((plant, n) => {
      const far = Math.hypot(plant.x - eye.x, plant.z - eye.z);
      const size = plant.size * (from === 0 && !bed.kind.near ? Math.min(1, ((to - far) / to) * 5) : 1);
      const cos = Math.cos(plant.spin) * size;
      const sin = Math.sin(plant.spin) * size;
      m.set([cos, 0, -sin, 0, 0, size, 0, 0, sin, 0, cos, 0, plant.x, plant.y, plant.z, 1], n * 16);
      c.set([plant.color.r, plant.color.g, plant.color.b], n * 3);
    });
    mesh.count = chosen.length;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
    if (patches.size > 900) patches.clear();
  }
}
