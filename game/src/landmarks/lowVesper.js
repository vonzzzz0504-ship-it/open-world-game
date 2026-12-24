// Low Vesper: a town that would not move when the sea did. Streets at ebb, chimneys at flood, and a
// belfry whose stair fell in long ago.
import * as THREE from '../../vendor/three.module.min.js';
import { MeshKit } from '../core/meshKit.js';

const PLASTER = ['#efc9b0', '#f3e2c4', '#cfe0d6', '#e6b7a4', '#f6ead2'];
const TILES = ['#cf5f4e', '#3f8f8f', '#e08a4e', '#55629c', '#cf5f4e'];
const DARK = '#3b3350';
const BALCONY = 7.6;

function house(kit, footing, origin, { x, z, w, d, h, turn, plaster, tile, lit }) {
  const at = (lx, y, lz) => [x + lx * Math.cos(turn) + lz * Math.sin(turn), y, z - lx * Math.sin(turn) + lz * Math.cos(turn)];
  kit.box(w, h, d, { at: at(0, h / 2, 0), turn: [0, turn, 0], color: [plaster, '#fff3dc'] });
  kit.box(w + 0.5, 0.35, d + 0.5, { at: at(0, h * 0.52, 0), turn: [0, turn, 0], color: '#b98a72' });
  // A hipped roof with a flared eave.
  const eave = 1;
  const peak = 2.6 + w * 0.32;
  const ridge = Math.max(0.2, (d - w) / 2);
  const corner = [[-w / 2 - eave, h - 0.3, -d / 2 - eave], [w / 2 + eave, h - 0.3, -d / 2 - eave], [w / 2 + eave, h - 0.3, d / 2 + eave], [-w / 2 - eave, h - 0.3, d / 2 + eave]];
  const top = [[0, h + peak, -ridge], [0, h + peak, ridge]];
  const triangles = [corner[1], corner[0], top[0], corner[2], corner[1], top[0], corner[2], top[0], top[1], corner[3], corner[2], top[1], corner[0], corner[3], top[1], corner[0], top[1], top[0]];
  const roof = new THREE.BufferGeometry();
  roof.setAttribute('position', new THREE.Float32BufferAttribute(triangles.flatMap(([a, b, c]) => at(a, b, c)), 3));
  roof.computeVertexNormals();
  kit.add(roof, { color: [tile, '#f0a27a'], vary: 0.07 });
  for (const side of [-1, 1]) {
    for (let k = 0; k < Math.floor(d / 3); k += 1) {
      for (const level of h > 9 ? [0.26, 0.74] : [0.55]) {
        const glowing = lit && kit.random() < 0.28;
        const lz = (k + 0.5 - Math.floor(d / 3) / 2) * 2.7;
        kit.box(0.2, 1.7, 1.05, { at: at(side * (w / 2 + 0.03), h * level, lz), turn: [0, turn, 0], color: glowing ? '#ffc76f' : DARK, glow: glowing ? 1.4 : 0, vary: 0 });
      }
    }
  }
  footing.block(origin.x + x, origin.z + z, w, d, turn, origin.y - 3, origin.y + h);
  footing.block(origin.x + x, origin.z + z, w * 0.5, d * 0.8, turn, origin.y + h, origin.y + h + peak * 0.62);
}

