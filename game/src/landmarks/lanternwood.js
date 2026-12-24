// Lanternwood: a banyan old enough to have its own weather, hung with glowing fruit. Beside it, the
// root well, where the lamp floats and only the sea can lift it.
import * as THREE from '../../vendor/three.module.min.js';
import { MeshKit, boulderGeometry, smoothPath } from '../core/meshKit.js';
import { WELLS } from '../world/atlas.js';

const BARK = ['#6b4a3f', '#a87c5c'];
const LEAF = ['#3a8a62', '#57a868', '#86bd6a', '#46976d'];
const DECK = 21;
const PITCH = 10.5;

export function buildLanternwood({ place, field, footing, stone, foliage }) {
  const kit = new MeshKit(67);
  const base = field.height(place.x, place.z);
  kit.within(new THREE.Matrix4().makeTranslation(place.x, base, place.z));
  const { random } = kit;

  // Many trunks grown into one, roots running out over the ground.
  for (let i = 0; i < 11; i += 1) {
    const a = (i / 11) * Math.PI * 2;
    const twist = 1.5;
    const line = smoothPath([
      [Math.cos(a) * (15 + random() * 9), -1.4, Math.sin(a) * (15 + random() * 9)],
      [Math.cos(a) * 8, 2.6, Math.sin(a) * 8],
      [Math.cos(a + twist * 0.4) * 5.2, 14, Math.sin(a + twist * 0.4) * 5.2],
      [Math.cos(a + twist) * 4.6, 32, Math.sin(a + twist) * 4.6],
      [Math.cos(a + twist * 1.3) * 8, 45, Math.sin(a + twist * 1.3) * 8],
    ], 16);
    kit.tube(line, line.map((_, k) => 1.2 + 2 * Math.sin(Math.min(1, k / 7) * 1.57) - k * 0.06), 8, { color: BARK, smooth: true });
  }
  kit.column(5, 6.6, 42, 12, { at: [0, 0, 0], color: BARK, smooth: true });

  const leaves = new MeshKit(68).within(new THREE.Matrix4().makeTranslation(place.x, base, place.z));
  const fruit = [];
  for (let i = 0; i < 11; i += 1) {
    const a = (i / 11) * Math.PI * 2 + random() * 0.3;
    const long = 30 + random() * 20;
    const tip = [Math.cos(a) * long, 47 + random() * 10, Math.sin(a) * long];
    const branch = smoothPath([[Math.cos(a) * 4, 32, Math.sin(a) * 4], [Math.cos(a) * long * 0.42, 42, Math.sin(a) * long * 0.42], tip], 8);
    kit.tube(branch, branch.map((_, k) => 2.5 - k * 0.24), 7, { color: BARK, smooth: true });
    for (let k = 0; k < 6; k += 1) {
      const t = 0.42 + k * 0.14;
      const wide = 8 + random() * 6;
      leaves.add(boulderGeometry(1, 3, 0.42, random() * 60), {
        at: [tip[0] * t + (random() - 0.5) * 15, tip[1] + 2 + random() * 9 - k * 0.8, tip[2] * t + (random() - 0.5) * 15],
        size: [wide, wide * 0.52, wide],
        color: [LEAF[(i + k) % 4], '#a8cf72'],
        vary: 0.08,
      });
    }
    // Hanging roots that became legs, and fruit on strings between them.
    if (i % 2 === 0) {
      const fx = tip[0] * 0.72;
      const fz = tip[2] * 0.72;
      const floor = field.height(place.x + fx, place.z + fz) - base;
      kit.tube(smoothPath([[fx, 45, fz], [fx * 1.03, 22, fz * 1.02], [fx * 1.06, floor - 1, fz * 1.04]], 8), [0.8, 0.7, 0.6, 0.6, 0.65, 0.8, 1, 1.3, 1.8], 7, { color: BARK, smooth: true });
      footing.post(place.x + fx * 1.06, place.z + fz * 1.04, 1.2, base + floor - 2, base + 40);
    }
  }
  for (let i = 0; i < 9; i += 1) {
    const a = i * 2.4;
    const r = i * 2.4;
    leaves.add(boulderGeometry(1, 3, 0.4, i * 3 + 9), { at: [Math.cos(a) * r, 63 - i * 0.7, Math.sin(a) * r], size: [13, 7.5, 13], color: ['#4c9c68', '#c0dd80'], vary: 0.08 });
  }
  for (let i = 0; i < 120; i += 1) {
    const a = random() * Math.PI * 2;
    const r = 9 + Math.sqrt(random()) * 45;
    const top = 48;
    const drop = 5 + random() ** 1.6 * 25;
    fruit.push([Math.cos(a) * r, top - drop, Math.sin(a) * r, 0.55 + random() * 0.6]);
  }
  for (const [x, y, z, r] of fruit) {
    kit.tube([[x, 50, z], [x, y, z]], 0.06, 3, { color: '#5b4a3f' });
    kit.ball(r, 1, { at: [x, y - r, z], size: [1, 1.3, 1], color: random() < 0.7 ? '#ffc35e' : '#ff8f6b', glow: 2, vary: 0 });
  }

  // A plank stair around the trunk to a deck under the leaves.
  const treads = Math.round((DECK / PITCH) * 30);
  for (let i = 0; i <= treads; i += 1) {
    const a = (i / 30) * Math.PI * 2 + 0.9;
    const y = (i / 30) * PITCH;
    kit.box(4, 0.28, 2.1, { at: [Math.cos(a) * 10.4, y - 0.14, Math.sin(a) * 10.4], turn: [0, -a, 0], color: i % 2 ? '#c79a6c' : '#b18258' });
    if (i % 3 === 0) kit.tube([[Math.cos(a) * 5, y - 2.4, Math.sin(a) * 5], [Math.cos(a) * 11.8, y - 0.2, Math.sin(a) * 11.8]], 0.2, 5, { color: '#7a5644' });
  }
  kit.column(14.5, 14.2, 0.5, 20, { at: [0, DECK - 0.5, 0], color: '#c79a6c' });
  footing.post(place.x, place.z, 8, base - 2, base + 44);
  footing.helix(place.x, place.z, 8, 12.4, base, base + DECK, PITCH, 0.9);
  footing.post(place.x, place.z, 14.4, base + DECK - 0.5, base + DECK, true);

  // Stones around the lip of the root well.
  const well = WELLS[0];
  for (let i = 0; i < 18; i += 1) {
    const a = (i / 18) * Math.PI * 2;
    const x = well.x + Math.cos(a) * (well.r + 2.4) - place.x;
    const z = well.z + Math.sin(a) * (well.r + 2.4) - place.z;
    kit.boulder(1.5 + random() * 0.5, 1, 0.2, { at: [x, field.height(place.x + x, place.z + z) - base + 0.1, z], size: [1, 0.6, 1], color: '#a9a08c' });
  }
  const mesh = new THREE.Group();
  mesh.add(kit.mesh(stone), leaves.mesh(foliage));
  return { mesh, lamp: { x: well.x, y: well.floor, z: well.z, floats: true }, look: { x: place.x, y: base + 52, z: place.z } };
}
