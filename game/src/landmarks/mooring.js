// The Mooring: a stone hand as tall as a hill, open under the moon, waiting for something to hold.
import * as THREE from '../../vendor/three.module.min.js';
import { MeshKit, smoothPath, tubeGeometry } from '../core/meshKit.js';
import { fbm } from '../core/noise.js';

const S = 1.32;
const DECK = 46;
const PITCH = 15.5;
const SLATE = ['#7f89a6', '#dfe2ea'];

function weather(point, shade) {
  const crack = Math.abs(fbm(point.x * 0.045 + 5, point.y * 0.04 + point.z * 0.03, 3));
  if (crack < 0.035) shade.multiplyScalar(0.72);
  const moss = fbm(point.x * 0.03, point.y * 0.05, 3);
  if (moss > 0.18) shade.lerp(new THREE.Color('#7f9d7c'), 0.45);
}

export function buildMooring({ place, field, footing, stone, bronze }) {
  const kit = new MeshKit(79);
  const base = field.height(place.x, place.z);
  kit.within(new THREE.Matrix4().makeScale(S, S, S).setPosition(place.x, base, place.z));
  const limb = (points, radii, options = {}) => {
    const line = smoothPath(points, radii.length * 4);
    const widths = line.map((_, i) => {
      const t = (i / (line.length - 1)) * (radii.length - 1);
      const k = Math.min(radii.length - 2, Math.floor(t));
      return radii[k] + (radii[k + 1] - radii[k]) * (t - k);
    });
    kit.add(tubeGeometry(line, widths, 14, { flatten: options.flatten ?? 1, wobble: 0.05 }), { color: SLATE, smooth: true, paint: weather, vary: 0.02 });
  };

  limb([[0, -6, 0], [0, 12, 0], [0, 30, 0], [0, 40, 0]], [13.6, 11.6, 9.8, 9.6]);
  // The palm, then four fingers fanned and curling toward the south, and the thumb.
  kit.boulder(1, 3, 0.06, { at: [0, 53, 0], size: [17, 18, 8.6], color: SLATE, smooth: true, paint: weather, vary: 0.02 });
  const fingers = [
    { x: -13, lean: -1.5, long: 41, r: 4.5 },
    { x: -4.6, lean: -0.55, long: 50, r: 4.9 },
    { x: 4.6, lean: 0.45, long: 48, r: 4.8 },
    { x: 13, lean: 1.35, long: 38, r: 4.3 },
  ];
  for (const { x, lean, long, r } of fingers) {
    const at = (t, z) => [x + lean * 9 * t, 60 + long * t, z];
    limb([at(0, 0), at(0.32, -2.5), at(0.62, -1.5), at(0.86, 3), at(1, 8.5)], [r * 1.2, r * 1.06, r, r * 0.88, r * 0.62]);
    for (const t of [0.34, 0.66]) {
      const [jx, jy, jz] = at(t, t < 0.5 ? -2.4 : -1);
      kit.add(new THREE.TorusGeometry(r * 1.04, 0.42, 5, 16).rotateX(Math.PI / 2), { at: [jx, jy, jz], turn: [0.1, 0, -lean * 0.2], color: '#6f7894', smooth: true });
    }
    const [nx, ny, nz] = at(0.98, 5.8);
    kit.ball(r * 0.5, 1, { at: [nx, ny, nz - 3.4], size: [0.95, 1.25, 0.4], color: '#eef0f4', smooth: true });
  }
  limb([[12, 44, 0], [22, 51, 3], [29, 61, 5.5], [31, 74, 9]], [6.6, 5.7, 4.9, 3.1]);

  // The mark on the palm: the moon in its ring, cut deep.
  for (const [r, w] of [[8.4, 0.5], [5.6, 0.5]]) kit.add(new THREE.TorusGeometry(r, w, 5, 34), { at: [0, 55, 8.1], size: [1, 1, 0.5], color: '#5f6a8b' });
  kit.add(new THREE.CylinderGeometry(3.3, 3.3, 0.9, 24).rotateX(Math.PI / 2), { at: [0, 55, 8.3], color: '#ffe3a6', glow: 0.7, vary: 0 });

  // Steps cut around the wrist, and the deck where the last rope is tied.
  const yard = new MeshKit(80).within(new THREE.Matrix4().makeTranslation(place.x, base, place.z));
  const treads = Math.round((DECK / PITCH) * 40);
  for (let i = 0; i <= treads; i += 1) {
    const a = (i / 40) * Math.PI * 2 + Math.PI / 2;
    const y = (i / 40) * PITCH;
    yard.box(6.4, 0.6, 3.1, { at: [Math.cos(a) * 17.6, y - 0.3, Math.sin(a) * 17.6], turn: [0, -a, 0], color: i % 2 ? '#b4bacb' : '#a2a9bd' });
    if (i % 8 === 4) yard.ball(0.5, 1, { at: [Math.cos(a) * 20.4, y + 0.9, Math.sin(a) * 20.4], color: '#ffd38a', glow: 1.6 });
  }
  yard.column(22, 20.5, 1.4, 30, { at: [0, DECK - 1.4, 0], color: '#b4bacb' });
  yard.box(1.6, 2.6, 1.6, { at: [-2.2, DECK + 1.3, 18], color: '#5b5f7c' }).box(1.6, 2.6, 1.6, { at: [2.2, DECK + 1.3, 18], color: '#5b5f7c' });
  yard.add(new THREE.CylinderGeometry(0.75, 0.75, 7.4, 10).rotateZ(Math.PI / 2), { at: [0, DECK + 2.3, 18], color: '#d6a24e' });
  // A chain that parted, its last links still hanging.
  for (let i = 0; i < 8; i += 1) {
    yard.add(new THREE.TorusGeometry(1.7, 0.45, 6, 12), { at: [-19 - i * 0.4, 36 - i * 2.9, 9], turn: [0, i % 2 ? Math.PI / 2 : 0, 0], size: [0.8, 1.15, 0.8], color: '#6d5a5e', smooth: true });
  }
  const r = 11.6 * S;
  footing.post(place.x, place.z, r + 0.2, base - 4, base + 112);
  footing.helix(place.x, place.z, r, 20.8, base, base + DECK, PITCH, Math.PI / 2);
  footing.post(place.x, place.z, 22, base + DECK - 1.4, base + DECK, true);

  const mesh = new THREE.Group();
  mesh.add(kit.mesh(stone), yard.mesh(stone));

  // Six gems on a bronze bracelet: one wakes for each lamp that is lit.
  const bracelet = new MeshKit(81).within(new THREE.Matrix4().makeScale(S, S, S).setPosition(place.x, base, place.z));
  bracelet.add(new THREE.CylinderGeometry(10.9, 11.3, 4, 30, 1, true), { at: [0, 38.4, 0], color: ['#9a6a3e', '#e2b063'], smooth: true });
  mesh.add(bracelet.mesh(bronze));
  const gems = [];
  for (let i = 0; i < 6; i += 1) {
    const a = Math.PI / 2 + (i - 2.5) * 0.36;
    const gem = new THREE.Mesh(new THREE.IcosahedronGeometry(1.75 * S, 0), new THREE.MeshBasicMaterial({ color: '#4c4f6e' }));
    gem.position.set(place.x + Math.cos(a) * 11.4 * S, base + 38.4 * S, place.z + Math.sin(a) * 11.4 * S);
    mesh.add(gem);
    gems.push(gem);
  }
  return { mesh, gems, cleat: { x: place.x, y: base + DECK, z: place.z + 19.6 }, look: { x: place.x, y: base + 92, z: place.z } };
}
