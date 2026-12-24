// Things between the great things: lantern posts along the sand roads, wrecks, sea stacks, moon gates
// and the windmills that show which way the wind blows.
import * as THREE from '../../vendor/three.module.min.js';
import { MeshKit, boulderGeometry, smoothPath } from '../core/meshKit.js';
import { noise2, seededRandom } from '../core/noise.js';
import { ROADS } from '../world/atlas.js';

const POST_GAP = 34;

export const WRECKS = [
  { x: -205, z: 505, turn: 0.7, roll: 0.5 },
  { x: 432, z: 470, turn: 2.2, roll: -0.7 },
  { x: -505, z: -300, turn: -0.6, roll: 0.42 },
  { x: 470, z: -140, turn: 1.4, roll: -0.35 },
];

export const GATES = [
  { x: 320, z: 598, turn: 0.4 }, { x: -330, z: -120, turn: 1.2 }, { x: 330, z: 18, turn: -0.5 },
  { x: -330, z: -722, turn: 0.9 }, { x: 930, z: -44, turn: 1.6 }, { x: -950, z: -92, turn: 1.5 },
];

const STACKS = [
  [-150, 90, 30, 9], [205, 300, 36, 11], [-420, 120, 26, 9], [255, -300, 44, 13], [-250, -420, 38, 12], [150, -560, 34, 10],
  [-120, -610, 26, 8], [470, -330, 30, 9], [-905, 60, 40, 12], [905, 190, 34, 10], [830, -230, 28, 9], [-880, -290, 34, 11],
  [420, 760, 26, 9], [-430, 690, 32, 10], [-90, -300, 22, 7], [560, -650, 36, 11],
];

const MILLS = [{ x: 345, z: 34, turn: 0.4 }, { x: 905, z: -18, turn: -0.8 }, { x: 118, z: 806, turn: 0.2 }];

/** Lantern posts step along both sides of every sand road, tall enough to show at slack water. */
function roadLanterns(field, footing, stone) {
  const spots = [];
  ROADS.forEach((road) => {
    let left = POST_GAP * 0.5;
    let side = 1;
    for (let i = 1; i < road.line.length; i += 1) {
      const [ax, az] = road.line[i - 1];
      const [bx, bz] = road.line[i];
      const long = Math.hypot(bx - ax, bz - az);
      const dx = (bx - ax) / long;
      const dz = (bz - az) / long;
      for (let d = left; d < long; d += POST_GAP) {
        const x = ax + dx * d - dz * side * road.width * 0.42;
        const z = az + dz * d + dx * side * road.width * 0.42;
        const y = field.height(x, z);
        side = -side;
        if (y < 3 && y > -6.5) spots.push({ x, y, z });
      }
      left = POST_GAP * 0.5;
    }
  });
  const kit = new MeshKit(5);
  kit.column(0.36, 0.62, 4.9, 6, { at: [0, -0.8, 0], color: ['#8d8294', '#d9cfc6'] });
  kit.box(1.5, 0.28, 1.5, { at: [0, 4.2, 0], color: '#cfc3b8' });
  kit.box(0.8, 0.95, 0.8, { at: [0, 4.8, 0], color: '#ffca74', glow: 1.9, vary: 0 });
  kit.cone(1.35, 0.95, 4, { at: [0, 5.25, 0], turn: [0, Math.PI / 4, 0], color: '#b9493f' });
  const mesh = new THREE.InstancedMesh(kit.geometry(), stone, spots.length);
  const matrix = new THREE.Matrix4();
  spots.forEach((s, i) => {
    matrix.makeRotationY(i * 1.3).setPosition(s.x, s.y, s.z);
    mesh.setMatrixAt(i, matrix);
    footing.post(s.x, s.z, 0.6, s.y - 1, s.y + 5.6);
  });
  mesh.castShadow = true;
  mesh.computeBoundingSphere();
  return mesh;
}

