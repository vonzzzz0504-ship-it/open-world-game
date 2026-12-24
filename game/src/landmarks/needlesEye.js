// The Needle's Eye: a sandstone arch with a ledge no path reaches. The blowhole at its foot is the stair.
import * as THREE from '../../vendor/three.module.min.js';
import { MeshKit, smoothPath, tubeGeometry } from '../core/meshKit.js';
import { fbm, noise2 } from '../core/noise.js';

const LEDGE = 47;
const STRATA = ['#b9573b', '#d9804a', '#e8a866', '#c4643f', '#f0c98c', '#cf7446'].map((hex) => new THREE.Color(hex));

export function paintStrata(point, shade) {
  const y = point.y * 0.23 + fbm(point.x * 0.02, point.z * 0.02, 2) * 2.2;
  const k = Math.floor(y);
  const pick = STRATA[(((k * 7) % STRATA.length) + STRATA.length) % STRATA.length];
  shade.lerp(pick, 0.92);
}

export function buildNeedlesEye({ place, footing, rock, cloth }) {
  const kit = new MeshKit(41);
  const { x: cx, z: cz } = place;
  kit.within(new THREE.Matrix4().makeTranslation(cx, 0, cz));

  const line = smoothPath([[-58, 0, 4], [-52, 24, 2], [-45, 48, 0], [-27, 70, -2], [2, 79, -2], [29, 71, 0], [46, 49, 1], [53, 24, 1], [60, 0, 0]], 58);
  const radii = line.map((_, i) => {
    const t = Math.abs((i / 58) * 2 - 1);
    return 7.2 + 12.5 * t ** 2.4;
  });
  const arch = tubeGeometry(line, radii, 18);
  const at = arch.attributes.position;
  const point = new THREE.Vector3();
  for (let i = 0; i < at.count; i += 1) {
    point.fromBufferAttribute(at, i);
    const push = 1 + 0.1 * noise2(point.y * 0.17, point.x * 0.05 + point.z * 0.09) + 0.13 * noise2(point.x * 0.08 + 3, point.y * 0.06 + point.z * 0.11);
    const near = line[Math.min(58, Math.floor(i / 18))];
    at.setXYZ(i, near.x + (point.x - near.x) * push, point.y, near.z + (point.z - near.z) * push);
  }
  kit.add(arch, { color: '#cf7446', paint: paintStrata, vary: 0.05 });
  line.forEach((p, i) => {
    if (i % 2 === 0) footing.post(cx + p.x, cz + p.z, radii[i] * 0.9, p.y - radii[i] * 0.9, p.y + radii[i] * 0.86);
  });

  // The ledge with its lamp, above the blowhole.
  kit.add(new THREE.CylinderGeometry(6.4, 3.2, 3.6, 11), { at: [36, LEDGE - 1.8, 22], color: '#d9804a', paint: paintStrata });
  kit.tube([[43, LEDGE - 6, 6], [40, LEDGE - 4, 14], [36, LEDGE - 3.2, 21]], [6, 4.4, 2.6], 9, { color: '#cf7446', paint: paintStrata });
  footing.post(cx + 36, cz + 22, 6.3, LEDGE - 3.4, LEDGE, true);
  footing.post(cx + 41, cz + 13, 4, LEDGE - 7, LEDGE - 0.2);

  // Fallen blocks around the feet.
  for (let i = 0; i < 16; i += 1) {
    const angle = kit.random() * Math.PI * 2;
    const r = 62 + kit.random() * 34;
    const size = 2 + kit.random() * 4.5;
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r * 0.7;
    const y = footing.field.height(cx + x, cz + z);
    kit.boulder(size, 1, 0.3, { at: [x, y + size * 0.3, z], color: '#c4643f', paint: paintStrata });
    footing.post(cx + x, cz + z, size * 0.85, y - 3, y + size * 0.95);
  }

  // Long pennants from the crown, each dyed with a phase of the moon.
  const banners = new MeshKit(42).within(new THREE.Matrix4().makeTranslation(cx, 0, cz));
  [[-18, 26, '#d9604f'], [-8, 34, '#f0b75e'], [3, 38, '#2f8587'], [14, 33, '#f0b75e'], [24, 24, '#d9604f']].forEach(([x, long, color], n) => {
    const top = 78 - Math.abs(x) * 0.42 - 7;
    const rows = Array.from({ length: 13 }, (_, k) => {
      const t = k / 12;
      const half = 1.9 * (1 - t * 0.35);
      const z = -2 + Math.sin(t * 5 + n) * 1.4;
      return [[x - half, top - long * t, z], [x, top - long * t - (k === 12 ? -2.4 : 0), z + 0.35], [x + half, top - long * t, z]];
    });
    banners.sheet(rows, { color, smooth: true, vary: 0 });
    banners.ball(1.25, 2, { at: [x, top - 6, -2 + Math.sin((6 / long) * 5 + n) * 1.4], size: [1, 1, 0.35], color: '#fff1d0', glow: 0.5, vary: 0 });
    banners.box(5, 0.35, 0.35, { at: [x, top, -2], color: '#6b4a4a' });
  });
  const mesh = new THREE.Group();
  mesh.add(kit.mesh(rock), banners.mesh(cloth));
  return { mesh, lamp: { x: cx + 36, y: LEDGE, z: cz + 23 }, look: { x: cx, y: 62, z: cz } };
}
