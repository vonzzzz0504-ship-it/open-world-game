// Tetherholm village: stilt houses with roofs like turned hulls, lantern strings, a jetty that floats,
// and the old winch on the overlook where every towkeeper starts.
import * as THREE from '../../vendor/three.module.min.js';
import { MeshKit } from '../core/meshKit.js';
import { TERRACES } from '../world/atlas.js';

const ROOFS = [['#b9493f', '#ef8a5c'], ['#2f7480', '#73bfae'], ['#b9493f', '#ef8a5c'], ['#4d568f', '#8f9fd0'], ['#c9793a', '#f3bd6c']];
const TIMBER = ['#8a5a44', '#c4906a'];

/** One stilt house; its ridge sweeps up at both ends. */
function stiltHouse(kit, footing, spot, { x, z, turn, long, wide, roof }) {
  const floorY = 2.1;
  const y = spot.y;
  const m = new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z);
  kit.within(m);
  for (const sx of [-1, 0, 1]) for (const sz of [-1, 1]) kit.column(0.24, 0.3, floorY + 1.5, 6, { at: [sx * (long / 2 - 0.6), -1.5, sz * (wide / 2 - 0.5)], color: '#7a4f40' });
  kit.box(long + 1.8, 0.35, wide + 1.6, { at: [0, floorY, 0], color: '#c4906a' });
  kit.box(long - 1, 3.2, wide - 0.8, { at: [0, floorY + 1.7, 0], color: ['#e9c79c', '#fbe8c8'] });
  for (let i = -2; i <= 2; i += 1) kit.box(0.22, 3.2, wide - 0.6, { at: [(i * (long - 1.1)) / 4, floorY + 1.7, 0], color: '#8a5a44' });
  for (const side of [-1, 1]) {
    kit.box(1.3, 2.2, 0.15, { at: [0.2, floorY + 1.3, side * (wide / 2 - 0.36)], color: '#4b3550' });
    for (const wx of [-0.3, 0.32]) kit.box(1.1, 1, 0.15, { at: [wx * long, floorY + 1.9, side * (wide / 2 - 0.36)], color: '#ffcf7d', glow: 1.3, vary: 0 });
  }
  const steps = 12;
  const slope = (side, drop) => Array.from({ length: 4 }, (_, j) => {
    const down = j / 3;
    return Array.from({ length: steps + 1 }, (__, i) => {
      const u = (i / steps) * 2 - 1;
      const reach = long / 2 + 1.7 + (1 - down) * 1.5;
      return [u * reach, floorY + 3.1 - drop + (1 - down) ** 1.35 * 3.7 + u * u * u * u * 2.5 * (1 - down * 0.55), side * (0.05 + down * (wide / 2 + 1.35))];
    });
  });
  for (const side of [-1, 1]) {
    const rows = slope(side, 0);
    kit.sheet(side > 0 ? rows : rows.map((row) => [...row].reverse()), { color: roof, vary: 0.05 });
    const under = slope(side, 0.22);
    kit.sheet(side < 0 ? under : under.map((row) => [...row].reverse()), { color: '#7a4f40' });
  }
  const ridge = Array.from({ length: 13 }, (_, i) => {
    const u = (i / 12) * 2 - 1;
    return [u * (long / 2 + 3.3), floorY + 6.85 + u ** 4 * 2.6, 0];
  });
  kit.tube(ridge, 0.24, 6, { color: '#f4dcae' });
  for (const side of [-1, 1]) {
    const [rx, ry] = ridge[side < 0 ? 0 : 12];
    kit.tube([[rx, ry, 0], [rx, ry - 1.4, 0]], 0.04, 3, { color: '#4b3550' });
    kit.ball(0.42, 1, { at: [rx, ry - 1.8, 0], size: [1, 1.25, 1], color: '#ffc76b', glow: 2.1, vary: 0 });
  }
  kit.box(1.5, 0.25, 3.6, { at: [0.2, floorY / 2, wide / 2 + 2.1], turn: [0, 0, 0], color: '#b08060', matrix: null });
  const world = (lx, lz) => [x + lx * Math.cos(turn) + lz * Math.sin(turn), z - lx * Math.sin(turn) + lz * Math.cos(turn)];
  footing.block(x, z, long - 0.8, wide - 0.6, turn, y + floorY, y + 7.4);
  footing.block(x, z, long + 1.8, wide + 1.6, turn, y + floorY - 0.2, y + floorY + 0.18, true);
  const [rx, rz] = world(0.2, wide / 2 + 2.4);
  footing.ramp(rx, rz, 1.8, 4, turn + Math.PI, y - 0.2, y + floorY + 0.18);
}

