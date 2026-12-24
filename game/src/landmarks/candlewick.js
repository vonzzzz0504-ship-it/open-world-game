// Candlewick: a lighthouse that stood too close to its own flame. Wax runs down it, a stair winds up it.
import * as THREE from '../../vendor/three.module.min.js';
import { MeshKit } from '../core/meshKit.js';

const WAX = '#fbeccd';
const WAX_SHADE = '#e9cfa6';
const CORAL = '#d9604f';
const TIMBER = '#8a5a44';
const RISE = 26;
const PITCH = 8.7;

/** Two shells of one tapering drum: the coral ribbon that climbs it, and the wax between. */
function ribbonDrum(rTop, rBottom, height, sides, rows, turns) {
  const shells = [[], []];
  const point = (i, j) => {
    const angle = (i / sides - (j / rows) * turns) * Math.PI * 2;
    const r = rBottom + (rTop - rBottom) * (j / rows);
    return [Math.cos(angle) * r, (height * j) / rows, Math.sin(angle) * r];
  };
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < sides; i += 1) {
      const quad = [point(i, j), point(i, j + 1), point(i + 1, j), point(i + 1, j), point(i, j + 1), point(i + 1, j + 1)];
      shells[i / sides < 0.32 ? 0 : 1].push(...quad.flat());
    }
  }
  return shells.map((list) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(list, 3));
    geometry.computeVertexNormals();
    return geometry;
  });
}

export function buildCandlewick({ place, field, footing, stone }) {
  const kit = new MeshKit(11);
  const base = field.height(place.x, place.z);
  const deck = base + RISE;
  kit.within(new THREE.Matrix4().makeTranslation(place.x, base, place.z));

  const [ribbon, wax] = ribbonDrum(3.7, 5.1, 30, 28, 40, 2.6);
  kit.add(ribbon, { color: CORAL, vary: 0.03 }).add(wax, { color: [WAX_SHADE, WAX], vary: 0.03 });
  kit.column(8.6, 9.6, 1.1, 14, { at: [0, -0.9, 0], color: '#a89a94' });

  // Wax that ran and set: a thick lip under the gallery with long drips below it.
  kit.column(6.9, 5.4, 1.5, 24, { at: [0, RISE - 1.9, 0], color: WAX, smooth: true });
  for (let i = 0; i < 19; i += 1) {
    const angle = (i / 19) * Math.PI * 2 + kit.random() * 0.2;
    const long = 1.4 + kit.random() ** 2 * 7;
    const r = 0.42 + kit.random() * 0.4;
    const x = Math.cos(angle) * (4.75 + r * 0.4);
    const z = Math.sin(angle) * (4.75 + r * 0.4);
    kit.tube([[x, RISE - 1, z], [x * 0.985, RISE - 1 - long * 0.6, z * 0.985], [x * 0.97, RISE - 1 - long, z * 0.97]], [r * 0.7, r * 0.82, r * 1.15], 8, { color: WAX, smooth: true, vary: 0 });
  }

  const turns = RISE / PITCH;
  const treads = Math.round(turns * 26);
  for (let i = 0; i <= treads; i += 1) {
    const angle = (i / 26) * Math.PI * 2;
    const y = (i / 26) * PITCH;
    kit.box(3.2, 0.26, 1.9, { at: [Math.cos(angle) * 5.9, y - 0.13, Math.sin(angle) * 5.9], turn: [0, -angle, 0], color: i % 2 ? '#c49a76' : '#b5866a' });
    if (i % 2 === 0 && i < treads - 3) kit.box(0.13, 1.15, 0.13, { at: [Math.cos(angle) * 7.35, y + 0.5, Math.sin(angle) * 7.35], color: TIMBER });
  }
  const rail = Array.from({ length: 60 }, (_, i) => {
    const angle = ((i / 59) * (treads - 4) * Math.PI * 2) / 26;
    return [Math.cos(angle) * 7.35, (angle / (Math.PI * 2)) * PITCH + 1.08, Math.sin(angle) * 7.35];
  });
  kit.tube(rail, 0.09, 5, { color: TIMBER });

  // The gallery, the lantern room and a roof that slumped into a flame.
  kit.column(7.5, 7.2, 0.5, 26, { at: [0, RISE - 0.5, 0], color: '#c49a76' });
  for (let i = 0; i < 22; i += 1) {
    const angle = (i / 22) * Math.PI * 2;
    if (angle > 5.5 || angle < 0.35) continue;
    kit.box(0.14, 1.05, 0.14, { at: [Math.cos(angle) * 7.2, RISE + 0.5, Math.sin(angle) * 7.2], color: TIMBER });
  }
  kit.column(2.7, 2.9, 1.2, 12, { at: [0, RISE + 3.6, 0], color: CORAL });
  kit.column(2.35, 2.35, 4.4, 12, { at: [0, RISE + 4.8, 0], color: '#ffd27a', glow: 1.5, vary: 0 });
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2;
    kit.box(0.24, 4.4, 0.24, { at: [Math.cos(angle) * 2.5, RISE + 7, Math.sin(angle) * 2.5], color: '#4a3a4f' });
  }
  kit.tube([[0, RISE + 9, 0], [0, RISE + 10.4, 0], [0.5, RISE + 13.6, 0], [0.1, RISE + 17, 0.2], [1.3, RISE + 20.4, 0]], [3.7, 3.5, 2.1, 0.95, 0.12], 14, { color: ['#c14f45', '#f1a24e'], smooth: true, vary: 0 });

  footing.post(place.x, place.z, 4.6, base - 3, base + 32);
  footing.helix(place.x, place.z, 4.4, 7.6, base, deck, PITCH, 0);
  footing.post(place.x, place.z, 7.5, deck - 0.5, deck, true);
  return { mesh: kit.mesh(stone), lamp: { x: place.x, y: deck, z: place.z - 5.9 }, look: { x: place.x, y: base + 24, z: place.z } };
}