function belfry(kit, footing, origin) {
  const lift = BALCONY - origin.y;
  const tilt = new THREE.Matrix4().makeRotationZ(-0.045).setPosition(origin.x + 0.045 * lift, origin.y, origin.z);
  kit.within(tilt);
  kit.box(9.4, 44, 9.4, { at: [0, 20, 0], color: ['#d8a58e', '#f8e4c6'] });
  for (const y of [4, lift + 11, 34]) kit.box(10.4, 0.9, 10.4, { at: [0, y, 0], color: '#a8705f' });
  for (const [cx, cz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) kit.box(1.5, 45, 1.5, { at: [cx * 4.7, 20.5, cz * 4.7], color: ['#b77f6b', '#eac3a2'] });

  // The balcony the flood will reach, its rail broken where boats have knocked.
  kit.box(16, 0.7, 16, { at: [0, lift - 0.35, 0], color: '#c79a78' });
  for (let i = -3; i <= 3; i += 1) {
    kit.box(1, 2.2, 1, { at: [i * 2.3, lift - 1.7, 7], color: '#a8705f' }).box(1, 2.2, 1, { at: [i * 2.3, lift - 1.7, -7], color: '#a8705f' });
    if (Math.abs(i) > 1) {
      kit.box(0.3, 1.1, 0.3, { at: [i * 2.5, lift + 0.5, 7.7], color: '#8a5a4c' }).box(0.3, 1.1, 0.3, { at: [i * 2.5, lift + 0.5, -7.7], color: '#8a5a4c' });
    }
  }
  for (const side of [-1, 1]) {
    kit.box(3, 4.4, 0.3, { at: [0, lift + 2.2, side * 4.8], color: DARK });
    // A clock that tells the moon instead of the hour.
    kit.add(new THREE.CylinderGeometry(3.4, 3.4, 0.4, 28).rotateX(Math.PI / 2), { at: [0, 29, side * 4.85], color: '#fff1d0', glow: 0.35, vary: 0 });
    kit.add(new THREE.TorusGeometry(3.4, 0.35, 6, 28), { at: [0, 29, side * 5], color: '#7c4a4a' });
    kit.ball(1.6, 2, { at: [0.8, 29.3, side * 5.05], size: [1, 1, 0.12], color: '#46507f', vary: 0 });
  }
  // Open arches with the bell, then a tall spire.
  for (const [cx, cz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) kit.box(2.1, 9.5, 2.1, { at: [cx * 4, 46.6, cz * 4], color: '#eac3a2' });
  kit.box(10.8, 1.2, 10.8, { at: [0, 52, 0], color: '#a8705f' });
  const bell = [[0.4, 3.6], [1.5, 3.3], [1.9, 1.6], [2.4, 0.5], [3, 0]].map(([r, y]) => new THREE.Vector2(r, y));
  kit.add(new THREE.LatheGeometry(bell, 16), { at: [0, 45.4, 0], color: ['#c48a3e', '#f4cf7a'], smooth: true, vary: 0 });
  kit.cone(8, 17, 4, { at: [0, 52.6, 0], turn: [0, Math.PI / 4, 0], color: ['#c9574a', '#f0935f'] });
  kit.ball(0.9, 1, { at: [0, 70, 0], color: '#ffd98a', glow: 1.2 });
  footing.block(origin.x, origin.z, 9.8, 9.8, 0, origin.y - 3, origin.y + 53);
  footing.block(origin.x, origin.z, 16, 16, 0, BALCONY - 0.7, BALCONY, true);
}

export function buildLowVesper({ place, field, footing, stone }) {
  const kit = new MeshKit(37);
  const ground = field.height(place.x, place.z);
  const origin = { x: place.x, y: ground, z: place.z };
  const home = new THREE.Matrix4().makeTranslation(origin.x, origin.y, origin.z);
  kit.within(home);

  // Two broken rings of houses around the square, looking inward.
  for (const [ring, count, gap] of [[40, 9, 0.3], [72, 15, 0.12], [101, 13, 0.2]]) {
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2 + gap + kit.random() * 0.12;
      if (kit.random() < 0.13) continue;
      const r = ring + (kit.random() - 0.5) * 8;
      const pick = Math.floor(kit.random() * PLASTER.length);
      house(kit, footing, origin, {
        x: Math.cos(angle) * r,
        z: Math.sin(angle) * r,
        w: 7 + kit.random() * 2.5,
        d: 9 + kit.random() * 5,
        h: 6.5 + kit.random() * 7,
        turn: -angle + (kit.random() - 0.5) * 0.3,
        plaster: PLASTER[pick],
        tile: TILES[pick],
        lit: true,
      });
    }
  }

  // The old sea wall's arcade, still walking out toward the deep.
  for (let i = 0; i < 8; i += 1) {
    const x = -28 - i * 11.5;
    const z = 22 + i * 5.2;
    const top = 17 - i * 0.9;
    kit.box(3, top + 3, 3.4, { at: [x, (top - 3) / 2, z], turn: [0, 0.42, 0], color: ['#b98873', '#edc9a6'] });
    footing.block(origin.x + x, origin.z + z, 3.2, 3.6, 0.42, ground - 3, ground + top);
    if (i < 7 && i !== 4) {
      const arch = Array.from({ length: 9 }, (_, k) => {
        const t = k / 8;
        return [x - 11.5 * t, top - 5 + Math.sin(t * Math.PI) * 4.4 - 0.9 * t, z + 5.2 * t];
      });
      kit.tube(arch, 1.25, 6, { color: '#dcae90' });
      kit.box(12.8, 1.3, 3.8, { at: [x - 5.75, top + 0.3, z + 2.6], turn: [0, 0.42, 0.078], color: '#e6bd9c' });
      footing.block(origin.x + x - 5.75, origin.z + z + 2.6, 12.8, 3.8, 0.42, ground + top - 0.6, ground + top + 0.9);
    }
  }

  // The drum tower that lost its dome.
  kit.column(6, 6.8, 27, 16, { at: [42, -2, -58], color: ['#c98f7c', '#f3dcc0'] });
  kit.add(new THREE.SphereGeometry(6.7, 16, 8, 0, Math.PI * 1.25, 0, Math.PI / 2), { at: [42, 25, -58], color: ['#3f8f8f', '#8cc9b8'], smooth: true });
  footing.post(origin.x + 42, origin.z - 58, 6.6, ground - 3, ground + 25);

  belfry(kit, footing, origin);
  return { mesh: kit.mesh(stone), lamp: { x: place.x, y: BALCONY, z: place.z + 6.3 }, look: { x: place.x, y: 34, z: place.z } };
}
