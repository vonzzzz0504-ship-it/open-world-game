// MAGICOM: a rice cooker cut open at night. A finger on the lever lifts the magnet onto the ferrite, and the plate heats.
import * as THREE from '../game/vendor/three.module.min.js';
import { seededRandom } from '../game/src/core/noise.js';
import { GRAIN, part, sculpt, shootPixels, write } from './pixel.js';

const random = seededRandom(88);
const spread = (size) => (random() - 0.5) * size;
const { PI } = Math;
const vectors = (points) => points.map((p) => new THREE.Vector2(...p));
const ball = (r, detail = 18) => new THREE.SphereGeometry(r, detail, Math.ceil(detail * 0.7));
const rod = (r, length, sides = 16) => new THREE.CylinderGeometry(r, r, length, sides);
const turned = (profile, from = 0, sweep = PI * 2) => new THREE.LatheGeometry(vectors(profile), 72, from, sweep);
const tube = (points, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.12), points.length * 14, r, 8);
const box = (w, h, d, bevel = 0.04) => new THREE.ExtrudeGeometry(
  new THREE.Shape(vectors([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [x * (w / 2 - bevel), y * (h / 2 - bevel)]))),
  { depth: d - bevel * 2, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1 },
).translate(0, 0, bevel - d / 2);

/** Smooth union of two distances. */
const blend = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

/** Distance to a rod from a to b, each [x, y, z, radius]. */
function cone(x, y, z, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  const px = x - a[0];
  const py = y - a[1];
  const pz = z - a[2];
  const t = Math.min(Math.max((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz), 0), 1);
  return Math.sqrt((px - dx * t) ** 2 + (py - dy * t) ** 2 + (pz - dz * t) ** 2) - (a[3] + (b[3] - a[3]) * t);
}

export function build() {
  const scene = new THREE.Scene();
  const put = (mesh, x = 0, y = 0, z = 0, turn = 0) => { mesh.position.set(x, y, z); mesh.rotation.z = turn; scene.add(mesh); return mesh; };
  const many = (geometry, ramp, poses, options) => {
    const mesh = part(geometry, ramp, { ...options, count: poses.length });
    const pose = new THREE.Object3D();
    poses.forEach(([x, y, z, rx = 0, ry = 0, rz = 0], i) => {
      pose.position.set(x, y, z);
      pose.rotation.set(rx, ry, rz);
      pose.updateMatrix();
      mesh.setMatrixAt(i, pose.matrix);
    });
    scene.add(mesh);
    return mesh;
  };
  const screw = (x, y, z, r = 0.1) => {
    put(part(ball(r).scale(1, 1, 0.6), 'steel', { shine: 0.6 }), x, y, z);
    put(part(box(r * 1.3, 0.035, 0.03, 0.005), 'slate', { step: 1 }), x, y, z + r * 0.62, random() * PI);
  };

  kitchen({ put, many });
  cooker({ put, many });
  mechanism({ put, many, screw });
  scene.add(hand());

  // Light: a warm lamp from the upper left, a purple night fill, the pendant lamp and the coil.
  const key = new THREE.DirectionalLight(0xffffff, PI * 0.74);
  key.position.set(-8, 14, 10);
  key.castShadow = true;
  key.shadow.mapSize.set(4096, 4096);
  key.shadow.normalBias = 0.1;
  Object.assign(key.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 50 });
  const heat = new THREE.PointLight(0xffffff, 0.8, 3);
  heat.position.set(0, 2.5, 1.1);
  const lamp = new THREE.PointLight(0xffffff, 9, 8);
  lamp.position.set(3.75, 7.35, -1.4);
  scene.add(key, heat, lamp, new THREE.HemisphereLight(0xffffff, 0x444444, 0.72));

  const camera = new THREE.PerspectiveCamera(24, 1, 1, 100);
  camera.position.set(0.98, 8.2, 30.6);
  camera.lookAt(0.98, 3.1, 0);
  return { scene, camera, backdrop, overlay, labels, shoot: shootPixels };
}