function wreck(kit, footing, field, { x, z, turn, roll }) {
  const y = field.height(x, z);
  kit.within(new THREE.Matrix4().compose(new THREE.Vector3(x, y + 0.6, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.06, turn, roll, 'YXZ')), new THREE.Vector3(1, 1, 1)));
  const frames = 13;
  for (let i = 0; i < frames; i += 1) {
    const u = (i / (frames - 1)) * 2 - 1;
    const wide = 4.4 * Math.sqrt(Math.max(0.04, 1 - u * u * 0.92));
    const long = u * 14;
    const sheer = 4.4 + u * u * 2.6;
    const gone = noise2(i * 0.9, turn * 5) > 0.24;
    for (const side of [-1, 1]) {
      const rib = [[0, 0, long], [side * wide * 0.62, 0.5, long], [side * wide, 2.4, long], [side * wide * 1.02, gone ? 2.9 : sheer, long]];
      kit.tube(smoothPath(rib, 7), 0.24, 5, { color: ['#5b4348', '#a37a64'] });
    }
  }
  for (const [level, k] of [[0.22, 0.55], [0.5, 0.93], [0.75, 1.01]]) {
    for (const side of [-1, 1]) {
      if (side > 0 && level === 0.75) continue;
      const plank = Array.from({ length: 11 }, (_, i) => {
        const u = (i / 10) * 1.9 - 0.95;
        return [side * 4.5 * k * Math.sqrt(Math.max(0.04, 1 - u * u * 0.92)), level * 4.6 + u * u * level * 2, u * 14];
      });
      kit.tube(plank, 0.42, 4, { color: '#8a6456' });
    }
  }
  kit.tube([[0, 0, -14], [0, -0.2, 0], [0, 0, 14], [0, 5.4, 17.5]], 0.42, 6, { color: '#5b4348' });
  kit.tube([[0, 0.4, 2], [1.2, 9, 1], [2.4, 16.5, -0.4]], [0.5, 0.4, 0.2], 6, { color: '#a37a64' });
  footing.post(x, z, 3, y - 1, y + 2.4);
}

function moonGate(kit, footing, field, { x, z, turn }) {
  const y = field.height(x, z);
  kit.within(new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z));
  kit.add(new THREE.TorusGeometry(4.6, 0.62, 7, 30), { at: [0, 5, 0], color: ['#a59cae', '#f0e4d2'] });
  kit.add(new THREE.TorusGeometry(3.95, 0.12, 5, 30), { at: [0, 5, 0], color: '#ffe0a0', glow: 1.1, vary: 0 });
  kit.box(11, 0.7, 3.4, { at: [0, 0.1, 0], color: '#b9aeb4' }).box(7, 0.6, 2.4, { at: [0, 0.7, 0], color: '#cdc2c2' });
  kit.ball(0.62, 1, { at: [0, 10.4, 0], color: '#fff0cc', glow: 1.2, vary: 0 });
  for (const side of [-1, 1]) footing.post(x + side * 4.6 * Math.cos(turn), z - side * 4.6 * Math.sin(turn), 0.8, y - 1, y + 8);
  footing.block(x, z, 7, 2.4, turn, y - 1, y + 1);
}

function windmill(kit, sailKit, footing, field, { x, z, turn }) {
  const y = field.height(x, z);
  kit.within(new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z));
  kit.column(2.1, 3.5, 13, 8, { at: [0, -1, 0], color: ['#e6c9a2', '#fdf0d6'] });
  kit.column(2.5, 2.5, 0.5, 8, { at: [0, 12, 0], color: '#8a5a44' }).cone(3, 3.6, 8, { at: [0, 12.4, 0], color: ['#2f7480', '#73bfae'] });
  kit.box(1.3, 2.3, 0.3, { at: [0, 1.1, 3.25], color: '#5b3f52' }).box(1, 1.1, 0.3, { at: [0, 7.4, 2.72], color: '#ffcf7d', glow: 1.3 });
  kit.tube([[0, 11.2, 0], [0, 11.2, 4]], 0.24, 6, { color: '#6b4a4a' });
  footing.post(x, z, 3.2, y - 2, y + 12);
  for (let i = 0; i < 4; i += 1) {
    const m = new THREE.Matrix4().makeRotationZ((i * Math.PI) / 2);
    sailKit.within(m);
    sailKit.tube([[0, 0, 0], [0, 9.6, 0]], [0.18, 0.08], 5, { color: '#8a5a44' });
    const rows = Array.from({ length: 6 }, (_, k) => {
      const t = k / 5;
      const top = 1.6 + t * 7.6;
      return [[0, top, 0.02], [0.5 + Math.sin(t * 2.4 + 0.3) * 1.5, top - 0.2, 0.42 * Math.sin(t * Math.PI)], [0.9 + Math.sin(t * 2.2 + 0.4) * 2.4, top - 0.6, 0]];
    });
    sailKit.sheet(rows, { color: ['#f0935f', '#fbe8c8'], smooth: true });
  }
  return { x: x + Math.sin(turn) * 4, y: y + 11.2, z: z + Math.cos(turn) * 4, turn };
}

