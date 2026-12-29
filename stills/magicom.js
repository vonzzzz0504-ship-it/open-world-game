// MAGICOM: a rice cooker cut open at night. A finger on the lever lifts the magnet onto the ferrite, and the plate heats.
import * as THREE from '../game/vendor/three.module.min.js';
import { seededRandom } from '../game/src/core/noise.js';
import { GRAIN, canvas, part, sculpt, shootPixels, write } from './pixel.js';

const random = seededRandom(88);
const { PI } = Math;

export function build() {
  const scene = new THREE.Scene();
  const put = (mesh, x = 0, y = 0, z = 0, turn = 0) => { mesh.position.set(x, y, z); mesh.rotation.z = turn; scene.add(mesh); return mesh; };
  const box = (w, h, d, bevel = 0.04) => {
    const s = new THREE.Shape([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => new THREE.Vector2(x * (w / 2 - bevel), y * (h / 2 - bevel))));
    return new THREE.ExtrudeGeometry(s, { depth: d - bevel * 2, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1 }).translate(0, 0, bevel - d / 2);
  };
  const tube = (points, r, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed, 'catmullrom', 0.12), points.length * 14, r, 8, closed);
  const turned = (profile, from = 0, sweep = PI * 2) => new THREE.LatheGeometry(profile.map((p) => new THREE.Vector2(...p)), 72, from, sweep);
  /** The back half of a bowl with walls `t` thick, and the flat rim the cut leaves. */
  const cutBowl = (r, bottom, top, corner, t, ramp, inside, shine) => {
    const arc = (rad, y0, c) => Array.from({ length: 9 }, (_, i) => [rad - c + c * Math.sin((i / 8) * PI / 2), y0 + c - c * Math.cos((i / 8) * PI / 2)]);
    const outer = [...arc(r, bottom, corner), [r, top]];
    const inner = [...arc(r - t, bottom + t, corner * 0.8), [r - t, top]];
    put(part(turned([[0, bottom + t], ...inner], PI / 2, PI), inside, { shine }));
    const half = [[0, bottom], ...outer, ...inner.reverse(), [0, bottom + t]];
    const ring = [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])];
    put(part(new THREE.ExtrudeGeometry(new THREE.Shape(ring.map((p) => new THREE.Vector2(...p))), { depth: 0.1, bevelSize: 0.03, bevelThickness: 0.05, bevelSegments: 2 }), ramp, { shine }), 0, 0, -0.05);
  };

  // Kitchen: a wall with a window, and the counter.
  const wall = new THREE.Shape([[-8, -1], [8, -1], [8, 12], [-8, 12]].map((p) => new THREE.Vector2(...p)));
  wall.holes.push(new THREE.Path([[-2.7, 6.3], [2.1, 6.3], [2.1, 11], [-2.7, 11]].map((p) => new THREE.Vector2(...p))));
  put(part(new THREE.ShapeGeometry(wall), 'wall'), 0, 0, -3.2);
  for (let y = 0.9; y < 6; y += 1.15) put(part(box(16, 0.05, 0.03, 0.01), 'wall', { step: 1 }), 0, y, -3.19);
  for (let y = 0.9, row = 0; y < 5; y += 1.15, row += 1) for (let x = -5 + (row % 2) * 0.8; x < 7; x += 1.6) put(part(box(0.05, 1.15, 0.03, 0.01), 'wall', { step: 1 }), x, y + 0.57, -3.19);
  put(part(box(5.5, 0.32, 0.7), 'wood', { grain: GRAIN.streak }), -0.3, 6.2, -3);
  for (const x of [-2.75, -0.3, 2.15]) put(part(box(0.2, 5, 0.25), 'wood', { grain: GRAIN.streak }), x, 8.7, -3.05);
  put(part(box(5, 0.14, 0.2), 'wood', { grain: GRAIN.streak }), -0.3, 8.35, -3.05);
  put(part(box(16, 0.42, 6.4, 0.08), 'wood', { grain: GRAIN.streak }), 0, -0.21, 0);
  put(part(box(16, 5, 0.2), 'wood', { step: 1, grain: GRAIN.streak }), 0, -2.9, 2.6);
  for (const x of [-3.1, 0.9, 4.9]) {
    put(part(box(3.7, 1.5, 0.24, 0.07), 'wood', { grain: GRAIN.streak }), x, -1.55, 2.75);
    put(part(box(3.7, 3, 0.24, 0.07), 'wood', { grain: GRAIN.streak }), x, -4, 2.75);
    put(part(new THREE.SphereGeometry(0.17, 20, 14), 'brass', { shine: 1 }), x, -1.5, 3.05);
  }

  // Cooker: body, lid and feet.
  cutBowl(2.3, 0.22, 5, 0.35, 0.24, 'cream', 'slate', 0.2);
  for (const x of [-1.6, 1.6]) put(part(new THREE.CylinderGeometry(0.28, 0.22, 0.24, 20), 'slate'), x, 0.12, -0.2);
  // The lid throws no shadow: it would hide everything the cut shows.
  const lid = (profile, ramp, shine) => { put(part(turned(profile), ramp, { shine })).castShadow = false; };
  lid([[2.3, 5.05], [2.25, 5.24], [1.95, 5.6], [1.4, 5.9], [0.7, 6.07], [0, 6.12]], 'cream', 0.35);
  lid([[2.2, 4.93], [2.36, 4.93], [2.46, 5.01], [2.45, 5.17], [2.4, 5.2], [2.2, 5.08]], 'red', 0.6);
  lid([[0.24, 6.05], [0.3, 6.24], [0.44, 6.38], [0.36, 6.53], [0, 6.6]], 'red', 1);
  put(part(new THREE.CylinderGeometry(0.15, 0.18, 0.16, 16), 'steel', { shine: 0.6 }), 1.25, 5.92, 0.55, -0.35);
  for (const [x, y, r] of [[1.32, 6.26, 0.13], [1.52, 6.55, 0.19], [1.26, 6.85, 0.25], [1.6, 7.25, 0.31], [1.26, 7.7, 0.26], [1.62, 8.08, 0.2], [1.38, 8.42, 0.13]]) put(part(new THREE.SphereGeometry(r, 18, 12), 'steam'), x, y, 0.55);

  // Pot, rice under boiling water.
  cutBowl(1.86, 2.67, 4.91, 0.42, 0.11, 'steel', 'steel', 0.7);
  const water = new THREE.Shape([[-1.74, 3.15], [-1.6, 2.9], [-1.3, 2.78], [1.3, 2.78], [1.6, 2.9], [1.74, 3.15], [1.74, 4.47], [-1.74, 4.47]].map((p) => new THREE.Vector2(...p)));
  put(part(new THREE.ShapeGeometry(water), 'water', { step: 2 }), 0, 0, -0.12);
  put(part(turned([[0, 4.47], [1.74, 4.47]], PI / 2, PI), 'water', { step: 4 }), 0, 0, -0.1);
  const seats = [];
  for (let y = 2.88; y < 3.85; y += 0.125) for (let x = -1.66; x < 1.68; x += 0.215) {
    const edge = 1.68 - Math.max(0, 3.15 - y) * 1.1;
    const at = x + (random() - 0.5) * 0.1 + (Math.round(y * 8) % 2) * 0.1;
    if (Math.abs(at) < edge && y < 3.65 + 0.12 * Math.sin(x * 2.3)) seats.push([at, y + (random() - 0.5) * 0.05]);
  }
  const rice = part(new THREE.CapsuleGeometry(0.062, 0.12, 4, 10), 'rice', { count: seats.length });
  const pose = new THREE.Object3D();
  seats.forEach(([x, y], i) => {
    pose.position.set(x, y, -0.05 + random() * 0.09);
    pose.rotation.z = random() * PI;
    pose.updateMatrix();
    rice.setMatrixAt(i, pose.matrix);
  });
  rice.receiveShadow = false;
  scene.add(rice);
  for (let i = 0; i < 17; i += 1) put(part(new THREE.SphereGeometry(0.045 + random() * 0.065, 12, 8), 'water', { step: random() < 0.4 ? 5 : 4 }), -1.55 + random() * 3.1, 3.85 + random() * 0.58, 0.02);

  // Heating plate with glowing coils, and the ferrite in its middle.
  for (const side of [-1, 1]) {
    put(part(box(1.16, 0.32, 0.34), 'copper', { shine: 0.6 }), side * 1.08, 2.49, 0);
    for (const x of [0.7, 0.96, 1.22, 1.48]) put(part(new THREE.SphereGeometry(0.085, 14, 10), 'glow', { step: 5 }), side * x, 2.49, 0.16);
  }
  put(part(box(0.86, 0.4, 0.4), 'ferrite', { grain: GRAIN.speckle, shine: 0.3 }), 0, 2.44, 0.05);
  put(part(box(0.43, 0.46, 0.42), 'red', { shine: 0.5 }), -0.215, 2.01, 0.05);
  put(part(box(0.43, 0.46, 0.42), 'blue', { shine: 0.5 }), 0.215, 2.01, 0.05);

  // Under the plate: back panel, spring, lever on its pivot, switch and wires.
  put(part(box(3.7, 1.66, 0.1), 'slate', { step: 3, grain: GRAIN.speckle }), 0, 1.36, -0.75);
  for (const [x, y] of [[-1.72, 2.02], [1.72, 2.02], [-1.72, 0.66], [1.72, 0.66]]) put(part(new THREE.SphereGeometry(0.09, 14, 10), 'steel', { shine: 0.6 }), x, y, -0.66);
  put(part(tube(Array.from({ length: 49 }, (_, i) => [Math.cos(i * PI / 6) * 0.29, 0.64 + i * 0.0232, Math.sin(i * PI / 6) * 0.22]), 0.05), 'steel', { shine: 0.8 }));
  put(part(new THREE.CylinderGeometry(0.07, 0.07, 1.2, 10), 'brass', { shine: 0.4 }), 0, 1.2, 0);
  put(part(box(0.7, 0.12, 0.4), 'steel', { shine: 0.4 }), 0, 0.56, 0);
  put(part(box(0.36, 0.86, 0.2), 'slate', { step: 1 }), 2.2, 1.05, 0.03);
  put(part(box(2.8, 0.17, 0.2), 'brass', { shine: 0.6 }), 1.25, 1.24, 0.32, -0.16);
  put(part(box(0.34, 0.8, 0.24), 'steel', { grain: GRAIN.streak }), 1.2, 0.86, 0.12);
  put(part(new THREE.CylinderGeometry(0.12, 0.12, 0.2, 16).rotateX(PI / 2), 'steel', { shine: 0.8 }), 1.2, 1.25, 0.44);
  put(part(box(0.62, 0.34, 0.6, 0.09), 'red', { shine: 0.8 }), 2.82, 0.99, 0.32, -0.16);
  put(part(box(0.6, 0.5, 0.34), 'violet', { shine: 0.5 }), -1.28, 0.8, 0);
  put(part(box(0.3, 0.1, 0.24), 'brass'), -0.66, 1.12, 0.05);
  put(part(new THREE.SphereGeometry(0.09, 14, 10), 'brass', { shine: 1 }), -0.58, 1.24, 0.1);
  put(part(tube([[-1.28, 1.05, 0.1], [-1.28, 1.6, 0.1], [-1.0, 1.7, 0.1], [-1.0, 2.34, 0.1]], 0.05), 'red'));
  put(part(tube([[-1.02, 0.78, 0.1], [-0.7, 0.78, 0.1], [-0.7, 1.08, 0.1]], 0.05), 'blue'));
  put(part(tube([[-1.55, 0.74, 0.1], [-2.0, 0.74, 0.15], [-2.3, 0.6, 0.3], [-2.6, 0.12, 0.5], [-3.4, 0.08, 0.9], [-5, 0.08, 1]], 0.09), 'slate', { shine: 0.5 }));
  for (const [x, y] of [[-1.28, 1.24], [-1.24, 1.56], [-1.0, 1.84], [-1.0, 2.1], [-0.84, 0.78]]) put(part(new THREE.SphereGeometry(0.05, 10, 8), 'glow', { step: 5 }), x, y, 0.2);

  scene.add(hand());

  // A bowl of rice waits on the counter.
  put(part(turned([[0.24, 0], [0.26, 0.12], [0.5, 0.25], [0.66, 0.5], [0.7, 0.66]]), 'cream', { shine: 0.4 }), 3.55, 0, 1.7);
  put(part(turned([[0.67, 0.6], [0.72, 0.62], [0.72, 0.7], [0.66, 0.7]]), 'blue', { shine: 0.4 }), 3.55, 0, 1.7);
  put(part(new THREE.SphereGeometry(0.62, 24, 14).scale(1, 0.5, 1), 'rice', { grain: GRAIN.speckle }), 3.55, 0.64, 1.7);

  // A pendant lamp over the counter.
  put(part(new THREE.CylinderGeometry(0.03, 0.03, 4, 6), 'slate', { step: 1 }), 3.75, 9.95, -1.4);
  put(part(turned([[0.1, 0.4], [0.72, -0.08], [0.78, -0.06], [0.62, 0.14], [0.2, 0.5], [0.12, 0.62]]), 'sleeve', { shine: 0.5 }), 3.75, 7.4, -1.4);
  put(part(new THREE.SphereGeometry(0.26, 20, 14), 'glow', { step: 5 }), 3.75, 7.28, -1.4);

  // Light: a warm lamp from the upper left, a purple night fill, and the coil.
  const key = new THREE.DirectionalLight(0xffffff, PI * 0.72);
  key.position.set(-8, 14, 10);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.normalBias = 0.1;
  Object.assign(key.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 50 });
  const heat = new THREE.PointLight(0xffffff, 0.8, 3);
  heat.position.set(0, 2.5, 1.1);
  const lamp = new THREE.PointLight(0xffffff, 9, 8);
  lamp.position.set(3.75, 7.0, -1.4);
  scene.add(key, heat, lamp, new THREE.HemisphereLight(0xffffff, 0x444444, 0.72));

  const camera = new THREE.PerspectiveCamera(24, 1, 1, 100);
  camera.position.set(0.98, 8.2, 30.6);
  camera.lookAt(0.98, 3.1, 0);
  return { scene, camera, backdrop, overlay, shoot: shootPixels };
}