function kitchen({ put, many }) {
  const wood = { grain: GRAIN.streak };
  const wall = new THREE.Shape(vectors([[-8, -1], [8, -1], [8, 12], [-8, 12]]));
  wall.holes.push(new THREE.Path(vectors([[-2.7, 6.3], [2.1, 6.3], [2.1, 11], [-2.7, 11]])));
  put(part(new THREE.ShapeGeometry(wall), 'wall', { grain: GRAIN.speckle }), 0, 0, -3.2);

  // Tiles hang a little crooked, so each one catches the light differently.
  const tiles = [];
  for (let row = 0; row < 8; row += 1) for (let x = -5 + (row % 2) * 0.52; x < 7; x += 1.04) tiles.push([x, 0.3 + row * 0.62, -3.12, spread(0.16), spread(0.16), 0]);
  many(box(0.98, 0.56, 0.12, 0.05), 'wall', tiles, { shine: 0.5, grain: GRAIN.mottle });
  put(part(box(16, 0.14, 0.3), 'wood', wood), 0, 5.06, -3.05);

  // Window frame, sill and a string of lights.
  put(part(box(5.7, 0.2, 0.9), 'wood', wood), -0.3, 6.32, -2.95);
  put(part(box(5.3, 0.24, 0.5), 'wood', wood), -0.3, 6.1, -3.05);
  for (const x of [-2.75, 2.15]) { put(part(box(0.26, 5, 0.3), 'wood', wood), x, 8.7, -3.05); put(part(box(0.1, 5, 0.3), 'wood', wood), x + (x < 0 ? 0.2 : -0.2), 8.7, -3.15); }
  put(part(box(0.18, 5, 0.25), 'wood', wood), -0.3, 8.7, -3.08);
  put(part(box(5, 0.14, 0.2), 'wood', wood), -0.3, 8.35, -3.05);
  put(part(tube(LIGHTS.map(([x, y]) => [x, y + 0.2, -2.8]), 0.025), 'slate', { step: 1 }));
  for (const [x, y, ramp] of LIGHTS) {
    put(part(rod(0.06, 0.12, 10), 'slate', { step: 2 }), x, y + 0.15, -2.75);
    put(part(ball(0.12).scale(1, 1.2, 1), ramp, { step: 4 }), x, y, -2.75);
    put(part(ball(0.04), 'steam', { step: 5 }), x - 0.04, y + 0.04, -2.6);
  }

  // A pendant lamp, and a shelf of spice jars.
  put(part(rod(0.03, 4, 6), 'slate', { step: 1 }), 3.75, 10.45, -1.4);
  put(part(rod(0.11, 0.24), 'brass', { shine: 0.8 }), 3.75, 8.5, -1.4);
  put(part(turned([[0.1, 0.4], [0.74, -0.06], [0.82, -0.08], [0.82, 0], [0.66, 0.14], [0.36, 0.34], [0.2, 0.52], [0.12, 0.62]]), 'sleeve', { shine: 0.7 }), 3.75, 7.85, -1.4);
  put(part(ball(0.27, 24), 'glow', { step: 5 }), 3.75, 7.72, -1.4);
  put(part(box(3, 0.16, 1, 0.03), 'wood', wood), 4.2, 5.78, -2.6);
  for (const x of [3.05, 4.55]) put(part(box(0.14, 0.42, 0.5), 'wood', wood), x, 5.5, -2.8);
  [[3.05, 'red', 'wood', 0.72], [3.66, 'brass', 'steel', 0.6], [4.24, 'leaf', 'wood', 0.8]].forEach(([x, spice, cap, tall]) => {
    put(part(turned([[0, 0], [0.22, 0], [0.25, 0.05], [0.25, tall - 0.12], [0.18, tall]]), 'steel', { shine: 1 }), x, 5.86, -2.5);
    put(part(turned([[0.255, 0.07], [0.26, 0.1], [0.26, tall * 0.62], [0.255, tall * 0.64]]), spice, { grain: GRAIN.speckle, shine: 0.6 }), x, 5.86, -2.5);
    put(part(turned([[0.2, 0], [0.22, 0.03], [0.22, 0.14], [0.17, 0.18], [0, 0.18]]), cap, { shine: 0.3 }), x, 5.84 + tall, -2.5);
    put(part(box(0.26, 0.17, 0.03, 0.01), 'cream', { step: 4 }), x, 6.1, -2.23);
    put(part(box(0.16, 0.025, 0.02, 0.005), 'slate', { step: 2 }), x, 6.11, -2.2);
  });

  // Counter: planks, a lip and panelled drawers.
  put(part(box(16, 0.42, 6.4, 0.08), 'wood', wood), 0, -0.21, 0);
  for (const z of [-1.6, 0.35, 1.9]) put(part(box(16, 0.012, 0.045, 0.005), 'wood', { step: 1 }), 0, 0.005, z);
  for (const [x, z] of [[-2.3, 1.1], [1.9, -0.6], [3.1, 2.6], [-0.4, 2.55]]) put(part(box(0.05, 0.012, 1.4, 0.005), 'wood', { step: 1 }), x, 0.005, z);
  put(part(box(16, 5, 0.2), 'wood', { step: 1, grain: GRAIN.streak }), 0, -2.9, 2.6);
  for (const x of [-3.1, 0.9, 4.9]) for (const [y, tall] of [[-1.55, 1.5], [-4, 3]]) {
    put(part(box(3.7, tall, 0.24, 0.05), 'wood', wood), x, y, 2.75);
    put(part(box(3.06, tall - 0.6, 0.12, 0.055), 'wood', { grain: GRAIN.streak, shine: 0.3 }), x, y, 2.92);
    for (const side of [-1.68, 1.68]) for (const end of [-1, 1]) put(part(ball(0.045, 10), 'brass', { shine: 0.8 }), x + side, y + end * (tall / 2 - 0.17), 2.88);
  }
  put(part(box(0.72, 0.3, 0.08), 'brass', { shine: 0.6 }), 0.9, -1.42, 3.0);
  for (const x of [0.65, 1.15]) put(part(ball(0.075), 'brass', { shine: 1 }), x, -1.42, 3.1);
  put(part(new THREE.TorusGeometry(0.25, 0.045, 10, 30, PI).rotateZ(PI), 'brass', { shine: 1 }), 0.9, -1.45, 3.14);

  // A rooster bowl of rice, a paddle, spilled grains and a chilli.
  put(part(turned([[0.32, 0], [0.36, 0.02], [0.36, 0.13], [0.6, 0.24], [0.77, 0.5], [0.83, 0.86]]), 'rice', { shine: 0.6 }), 3.6, 0, 1.7);
  put(part(turned([[0.78, 0.8], [0.84, 0.81], [0.86, 0.87], [0.82, 0.92], [0.76, 0.9]]), 'blue', { shine: 0.6 }), 3.6, 0, 1.7);
  put(part(turned([[0.37, 0.07], [0.38, 0.1], [0.37, 0.13]]), 'blue', { step: 3 }), 3.6, 0, 1.7);
  const heap = [];
  for (let i = 0; i < 320; i += 1) {
    const r = Math.sqrt(random()) * 0.74;
    const turn = random() * PI * 2;
    heap.push([3.6 + r * Math.cos(turn), 0.84 + Math.sqrt(0.58 - r * r) * 0.5 + random() * 0.03, 1.7 + r * Math.sin(turn), random() * 3, random() * 3, random() * 3]);
  }
  many(new THREE.CapsuleGeometry(0.04, 0.09, 4, 8), 'rice', heap);
  many(new THREE.CapsuleGeometry(0.035, 0.08, 4, 8), 'rice', Array.from({ length: 16 }, () => [2.55 + spread(1.1), 0.04, 2.1 + spread(0.9), PI / 2, 0, random() * PI]));
  const paddle = part(sculpt((x, y, z) => blend(cone(x, y * 1.6, z, [-0.75, 0, 0, 0.09], [0.35, 0, 0, 0.075]), Math.hypot((x - 0.72) / 0.42, y / 0.11, z / 0.3) * 0.11 - 0.11, 0.08), [-1, -0.25, -0.5], [1.3, 0.25, 0.5], 0.035), 'cream', { shine: 0.5 });
  put(paddle, 1.5, 0.12, 2.3).rotation.y = 0.2;
  const chilli = [[-0.55, 0.02, 0.1, 0.03], [-0.3, 0, 0, 0.08], [0.05, 0, -0.04, 0.115], [0.36, 0.02, 0.04, 0.1]];
  const pepper = (x, y, z) => chilli.slice(1).reduce((d, joint, i) => blend(d, cone(x, y, z, chilli[i], joint), 0.05), 9);
  put(part(sculpt(pepper, [-0.7, -0.2, -0.3], [0.6, 0.2, 0.3], 0.03), 'red', { shine: 1 }), -1.72, 0.12, 2.2);
  put(part(tube([[0.42, 0.02, 0.05], [0.56, 0.06, 0.08], [0.72, 0.16, 0.06]], 0.035), 'leaf'), -1.72, 0.12, 2.2);
}

