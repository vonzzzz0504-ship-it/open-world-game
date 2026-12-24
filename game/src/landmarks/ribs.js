// The Ribs: a drowned leviathan. At ebb it is a cathedral you walk through; at flood, one you sail through.
import * as THREE from '../../vendor/three.module.min.js';
import { MeshKit, smoothPath } from '../core/meshKit.js';
import { smoothstep } from '../core/noise.js';

const BONE = ['#d9c39c', '#fff4dc'];
const PAIRS = 13;
const SPACING = 13;
const TURN = 0.62;

export function buildRibs({ place, field, footing, stone }) {
  const kit = new MeshKit(23);
  const floor = field.height(place.x, place.z);
  const frame = new THREE.Matrix4().makeRotationY(TURN).setPosition(place.x, floor, place.z);
  kit.within(frame);
  const toWorld = (x, z) => [place.x + x * Math.cos(TURN) + z * Math.sin(TURN), place.z - x * Math.sin(TURN) + z * Math.cos(TURN)];

  const middle = (PAIRS - 1) / 2;
  const arc = (u) => Math.cos(u * 1.12);
  for (let i = 0; i < PAIRS; i += 1) {
    const u = (i - middle) / middle;
    const z = (i - middle) * SPACING;
    const high = 13 + 31 * arc(u);
    const wide = 8 + 16 * arc(u * 0.92);
    // One vertebra with its fin, then the two ribs that hang from it.
    kit.boulder(3.4, 1, 0.16, { at: [0, high, z], size: [1.15, 0.95, 1.35], color: BONE });
    kit.tube([[0, high + 1, z], [0, high + 5 + 4 * arc(u), z - 2.4], [0, high + 7.5 + 6 * arc(u), z - 5.4]], [1.5, 0.95, 0.25], 6, { color: BONE });
    for (const side of [-1, 1]) {
      const broken = (i === 3 && side === 1) || (i === 9 && side === -1);
      const lean = kit.random() * 2 - 1;
      const line = smoothPath([
        [side * 1.6, high - 0.6, z],
        [side * wide * 0.66, high * 0.97, z + 1.5],
        [side * wide, high * 0.62, z + 3 + lean],
        [side * wide * 0.96, high * 0.28, z + 3 + lean * 2],
        [side * wide * 0.7, -3, z + 1.5 + lean * 2],
      ], 18);
      const kept = broken ? line.slice(0, 8) : line;
      kit.tube(kept, kept.map((_, k) => 1.75 - 1.05 * (k / 18)), 8, { color: BONE, smooth: true, vary: 0.02 }, { flatten: 0.72 });
      if (!broken) {
        const [wx, wz] = toWorld(side * wide * 0.74, z + 1.6);
        footing.post(wx, wz, 1.5, floor - 4, floor + 9);
      }
    }
  }

  // The tail runs out along the sand, sinking as it goes, one long knuckled line.
  const tail = [];
  for (let i = 0; i < 13; i += 1) {
    const t = i / 12;
    const z = -middle * SPACING - 7 - i * 6.4;
    const x = Math.sin(t * 2.4) * 30;
    const [wx, wz] = toWorld(x, z);
    const y = field.height(wx, wz) - floor + 1.1 + 14 * (1 - smoothstep(0, 0.4, t)) - t * 1.3;
    tail.push([x, y, z]);
    kit.boulder(3 - 1.7 * t, 1, 0.15, { at: [x, y, z], size: [1.2, 0.9, 1.25], color: BONE });
    kit.tube([[x, y, z], [x, y + 4.8 * (1 - t), z - 2.6]], [1 - 0.6 * t, 0.2], 5, { color: BONE });
  }
  kit.tube(tail, tail.map((_, i) => 1.7 - i * 0.09), 7, { color: BONE, smooth: true });

  // The skull: a long wedge with a crown of antlers, its jaw on the sea floor.
  const face = middle * SPACING + 15;
  kit.tube([[0, 20, face - 8], [0, 18, face], [0, 13.5, face + 14], [0, 8, face + 28], [0, 4.6, face + 39]], [5, 9.4, 8.6, 5.4, 2.2], 10, { color: BONE, smooth: true, vary: 0.02 }, { flatten: 0.78, wobble: 0.08 });
  for (const side of [-1, 1]) {
    kit.ball(3.1, 1, { at: [side * 7, 16.6, face + 8], size: [0.72, 1, 1.2], color: '#4b3b4c', vary: 0 });
    kit.ball(1.2, 1, { at: [side * 2.3, 9.6, face + 30], size: [0.6, 0.8, 1.4], color: '#5a4757', vary: 0 });
    kit.tube([[side * 6.6, 12, face + 2], [side * 7.6, 4, face + 9], [side * 5, 1.2, face + 24], [side * 1.2, 1.4, face + 37]], [2.2, 2, 1.5, 0.9], 7, { color: BONE, smooth: true });
    const crown = smoothPath([[side * 4.5, 23, face - 3], [side * 13, 31, face - 7], [side * 22, 41, face - 6], [side * 25, 53, face + 3]], 12);
    kit.tube(crown, crown.map((_, k) => 1.9 - k * 0.135), 7, { color: ['#e8d2a8', '#f0a990'], smooth: true });
    for (const [k, reach] of [[4, 9], [7, 11], [9, 8]]) {
      const root = crown[k];
      kit.tube([[root.x, root.y, root.z], [root.x + side * reach * 0.55, root.y + reach * 0.6, root.z + 3], [root.x + side * reach * 0.6, root.y + reach * 1.25, root.z + 5]], [1.1, 0.75, 0.2], 6, { color: ['#eecfa6', '#f0a990'] });
    }
    const [jx, jz] = toWorld(side * 6.4, face + 14);
    footing.post(jx, jz, 2.4, floor - 4, floor + 5);
  }
  const [sx, sz] = toWorld(0, face + 4);
  footing.post(sx, sz, 7.4, floor + 9, floor + 26);

  // Pilgrims strung lanterns down the nave.
  for (let i = 1; i < PAIRS - 1; i += 1) {
    const u = (i - middle) / middle;
    const z = (i - middle) * SPACING;
    const high = 13 + 31 * arc(u);
    const drop = 9 + kit.random() * 9;
    kit.tube([[0, high - 2, z], [0, high - drop, z]], 0.07, 4, { color: '#6b4a4a' });
    kit.ball(0.95, 1, { at: [0, high - drop - 0.8, z], size: [1, 1.25, 1], color: '#ffc46b', glow: 1.9, vary: 0 });
  }
  return { mesh: kit.mesh(stone), lamp: { x: place.x, y: floor, z: place.z }, look: { x: place.x, y: floor + 28, z: place.z } };
}