/** A right hand seen from the thumb side: it points along -x, with the other fingers curled below. */
function hand() {
  const { hypot, max, min } = Math;
  const blend = (a, b, k) => { const h = max(k - Math.abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
  const cone = (p, a, b, ra, rb) => {
    const d = b.map((v, i) => v - a[i]);
    const q = p.map((v, i) => v - a[i]);
    const t = min(max((q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2), 0), 1);
    return hypot(q[0] - d[0] * t, q[1] - d[1] * t, q[2] - d[2] * t) - (ra + (rb - ra) * t);
  };
  const chain = (p, joints) => joints.slice(1).reduce((d, joint, i) => blend(d, cone(p, joints[i][0], joint[0], joints[i][1], joint[1]), 0.05), 9);
  const index = [[[0, 0, 0.18], 0.185], [[-0.56, 0.1, 0.18], 0.155], [[-0.92, 0.05, 0.18], 0.13], [[-1.2, -0.06, 0.18], 0.1]];
  const curled = [[0, 0.02, -0.06, 1], [0.05, -0.04, -0.29, 0.94], [0.14, -0.13, -0.49, 0.8]].map(([x, y, z, s]) => [
    [[x, y, z], 0.18 * s], [[x - 0.4 * s, y - 0.2 * s, z], 0.165 * s], [[x - 0.26 * s, y - 0.55 * s, z + 0.02], 0.14 * s], [[x + 0.04, y - 0.6 * s, z + 0.03], 0.125 * s]]);
  const thumb = [[[0.95, -0.32, 0.22], 0.24], [[0.48, -0.46, 0.36], 0.18], [[0.1, -0.47, 0.37], 0.15], [[-0.16, -0.38, 0.35], 0.115]];
  const wrist = [1.35, -0.3, -0.08];
  const shape = (...p) => {
    let palm = cone(p, wrist, [2.7, -0.62, -0.08], 0.31, 0.38);
    for (const [x, y, z, r] of [[0, 0, 0.18, 0.19], [0, 0.02, -0.06, 0.2], [0.05, -0.04, -0.29, 0.19], [0.14, -0.13, -0.49, 0.16]]) palm = blend(palm, cone(p, wrist, [x, y, z], 0.27, r), 0.14);
    let d = blend(palm, chain(p, index), 0.08);
    d = blend(d, chain(p, thumb), 0.12);
    for (const finger of curled) d = blend(d, chain(p, finger), 0.035);
    // Creases over the finger joints.
    for (const [x, y] of [[-0.55, 0.26], [-0.6, 0.25], [-0.92, 0.18]]) d = max(d, 0.02 - hypot(p[0] - x, p[1] - y));
    return d;
  };
  const group = new THREE.Group();
  group.add(part(sculpt(shape, [-1.45, -1, -0.85], [2.75, 0.5, 0.75], 0.035), 'skin', { shine: 0.12 }));
  const nail = (x, y, z, turn, tilt) => {
    const mesh = part(new THREE.SphereGeometry(1, 16, 10).scale(0.1, 0.075, 0.035), 'nail', { shine: 0.4 });
    mesh.position.set(x, y, z);
    mesh.rotation.set(tilt, 0, turn);
    group.add(mesh);
  };
  nail(-0.13, -0.37, 0.455, -0.35, 0);
  nail(-1.16, 0.045, 0.2, 0.38, -1.05);
  const sleeve = part(new THREE.CylinderGeometry(0.5, 0.62, 1.7, 28).rotateZ(PI / 2 - 0.23), 'sleeve');
  sleeve.position.set(2.75, -0.63, -0.08);
  const cuff = part(new THREE.TorusGeometry(0.47, 0.1, 10, 28).rotateY(PI / 2).rotateZ(-0.23), 'sleeve', { shine: 0.2 });
  cuff.position.set(1.95, -0.44, -0.08);
  group.add(sleeve, cuff);
  group.scale.setScalar(1.3);
  group.rotation.z = 1.16;
  group.position.set(3.4, 2.75, 0.2);
  return group;
}

/** The night outside the window, painted straight on the pixel grid. */
function backdrop(ink, w, h) {
  const bands = ['#120c33', '#1a1147', '#24175c', '#321e72', '#452786', '#5e3196', '#7c3da0'];
  bands.forEach((color, i) => { ink.fillStyle = color; ink.fillRect(0, i * 18, w, h); });
  for (let i = 0; i < 70; i += 1) { ink.fillStyle = random() < 0.25 ? '#ffffff' : '#9b8fd8'; ink.fillRect(Math.floor(random() * w), Math.floor(random() * 95), 1, 1); }
  const disc = (x, y, r, color) => { ink.fillStyle = color; for (let j = -r; j <= r; j += 1) { const half = Math.floor(Math.sqrt(r * r - j * j)); ink.fillRect(x - half, y + j, half * 2 + 1, 1); } };
  disc(116, 24, 27, '#2c1c66');
  disc(116, 24, 22, '#3a2678');
  disc(116, 24, 17, '#f4dfae');
  disc(113, 21, 13, '#fff3cf');
  for (const [x, y, r] of [[110, 18, 3], [121, 28, 4], [114, 31, 2], [124, 17, 2]]) disc(x, y, r, '#d9bf8b');
  for (let x = 0; x < w; x += 1) {
    ink.fillStyle = '#2a1658';
    ink.fillRect(x, Math.round(100 - 9 * Math.sin(x * 0.035 + 1) - 4 * Math.sin(x * 0.09)), 1, h);
    ink.fillStyle = '#16183f';
    ink.fillRect(x, Math.round(112 - 5 * Math.sin(x * 0.05 + 3)), 1, h);
  }
  ink.fillStyle = '#0f0b2a';
  ink.fillRect(114, 98, 24, 30);
  for (let i = 0; i < 9; i += 1) ink.fillRect(126 - i * 2, 89 + i, i * 4, 1);
  for (const [x, y] of [[118, 101], [128, 101]]) { ink.fillStyle = '#ffb648'; ink.fillRect(x, y, 5, 6); ink.fillStyle = '#ffe28a'; ink.fillRect(x + 1, y + 1, 3, 2); }
}

/** Labels and the ring around the magnet. */
function overlay(ink, spot) {
  const ring = canvas(ink.canvas.width, ink.canvas.height);
  const [cx, cy] = spot(0, 2.22, 0.3);
  for (let y = -28; y <= 28; y += 1) for (let x = -28; x <= 28; x += 1) {
    const r = Math.hypot(x, y);
    if (r > 22.5 && r < 27.5) { ring.fillStyle = r > 23.7 && r < 26.3 ? '#ffe14d' : '#2c1c08'; ring.fillRect(cx + x, cy + y, 1, 1); }
  }
  ink.drawImage(ring.canvas, 0, 0);
  const pin = ([x0, y0], [x1, y1]) => {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (const [grow, color] of [[1, '#07060f'], [0, '#ffffff']]) for (let i = 0; i <= steps; i += 1) {
      ink.fillStyle = color;
      ink.fillRect(Math.round(x0 + ((x1 - x0) * i) / steps) - grow, Math.round(y0 + ((y1 - y0) * i) / steps) - grow, 1 + grow * 2, 1 + grow * 2);
    }
    ink.fillRect(x0 - 1, y0 - 1, 3, 3);
  };
  const [bx, by] = spot(-1.2, 4.15, 0);
  pin([bx, by], [bx - 8, by - 96]);
  write(ink, 'AIR 100°C', 12, by - 106);
  pin([cx - 12, cy + 23], [cx - 30, cy + 102]);
  write(ink, 'MAGNET NEMPEL', cx - 62, cy + 105);
  write(ink, '> LAMBAT', 12, 12);
}