function cooker({ put, many }) {
  /** The back half of a bowl with walls `t` thick, and the flat rim the cut leaves. */
  const cutBowl = (r, bottom, top, corner, t, ramp, inside, look) => {
    const arc = (rad, y0, c) => Array.from({ length: 9 }, (_, i) => [rad - c + c * Math.sin((i / 8) * PI / 2), y0 + c - c * Math.cos((i / 8) * PI / 2)]);
    const outer = [...arc(r, bottom, corner), [r, top]];
    const inner = [...arc(r - t, bottom + t, corner * 0.8), [r - t, top]];
    put(part(turned([[0, bottom + t], ...inner], PI / 2, PI), inside, { shine: look.shine }));
    const half = [[0, bottom], ...outer, ...inner.reverse(), [0, bottom + t]];
    const ring = [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])];
    put(part(new THREE.ExtrudeGeometry(new THREE.Shape(vectors(ring)), { depth: 0.1, bevelSize: 0.03, bevelThickness: 0.05, bevelSegments: 2 }), ramp, look), 0, 0, -0.05);
  };
  cutBowl(2.3, 0.22, 5, 0.35, 0.24, 'cream', 'slate', { shine: 0.2, grain: GRAIN.hatch });
  for (const x of [-1.6, 1.6]) { put(part(new THREE.CylinderGeometry(0.28, 0.22, 0.24, 20), 'slate'), x, 0.12, -0.2); put(part(rod(0.3, 0.07, 20), 'steel', { shine: 0.5 }), x, 0.22, -0.2); }
  // Clamps hold the pot away from the wall.
  for (const side of [-1, 1]) for (const y of [3.35, 4.3]) { put(part(box(0.2, 0.16, 0.2), 'brass', { shine: 0.6 }), side * 1.97, y, -0.05); put(part(ball(0.04, 10), 'steel', { step: 5 }), side * 1.97, y, 0.08); }

  // The lid throws no shadow: it would hide everything the cut shows.
  const lid = (profile, ramp, shine) => { put(part(turned(profile), ramp, { shine })).castShadow = false; };
  lid([[2.3, 5.05], [2.28, 5.24], [2.12, 5.52], [1.8, 5.8], [1.34, 6.02], [0.8, 6.16], [0, 6.22]], 'cream', 0.9);
  lid([[2.2, 4.93], [2.36, 4.93], [2.46, 5.01], [2.45, 5.17], [2.4, 5.2], [2.2, 5.08]], 'red', 0.8);
  lid([[0.62, 6.17], [0.62, 6.22], [0.5, 6.25], [0, 6.26]], 'steel', 0.8);
  lid([[0.22, 6.2], [0.26, 6.36], [0.44, 6.5], [0.46, 6.6], [0.36, 6.7], [0, 6.75]], 'red', 1);
  put(part(rod(0.2, 0.12), 'steel', { shine: 0.8 }), 1.3, 6.05, 0.55, -0.3);
  for (const x of [1.22, 1.32, 1.42]) put(part(box(0.045, 0.045, 0.05, 0.005), 'slate', { step: 1 }), x, 6.13 - (x - 1.22) * 0.3, 0.7);

  // Flowers printed on the lid, as on every rice cooker of the nineties.
  for (const [turn, size] of [[-0.86, 1], [-0.28, 1.25], [0.34, 1], [0.92, 1.2]]) {
    const print = new THREE.Group();
    const add = (geometry, ramp, x, y, z, roll = 0) => { const mesh = part(geometry, ramp); mesh.castShadow = false; mesh.position.set(x, y, z); mesh.rotation.z = roll; print.add(mesh); };
    for (const side of [-1, 1]) add(ball(1, 14).scale(0.2, 0.075, 0.03), 'leaf', side * 0.25, -0.07, 0, side * 0.5);
    for (let i = 0; i < 5; i += 1) add(ball(1, 14).scale(0.1, 0.085, 0.04), 'red', Math.sin(i * PI * 0.4) * 0.115, Math.cos(i * PI * 0.4) * 0.115, 0.03, -i * PI * 0.4);
    add(ball(1, 12).scale(0.06, 0.06, 0.05), 'brass', 0, 0, 0.06);
    print.position.set(Math.sin(turn) * 2.14, 5.52, Math.cos(turn) * 2.14);
    print.rotation.set(-0.62, turn, 0, 'YXZ');
    print.scale.setScalar(size);
    put(print, ...print.position).rotation.set(-0.62, turn, 0, 'YXZ');
  }

  // Steam: puffs that swell and drift, melted together.
  const puffs = [];
  for (let i = 0; i < 8; i += 1) {
    const rise = i / 7;
    const r = 0.13 + 0.25 * Math.sin(Math.min(rise * 1.25, 1) * PI * 0.62) - rise * 0.1;
    for (let k = 0; k < 5; k += 1) puffs.push([1.45 + Math.sin(rise * 6.2) * 0.26 + spread(r * 1.9), 6.35 + rise * 2.35 + spread(r * 1.5), 0.5 + spread(r), r * (0.5 + random() * 0.45)]);
  }
  put(part(sculpt((x, y, z) => puffs.reduce((d, [px, py, pz, r]) => blend(d, Math.hypot(x - px, y - py, z - pz) - r, 0.07), 9), [0.5, 6, -0.4], [2.5, 9.3, 1.4], 0.045), 'steam', { grain: GRAIN.mottle }));

  // Pot, rice under boiling water, foam, and level marks.
  cutBowl(1.86, 2.67, 4.91, 0.42, 0.11, 'steel', 'steel', { shine: 0.7, grain: GRAIN.streak });
  const basin = [[-1.74, 3.15], [-1.6, 2.9], [-1.3, 2.78], [1.3, 2.78], [1.6, 2.9], [1.74, 3.15]];
  put(part(new THREE.ShapeGeometry(new THREE.Shape(vectors([...basin, [1.74, 4.47], [-1.74, 4.47]]))), 'water', { step: 2 }), 0, 0, -0.14);
  put(part(box(3.48, 0.42, 0.02, 0.005), 'water', { step: 2.5 }), 0, 4.26, -0.13);
  put(part(box(3.48, 0.14, 0.02, 0.005), 'water', { step: 3.2 }), 0, 4.4, -0.12);
  put(part(turned([[0, 4.47], [1.74, 4.47]], PI / 2, PI), 'water', { step: 4 }), 0, 0, -0.1);
  many(ball(0.06, 12), 'steam', Array.from({ length: 34 }, () => [spread(3.36), 4.46 + spread(0.07), -0.05 - random() * 0.5]), { step: 5 });
  for (let i = 0; i < 6; i += 1) put(part(box(i % 2 ? 0.12 : 0.22, 0.03, 0.02, 0.005), 'steel', { step: 1 }), 1.68 - (i % 2 ? 0 : 0.05), 3.3 + i * 0.2, 0.06);
  const seats = [];
  for (let y = 2.86; y < 3.85; y += 0.098) for (let x = -1.68; x < 1.7; x += 0.165) {
    const edge = 1.69 - Math.max(0, 3.15 - y) * 1.1;
    const at = x + spread(0.09) + (Math.round(y * 10) % 2) * 0.08;
    if (Math.abs(at) < edge && y < 3.66 + 0.1 * Math.sin(x * 2.3) + spread(0.08)) seats.push([at, y + spread(0.05), -0.06 + random() * 0.12, 0, spread(0.8), random() * PI]);
  }
  many(new THREE.CapsuleGeometry(0.047, 0.105, 4, 10), 'rice', seats, { shine: 0.4 }).receiveShadow = false;
  // Bubbles rise in columns from the hot bottom.
  for (const column of [-1.35, -0.82, -0.2, 0.42, 0.95, 1.4]) for (let i = 0; i < 6; i += 1) {
    const r = 0.03 + (i / 6) * 0.05 + random() * 0.03;
    const [x, y] = [column + spread(0.22), 3.72 + i * 0.125 + spread(0.05)];
    put(part(ball(r, 12), 'water', { step: 4 }), x, y, 0.03);
    put(part(ball(r * 0.4, 8), 'water', { step: 5 }), x - r * 0.35, y + r * 0.35, 0.03 + r * 0.8);
  }
}