export function buildWayside({ field, footing, stone, rock, cloth, foliage }) {
  const group = new THREE.Group();
  group.add(roadLanterns(field, footing, stone));

  const kit = new MeshKit(131);
  WRECKS.forEach((spot) => wreck(kit, footing, field, spot));
  GATES.forEach((spot) => moonGate(kit, footing, field, spot));

  const random = seededRandom(77);
  const cliffs = new MeshKit(133);
  const crowns = new MeshKit(134);
  STACKS.forEach(([x, z, tall, wide], n) => {
    const floor = field.height(x, z);
    const dip = Math.min(floor, -8) - 3;
    let r = wide * 1.05;
    let y = dip;
    const top = tall * 0.92;
    const lean = [random() * 4 - 2, random() * 4 - 2];
    const levels = 5;
    for (let k = 0; k < levels; k += 1) {
      const t = k / (levels - 1);
      const h = (top - dip) / levels;
      const pinch = 1 - 0.42 * Math.sin(t * 2.5);
      cliffs.add(boulderGeometry(1, 2, 0.24, n * 3 + k), {
        at: [x + lean[0] * t, y + h * 0.5, z + lean[1] * t], size: [r * pinch * 0.92, h * 0.98, r * pinch * 0.92], color: ['#7a6474', '#cda184'], vary: 0.08,
      });
      y += h;
    }
    r *= 0.7;
    crowns.add(boulderGeometry(1, 1, 0.3, n), { at: [x + lean[0], top + 1, z + lean[1]], size: [r * 1.15, 2.6, r * 1.15], color: ['#5f8f55', '#b9c468'], vary: 0.08 });
    for (let i = 0; i < 4; i += 1) {
      const a = random() * 6.28;
      const px = x + lean[0] + Math.cos(a) * r * 0.5;
      const pz = z + lean[1] + Math.sin(a) * r * 0.5;
      const h = 4 + random() * 4;
      crowns.tube([[px, top + 1, pz], [px + 1, top + 2 + h, pz + 0.4]], [0.4, 0.2], 5, { color: '#7a5644' });
      crowns.add(boulderGeometry(1, 1, 0.3, n + i), { at: [px + 1, top + 3 + h, pz + 0.4], size: [2.7, 1.5, 2.7], color: ['#4a8a5a', '#a8cf72'], vary: 0.08 });
    }
    footing.post(x, z, wide * 0.8, dip, top + 2.4);
  });

  const mills = new MeshKit(135);
  const hubs = MILLS.map((spot) => {
    const sails = new MeshKit(136);
    const hub = windmill(mills, sails, footing, field, spot);
    const wheel = sails.mesh(cloth);
    wheel.position.set(hub.x, hub.y, hub.z);
    wheel.rotation.y = hub.turn;
    group.add(wheel);
    return wheel;
  });
  group.add(kit.mesh(stone), cliffs.mesh(rock), crowns.mesh(foliage), mills.mesh(stone));
  return {
    mesh: group,
    update(dt, wind) {
      hubs.forEach((wheel, i) => { wheel.rotation.z += dt * (0.5 + wind * 0.6) * (1 + i * 0.1); });
    },
  };
}