/** The winch on the overlook: a timber frame around a drum of moon-line. */
function oldWinch(kit, glowKit, footing, y) {
  const [, pad] = TERRACES;
  const m = new THREE.Matrix4().makeRotationY(0.5).setPosition(pad.x - 7.6, y, pad.z + 2.4);
  kit.within(m);
  glowKit.within(m);
  for (const side of [-1, 1]) {
    kit.tube([[side * 1.9, -0.6, -1.9], [side * 1.5, 4.4, 0]], 0.24, 6, { color: TIMBER });
    kit.tube([[side * 1.9, -0.6, 1.9], [side * 1.5, 4.4, 0]], 0.24, 6, { color: TIMBER });
    kit.add(new THREE.CylinderGeometry(1.75, 1.75, 0.22, 16).rotateZ(Math.PI / 2), { at: [side * 1.15, 3.1, 0], color: '#b9493f' });
  }
  kit.tube([[-2.1, 3.1, 0], [2.6, 3.1, 0]], 0.16, 6, { color: '#6b4a4a' });
  kit.tube([[2.6, 3.1, 0], [2.6, 4.2, 0.4], [3.4, 4.2, 0.4]], 0.11, 5, { color: '#d6a24e' });
  kit.tube([[-1.8, 4.6, 0], [1.8, 4.6, 0]], 0.2, 6, { color: TIMBER });
  glowKit.add(new THREE.CylinderGeometry(1.15, 1.15, 2.05, 16).rotateZ(Math.PI / 2), { at: [0, 3.1, 0], color: '#ffe0a0', glow: 0.8, vary: 0.12 });
  const [wx, wz] = [pad.x - 7.6, pad.z + 2.4];
  footing.block(wx, wz, 4, 3.2, 0.5, y - 1, y + 4.8);
}

export function buildVillage({ field, footing, stone }) {
  const kit = new MeshKit(97);
  const [terrace, overlook] = TERRACES;
  const spot = { y: terrace.y };
  const plots = [
    [-30, -22, 0.35, 10, 6], [-8, -34, 0.05, 11, 6.4], [18, -32, -0.25, 10, 6], [38, -14, -0.95, 11, 6.2],
    [40, 14, -1.75, 10, 6], [18, 34, 2.9, 11, 6.6], [-12, 36, 3.3, 10, 6], [-37, 14, 1.9, 11, 6.2],
  ];
  plots.forEach(([dx, dz, turn, long, wide], i) => {
    stiltHouse(kit, footing, spot, { x: terrace.x + dx, z: terrace.z + dz, turn, long, wide, roof: ROOFS[i % ROOFS.length] });
  });
  kit.within(new THREE.Matrix4().makeTranslation(terrace.x, terrace.y, terrace.z));

  // The square: a moon dial, poles, and strings of lanterns between them.
  kit.column(6.4, 6.8, 0.5, 26, { at: [0, -0.2, 0], color: '#cfc3b0' }).column(4.6, 4.6, 0.12, 26, { at: [0, 0.3, 0], color: '#8f9fc0' });
  kit.ball(1.5, 2, { at: [0, 2.6, 0], color: '#fff0cc', glow: 0.75, vary: 0, smooth: true }).column(0.4, 0.8, 1.4, 8, { at: [0, 0.3, 0], color: '#5b5f7c' });
  const poles = Array.from({ length: 7 }, (_, i) => {
    const a = (i / 7) * Math.PI * 2 + 0.2;
    return [Math.cos(a) * 17, Math.sin(a) * 17];
  });
  poles.forEach(([x, z], i) => {
    kit.column(0.14, 0.2, 6.6, 6, { at: [x, -0.5, z], color: '#7a4f40' });
    footing.post(terrace.x + x, terrace.z + z, 0.3, terrace.y - 1, terrace.y + 6);
    const [nx, nz] = poles[(i + 1) % poles.length];
    const string = Array.from({ length: 9 }, (_, k) => {
      const t = k / 8;
      return [x + (nx - x) * t, 6 - Math.sin(t * Math.PI) * 1.4, z + (nz - z) * t];
    });
    kit.tube(string, 0.035, 3, { color: '#4b3550' });
    for (const k of [2, 4, 6]) kit.ball(0.36, 1, { at: [string[k][0], string[k][1] - 0.45, string[k][2]], size: [1, 1.2, 1], color: k === 4 ? '#ff9a6b' : '#ffcf7d', glow: 2, vary: 0 });
  });
  footing.post(terrace.x, terrace.z, 1.5, terrace.y - 1, terrace.y + 4);
  footing.post(terrace.x, terrace.z, 6.4, terrace.y - 1, terrace.y + 0.3, true);

  oldWinch(kit, kit, footing, field.height(overlook.x, overlook.z));

  // A signpost that points at everything worth walking to.
  const signX = overlook.x + 7.5;
  const signZ = overlook.z + 1.5;
  const signY = field.height(signX, signZ);
  kit.within(new THREE.Matrix4().makeTranslation(signX, signY, signZ));
  kit.column(0.12, 0.16, 3.7, 6, { at: [0, -0.4, 0], color: '#7a4f40' });
  [[2.9, 0.65], [2.45, 2.25], [2, -0.5]].forEach(([y, turn], i) => {
    kit.box(1.9, 0.36, 0.12, { at: [Math.cos(turn) * 0.7, y, -Math.sin(turn) * 0.7], turn: [0, turn, 0], color: ['#f4dcae', '#ef8a5c', '#73bfae'][i] });
  });
  footing.post(signX, signZ, 0.25, signY - 1, signY + 3);
  return { mesh: kit.mesh(stone), look: { x: terrace.x, y: terrace.y + 8, z: terrace.z } };
}