function mechanism({ put, many, screw }) {
  // Back panel with vents and screws.
  put(part(box(3.7, 1.66, 0.1), 'slate', { step: 3, grain: GRAIN.speckle }), 0, 1.36, -0.75);
  for (let i = 0; i < 5; i += 1) put(part(box(0.07, 0.34, 0.05, 0.02), 'slate', { step: 1 }), 0.5 + i * 0.15, 0.86, -0.68);
  for (const [x, y] of [[-1.72, 2.04], [1.76, 2.04], [-1.72, 0.66], [1.76, 0.66]]) screw(x, y, -0.62);

  // Heating plate: coil turns in cross-section, and the ferrite cup in the middle.
  for (const side of [-1, 1]) {
    put(part(box(1.16, 0.34, 0.34), 'copper', { shine: 0.6, grain: GRAIN.streak }), side * 1.08, 2.49, 0);
    put(part(box(1.2, 0.07, 0.4, 0.02), 'steel', { shine: 0.8 }), side * 1.08, 2.66, 0);
    for (const x of [0.7, 0.96, 1.22, 1.48]) {
      put(part(new THREE.TorusGeometry(0.095, 0.028, 8, 20), 'copper', { step: 1 }), side * x, 2.47, 0.17);
      put(part(ball(0.085), 'glow', { step: 4 }), side * x, 2.47, 0.13);
      put(part(ball(0.04), 'glow', { step: 5 }), side * x, 2.47, 0.21);
    }
  }
  put(part(box(0.84, 0.36, 0.4), 'ferrite', { grain: GRAIN.speckle, shine: 0.3 }), 0, 2.44, 0.05);
  for (const side of [-1, 1]) put(part(box(0.09, 0.44, 0.44, 0.02), 'steel', { shine: 0.8 }), side * 0.46, 2.47, 0.05);
  put(part(box(0.98, 0.08, 0.44, 0.02), 'steel', { shine: 0.8 }), 0, 2.66, 0.05);
  put(part(box(0.43, 0.46, 0.42, 0.05), 'red', { shine: 0.5 }), -0.215, 2.01, 0.05);
  put(part(box(0.43, 0.46, 0.42, 0.05), 'blue', { shine: 0.5 }), 0.215, 2.01, 0.05);
  put(part(box(0.7, 0.08, 0.44, 0.02), 'steel', { shine: 0.8 }), 0, 1.76, 0.05);

  // Spring, push rod, lever on its pivot, and the knob.
  put(part(tube(Array.from({ length: 73 }, (_, i) => [Math.cos(i * PI / 6) * 0.29, 0.66 + i * 0.0148, Math.sin(i * PI / 6) * 0.22]), 0.042), 'steel', { shine: 0.9 }));
  put(part(rod(0.08, 1.2), 'brass', { shine: 0.5 }), 0, 1.2, 0);
  put(part(box(0.8, 0.1, 0.44, 0.03), 'steel', { shine: 0.4 }), 0, 0.6, 0);
  put(part(box(0.6, 0.08, 0.4, 0.02), 'slate', { step: 4 }), 0, 0.51, 0);
  put(part(box(0.36, 0.86, 0.2), 'slate', { step: 1 }), 2.2, 1.05, 0.03);
  for (const y of [0.68, 1.42]) put(part(box(0.42, 0.06, 0.24, 0.02), 'steel', { shine: 0.6 }), 2.2, y, 0.05);
  put(part(box(2.8, 0.18, 0.2, 0.05), 'brass', { shine: 0.7 }), 1.25, 1.24, 0.32, -0.16);
  for (const x of [0.45, 0.75, 1.65]) put(part(ball(0.05, 12), 'brass', { step: 1 }), x, 1.24 - (x - 1.25) * 0.161, 0.4);
  put(part(box(0.36, 0.8, 0.24, 0.05), 'steel', { grain: GRAIN.streak, shine: 0.3 }), 1.2, 0.86, 0.12);
  put(part(box(0.62, 0.1, 0.4, 0.03), 'steel', { shine: 0.4 }), 1.2, 0.52, 0.12);
  put(part(rod(0.17, 0.12, 6).rotateX(PI / 2), 'steel', { shine: 0.8 }), 1.2, 1.25, 0.46);
  put(part(ball(0.07, 12), 'slate', { step: 2 }), 1.2, 1.25, 0.52);
  put(part(box(0.64, 0.36, 0.6, 0.09), 'red', { shine: 0.8 }), 2.82, 0.99, 0.32, -0.16);
  for (const x of [2.66, 2.8, 2.94]) put(part(box(0.045, 0.24, 0.05, 0.01), 'red', { step: 1 }), x, 1.0 - (x - 2.82) * 0.16, 0.62, -0.16);

  // Keep-warm coil: wire wound on a ceramic rod.
  put(part(rod(0.15, 0.98).rotateZ(PI / 2), 'rice', { shine: 0.4 }), 1.2, 1.9, -0.1);
  many(new THREE.TorusGeometry(0.17, 0.032, 8, 22).rotateY(PI / 2 - 0.16), 'copper', Array.from({ length: 10 }, (_, i) => [0.84 + i * 0.08, 1.9, -0.1]), { shine: 0.7 });
  for (const x of [0.74, 1.66]) put(part(rod(0.18, 0.08).rotateZ(PI / 2), 'steel', { shine: 0.8 }), x, 1.9, -0.1);

  // Terminal block, switch contacts with a spark, and wires with moving charge.
  put(part(box(0.66, 0.52, 0.34, 0.05), 'violet', { shine: 0.5 }), -1.3, 0.82, 0);
  for (const x of [-1.46, -1.16]) screw(x, 0.9, 0.17, 0.085);
  put(part(ball(0.045, 10), 'glow', { step: 5 }), -1.31, 0.68, 0.19);
  put(part(box(0.32, 0.09, 0.24, 0.02), 'brass', { shine: 0.6 }), -0.66, 1.12, 0.05);
  put(part(box(0.32, 0.09, 0.24, 0.02), 'brass', { shine: 0.6 }), -0.56, 1.36, 0.05);
  for (const turn of [0, PI / 4, PI / 2, PI * 0.75]) put(part(box(turn % (PI / 2) ? 0.2 : 0.32, 0.035, 0.03, 0.01), 'glow', { step: 5 }), -0.61, 1.24, 0.24, turn);
  const wire = (ramp, points, charges) => {
    put(part(tube(points, 0.055), ramp, { shine: 0.6 }));
    for (const [x, y] of charges) put(part(ball(0.05, 10), 'glow', { step: 5 }), x, y, points[0][2] + 0.09);
  };
  wire('red', [[-1.42, 1.05, 0.1], [-1.42, 1.44, 0.1], [-1.16, 1.52, 0.1], [-1.16, 2.34, 0.1]], [[-1.42, 1.22], [-1.36, 1.46], [-1.16, 1.74], [-1.16, 1.98], [-1.16, 2.2]]);
  wire('blue', [[-1.0, 0.72, 0.1], [-0.74, 0.72, 0.1], [-0.74, 1.08, 0.1]], [[-0.86, 0.72], [-0.74, 0.92]]);
  wire('brass', [[1.7, 1.9, -0.1], [1.92, 1.9, -0.1], [1.92, 2.36, -0.1]], []);
  wire('blue', [[0.7, 1.9, -0.3], [0.62, 1.9, -0.3], [0.58, 0.62, -0.4], [-0.9, 0.56, -0.4]], []);
  put(part(tube([[-1.55, 0.74, 0.1], [-2.0, 0.74, 0.15], [-2.3, 0.6, 0.3], [-2.6, 0.12, 0.5], [-3.4, 0.08, 0.9], [-5, 0.08, 1]], 0.09), 'slate', { shine: 0.6 }));
  for (let i = 0; i < 4; i += 1) put(part(rod(0.15 - i * 0.012, 0.05).rotateZ(PI / 2 + 0.45), 'slate', { step: 4 }), -2.16 - i * 0.075, 0.68 - i * 0.05, 0.22 + i * 0.03);
}

/** A right hand seen from the thumb side: it points along -x, with the other fingers curled below. */
function hand() {
  const chain = (x, y, z, joints) => { let d = 9; for (let i = 1; i < joints.length; i += 1) d = blend(d, cone(x, y, z, joints[i - 1], joints[i]), 0.05); return d; };
  const index = [[0, 0, 0.18, 0.185], [-0.3, 0.06, 0.18, 0.15], [-0.56, 0.1, 0.18, 0.158], [-0.75, 0.09, 0.18, 0.13], [-0.92, 0.05, 0.18, 0.133], [-1.2, -0.06, 0.18, 0.1]];
  const curled = [[0, 0.02, -0.06, 1], [0.05, -0.04, -0.29, 0.94], [0.14, -0.13, -0.49, 0.8]].map(([x, y, z, s]) => [
    [x, y, z, 0.18 * s], [x - 0.4 * s, y - 0.2 * s, z, 0.165 * s], [x - 0.26 * s, y - 0.55 * s, z + 0.02, 0.14 * s], [x + 0.04, y - 0.6 * s, z + 0.03, 0.125 * s]]);
  const thumb = [[0.95, -0.32, 0.22, 0.24], [0.48, -0.46, 0.36, 0.175], [0.28, -0.48, 0.37, 0.145], [0.1, -0.47, 0.37, 0.152], [-0.16, -0.38, 0.35, 0.115]];
  const wrist = [1.35, -0.3, -0.08, 0.29];
  const arm = [2.5, -0.98, -0.08, 0.4];
  const knuckles = [[0, 0, 0.18, 0.19], [0, 0.02, -0.06, 0.2], [0.05, -0.04, -0.29, 0.19], [0.14, -0.13, -0.49, 0.16]];
  // Skin relief as strokes on the side we see: [x1, y1, x2, y2, width, height]. Positive is a vein or tendon, negative a wrinkle.
  const strokes = [
    [1.35, -0.12, 0.7, -0.02, 0.045, 0.026], [0.7, -0.02, 0.15, 0.08, 0.04, 0.022], [0.85, -0.05, 0.55, -0.2, 0.035, 0.022], [0.55, -0.2, 0.25, -0.16, 0.03, 0.018],
    [1.95, -0.55, 1.35, -0.3, 0.045, 0.026], [1.35, -0.3, 1.0, -0.22, 0.04, 0.02], [1.7, -0.75, 1.4, -0.48, 0.035, 0.018],
    [-0.5, 0.12, -0.49, 0.27, 0.017, -0.022], [-0.56, 0.11, -0.56, 0.28, 0.017, -0.026], [-0.62, 0.12, -0.63, 0.26, 0.017, -0.022],
    [-0.89, 0.06, -0.88, 0.2, 0.015, -0.018], [-0.95, 0.05, -0.95, 0.18, 0.015, -0.018], [-0.54, -0.06, -0.57, 0.02, 0.015, -0.018], [-0.9, -0.08, -0.92, 0, 0.015, -0.016],
    [0.07, -0.56, 0.1, -0.38, 0.016, -0.022], [0.14, -0.57, 0.16, -0.38, 0.016, -0.02], [0.46, -0.34, 0.2, -0.27, 0.03, -0.03], [0.6, -0.3, 0.46, -0.34, 0.03, -0.024],
    [1.42, -0.55, 1.33, -0.12, 0.022, -0.02], [1.5, -0.58, 1.41, -0.16, 0.02, -0.016],
  ];
  const relief = (x, y) => strokes.reduce((sum, [ax, ay, bx, by, width, height]) => {
    const dx = bx - ax;
    const dy = by - ay;
    const t = Math.min(Math.max(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0), 1);
    const far = ((x - ax - dx * t) ** 2 + (y - ay - dy * t) ** 2) / (width * width);
    return far > 6 ? sum : sum + height * Math.exp(-far);
  }, 0);
  const shape = (x, y, z) => {
    let palm = cone(x, y, z, wrist, arm);
    for (const knuckle of knuckles) palm = blend(palm, cone(x, y, z, wrist, knuckle), 0.14);
    let d = blend(blend(palm, chain(x, y, z, index), 0.08), chain(x, y, z, thumb), 0.12);
    for (const finger of curled) d = blend(d, chain(x, y, z, finger), 0.035);
    return Math.abs(d) < 0.12 && z > 0 ? d - relief(x, y) : d;
  };
  const group = new THREE.Group();
  const add = (mesh, x, y, z, ...turn) => { mesh.position.set(x, y, z); mesh.rotation.set(...turn); group.add(mesh); };
  add(part(sculpt(shape, [-1.45, -1.45, -0.85], [2.6, 0.5, 0.75], 0.024), 'skin', { shine: 0.15, grain: GRAIN.mottle }), 0, 0, 0, 0, 0, 0);
  for (const [x, y, z, tilt, roll] of [[-0.13, -0.37, 0.45, 0, -0.35], [-1.14, 0.045, 0.22, -0.85, 0.38]]) {
    add(part(ball(1).scale(0.115, 0.085, 0.035), 'nail', { shine: 0.8 }), x, y, z, tilt, 0, roll);
  }
  // Sleeve with a stitched cuff, along the forearm.
  const lean = Math.atan2(arm[1] - wrist[1], arm[0] - wrist[0]);
  const along = (t) => [wrist[0] + (arm[0] - wrist[0]) * t, wrist[1] + (arm[1] - wrist[1]) * t, -0.08];
  const folds = (a, b, c, t) => a + (b - a) * t + 0.03 * Math.sin(t * 15) + 0.012 * Math.sin(t * 41 + c);
  add(part(turned(Array.from({ length: 40 }, (_, i) => [folds(0.47, 0.66, 1, i / 39), i / 39 * 2.2])), 'sleeve'), ...along(0.44), 0, 0, lean - PI / 2);
  add(part(turned([[0.42, 0], [0.52, 0], [0.56, 0.05], [0.56, 0.26], [0.52, 0.3], [0.44, 0.3]]), 'sleeve', { shine: 0.3 }), ...along(0.28), 0, 0, lean - PI / 2);
  for (let i = 0; i < 26; i += 1) {
    const turn = (i / 26) * PI * 2;
    const spot = new THREE.Vector3(0.57 * Math.cos(turn), 0.22, 0.57 * Math.sin(turn)).applyAxisAngle(new THREE.Vector3(0, 0, 1), lean - PI / 2).add(new THREE.Vector3(...along(0.28)));
    add(part(ball(0.022, 8), 'cream', { step: 4 }), ...spot, 0, 0, 0);
  }
  group.scale.setScalar(1.3);
  group.rotation.z = 1.26;
  group.position.set(3.24, 2.76, 0.2);
  return group;
}

const LIGHTS = [[-2.9, 9.75, 'brass'], [-2.1, 9.3, 'red'], [-1.2, 9.02, 'sleeve'], [-0.3, 8.92, 'brass'], [0.6, 9.02, 'blue'], [1.45, 9.28, 'red'], [2.3, 9.75, 'brass']];

/** The night outside the window, painted straight on the pixel grid. */
function backdrop(ink, spot) {
  const w = ink.canvas.width;
  const h = ink.canvas.height;
  const fill = (color, ...area) => { ink.fillStyle = color; ink.fillRect(...area); };
  const disc = (x, y, r, color) => { for (let j = -r; j <= r; j += 1) { const half = Math.floor(Math.sqrt(r * r - j * j)); fill(color, x - half, y + j, half * 2 + 1, 1); } };
  ['#0e0a2c', '#140e39', '#1b1249', '#24175c', '#2e1c6c', '#3a227a', '#482886', '#5a2f92', '#6f389c', '#8745a2'].forEach((color, i) => fill(color, 0, i * 16, w, h));
  for (let i = 0; i < 130; i += 1) fill(random() < 0.25 ? '#ffffff' : '#8f82d0', Math.floor(random() * w), Math.floor(random() * 120), 1, 1);
  for (const [x, y] of [[36, 78], [92, 92], [205, 74]]) { fill('#cfc6ff', x - 2, y, 5, 1); fill('#cfc6ff', x, y - 2, 1, 5); fill('#ffffff', x, y, 1, 1); }
  const [mx, my] = [158, 86];
  [[35, '#331f70'], [29, '#432a82'], [23, '#e3c48e'], [22, '#f4dfae']].forEach(([r, color]) => disc(mx, my, r, color));
  disc(mx - 4, my - 4, 17, '#fff3cf');
  for (const [x, y, r] of [[-8, -8, 4], [6, 4, 5], [-3, 9, 3], [10, -9, 3], [-14, 3, 2], [1, -15, 2], [14, 10, 2]]) { disc(mx + x, my + y, r, '#d3b67f'); disc(mx + x + 1, my + y + 1, Math.max(r - 1, 1), '#e6cd98'); }
  for (const [x, y, long] of [[20, 58, 52], [44, 63, 58], [128, 101, 46], [150, 106, 60], [70, 112, 40]]) { fill('#5b3a98', x, y, long, 2); fill('#7a50b0', x + 6, y - 2, long - 16, 2); fill('#9a6cc4', x + 12, y - 3, long - 34, 1); }
  const hills = (color, base, a, b, shift) => { for (let x = 0; x < w; x += 1) fill(color, x, Math.round(base - a * Math.sin(x * 0.026 + shift) - b * Math.sin(x * 0.09 + shift * 3)), 1, h); };
  hills('#3b1f6e', 132, 11, 3, 1);
  hills('#251651', 143, 7, 3, 3.2);
  // Neighbour's house, with an aerial, and two palms.
  const ink0 = '#0d0a26';
  fill(ink0, 134, 128, 44, 40);
  for (let i = 0; i < 14; i += 1) { fill(ink0, 155 - i * 2, 114 + i, i * 4 + 2, 1); if (i % 3 === 2) fill('#1d1642', 157 - i * 2, 114 + i, i * 4 - 2, 1); }
  fill(ink0, 145, 100, 1, 20);
  for (const [x, y, long] of [[141, 101, 9], [142, 104, 7], [143, 107, 5]]) fill(ink0, x, y, long, 1);
  for (const x of [140, 161]) { fill('#c2691c', x, 133, 10, 11); fill('#ffb648', x + 1, 134, 8, 9); fill('#ffe28a', x + 2, 135, 4, 4); fill(ink0, x + 5, 133, 1, 11); fill(ink0, x, 138, 10, 1); }
  for (const [x, top, lean] of [[40, 104, 0.16], [62, 114, -0.1]]) {
    for (let y = top; y < 170; y += 1) fill(ink0, Math.round(x + (y - top) * lean), y, 2, 1);
    for (const [dx, dy] of [[-1, 0.1], [-0.8, -0.5], [-0.2, -0.8], [0.4, -0.7], [0.95, -0.3], [1, 0.25]]) for (let t = 0; t < 15; t += 1) {
      const [fx, fy] = [Math.round(x + dx * t), Math.round(top + dy * t + t * t * 0.045)];
      fill(ink0, fx, fy, 1, t % 2 ? 4 : 2);
    }
  }
  for (const [x, y, ramp] of LIGHTS) {
    const [cx, cy] = spot(x, y, -2.75);
    const [wide, near] = { brass: ['#4a3560', '#7a5a58'], red: ['#4a1f58', '#7c2b56'], sleeve: ['#24406c', '#2a6478'], blue: ['#253a82', '#2c57a4'] }[ramp];
    disc(cx, cy, 13, wide);
    disc(cx, cy, 9, near);
  }
}

const ROOSTER = [
  '.....rr.r.......', '....rrrrr.......', '....rrrr........', '...rrkrr.....kk.', '..yyrrrr....kkgk',
  '...rrrrrr..kkgkk', '...rroooooykgkk.', '....oooooookkk..', '....ooyyyoookk..', '....oyyyyyookg..',
  '.....oyyyooo....', '......ooooo.....', '.......y.y......', '......yy.yy.....', '...gg.gg..gg.g..',
];

/** Marks on the pixel grid: the ring on the magnet, its poles, the pins and the rooster. */
function overlay(ink, spot) {
  const [cx, cy] = spot(0, 2.22, 0.3);
  for (let y = -37; y <= 37; y += 1) for (let x = -37; x <= 37; x += 1) {
    const r = Math.hypot(x, y);
    if (r > 31.5 && r < 37) { ink.fillStyle = r < 32.6 || r > 35.9 ? '#2c1c08' : x + y < -14 ? '#fff6b0' : '#ffd93b'; ink.fillRect(cx + x, cy + y, 1, 1); }
  }
  for (const [x, letter] of [[-0.215, 'N'], [0.215, 'S']]) { const [px, py] = spot(x, 2.01, 0.28); write(ink, letter, px - 2, py - 3); }
  const pin = ([x0, y0], [x1, y1]) => {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (const [grow, color] of [[1, '#07060f'], [0, '#ffffff']]) for (let i = 0; i <= steps; i += 1) {
      ink.fillStyle = color;
      ink.fillRect(Math.round(x0 + ((x1 - x0) * i) / steps) - grow, Math.round(y0 + ((y1 - y0) * i) / steps) - grow, 1 + grow * 2, 1 + grow * 2);
    }
    ink.fillRect(x0 - 1, y0 - 1, 3, 3);
  };
  const [bx, by] = spot(...WATER);
  pin([bx, by], [bx - 22, by - 128]);
  pin([cx - 14, cy + 32], [cx - 34, cy + 152]);
  const [rx, ry] = spot(3.6, 0.52, 2.45);
  const paint = { r: '#d13c46', k: '#1b1a24', y: '#f2b233', o: '#c9571f', g: '#2f8059' };
  ROOSTER.forEach((row, j) => [...row].forEach((c, i) => { if (paint[c]) { ink.fillStyle = paint[c]; ink.fillRect(rx - 8 + i, ry - 7 + j, 1, 1); } }));
}

const WATER = [-1.1, 4.15, 0.1];

function labels(ink, spot) {
  const [bx, by] = spot(...WATER);
  write(ink, 'AIR 100°C', bx - 42, by - 106);
  const [cx, cy] = spot(0, 2.22, 0.3);
  write(ink, 'MAGNET NEMPEL', cx - 64, cy + 116);
  write(ink, '> LAMBAT', 20, 35);
}
