// TAMAN RAKIT: floating islands of glossy toy pieces, where spinning-top players build and race the course they made.
import * as THREE from '../game/vendor/three.module.min.js';
import { seededRandom } from '../game/src/core/noise.js';
import { hazed } from './studio.js';

const random = seededRandom(2121);
const pick = (list) => list[Math.floor(random() * list.length)];
const CORAL = 0xff6b5e;
const SUN = 0xffc42e;
const SKY = 0x2fa8f5;
const GRAPE = 0x8a63f0;
const MINT = 0x35cfa0;
const CREAM = 0xfff3df;
const INK = 0x2a2140;
const BRIGHT = [CORAL, SUN, SKY, GRAPE, MINT];
const v = (x, y, z) => new THREE.Vector3(x, y, z);

const paints = new Map();
function paint(color, options = {}) {
  const key = `${color} ${JSON.stringify(options)}`;
  if (!paints.has(key)) paints.set(key, hazed(new THREE.MeshPhysicalMaterial({ color, roughness: 0.42, clearcoat: 0.45, clearcoatRoughness: 0.2, envMapIntensity: 0.45, ...options })));
  return paints.get(key);
}

/** Adds one shape to a parent and returns it, for further turning and scaling. */
function put(parent, geometry, color, x = 0, y = 0, z = 0, options) {
  const mesh = new THREE.Mesh(geometry, paint(color, options));
  mesh.position.set(x, y, z);
  mesh.castShadow = !options?.transparent;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function group(parent, x, y, z, turn = 0, size = 1) {
  const it = new THREE.Group();
  it.position.set(x, y, z);
  it.rotation.y = turn;
  it.scale.setScalar(size);
  parent.add(it);
  return it;
}

const ball = (r) => new THREE.SphereGeometry(r, 32, 24);
const rod = (r, tall) => new THREE.CylinderGeometry(r, r, tall, 24);
const loop = (r, thick, arc = Math.PI * 2) => new THREE.TorusGeometry(r, thick, 16, 64, arc);

/** A box with round edges: every vertex gathers at a corner, and the middle strips span the flat sides. */
function brick(w, h, d, r = 0.16) {
  const geometry = new THREE.BoxGeometry(1, 1, 1, 9, 9, 9);
  const { position, normal } = geometry.attributes;
  const n = new THREE.Vector3();
  const half = v(w / 2 - r, h / 2 - r, d / 2 - r);
  for (let i = 0; i < position.count; i += 1) {
    n.fromBufferAttribute(position, i);
    const at = v(Math.sign(n.x), Math.sign(n.y), Math.sign(n.z)).multiply(half);
    n.normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
    position.setXYZ(i, at.x + n.x * r, at.y + n.y * r, at.z + n.z * r);
  }
  return geometry;
}

/** A round slab with soft rims, its top at y = 0. */
function puck(r, tall, soft = Math.min(0.3, tall / 2)) {
  const points = [new THREE.Vector2(0, -tall)];
  for (let i = 0; i <= 8; i += 1) { const a = (i / 16) * Math.PI; points.push(new THREE.Vector2(r - soft + Math.sin(a) * soft, -tall + soft - Math.cos(a) * soft)); }
  for (let i = 0; i <= 8; i += 1) { const a = (i / 16) * Math.PI; points.push(new THREE.Vector2(r - soft + Math.cos(a) * soft, -soft + Math.sin(a) * soft)); }
  points.push(new THREE.Vector2(0, 0));
  return new THREE.LatheGeometry(points, 72);
}

/** A building piece: a soft cube with this world's mark, a ring, on its sides. */
function piece(parent, x, y, z, color, size = 1.3, mark = CREAM) {
  const it = group(parent, x, y, z);
  put(it, brick(size, size, size), color);
  for (let i = 0; i < 4; i += 1) {
    const side = group(it, 0, 0, 0, (i * Math.PI) / 2);
    put(side, loop(size * 0.24, size * 0.055), mark, 0, 0, size / 2);
  }
  put(it, loop(size * 0.24, size * 0.055), mark, 0, size / 2, 0).rotation.x = Math.PI / 2;
  return it;
}

/** A player: a spinning top with a round head, floating mitts and a hat. */
function player(parent, x, y, z, { color, trim = CREAM, hat, turn = 0, size = 1, tip = 0, hands = [[-0.95, 0.8, 0.2], [0.95, 0.8, 0.2]], glad = false }) {
  const it = group(parent, x, y, z, turn, size);
  it.rotation.z = tip;
  const body = [[0, 0], [0.07, 0.03], [0.13, 0.14], [0.3, 0.3], [0.62, 0.48], [0.76, 0.62], [0.76, 0.76], [0.64, 0.9], [0.42, 1.0], [0.3, 1.08], [0, 1.1]];
  put(it, new THREE.LatheGeometry(new THREE.SplineCurve(body.map((p) => new THREE.Vector2(...p))).getPoints(48), 48), color);
  put(it, loop(0.765, 0.075), trim, 0, 0.69, 0).rotation.x = Math.PI / 2;
  put(it, loop(0.46, 0.06), SUN, 0, 0.36, 0).rotation.x = Math.PI / 2;
  const head = group(it, 0, 1.58, 0);
  put(head, ball(0.64), 0xffcf9f).scale.y = 0.92;
  for (const s of [-1, 1]) {
    put(head, ball(0.1), INK, s * 0.22, 0.05, 0.585).scale.set(0.85, glad ? 0.45 : 1.35, 0.5);
    if (!glad) put(head, ball(0.034), 0xffffff, s * 0.22 + 0.03, 0.11, 0.635);
    put(head, ball(0.095), 0xff9c94, s * 0.4, -0.12, 0.49).scale.z = 0.35;
    put(head, ball(0.12), color, s * 0.64, 0, 0);
  }
  put(head, loop(0.11, 0.026, Math.PI), INK, 0, -0.1, 0.62).rotation.z = Math.PI;
  for (const [hx, hy, hz] of hands) put(it, ball(0.2), trim, hx, hy, hz);
  if (hat === 'caping') {
    const brim = group(head, 0, 0.2, -0.12);
    brim.rotation.x = -0.3;
    put(brim, new THREE.LatheGeometry([[1.02, 0.2], [1.05, 0.24], [0.6, 0.55], [0.12, 0.86], [0, 0.88]].map((p) => new THREE.Vector2(...p)), 48), 0xf0bd62, 0, 0.02, 0, { side: THREE.DoubleSide, roughness: 0.6, clearcoat: 0 });
    for (const [r, h] of [[0.84, 0.4], [0.5, 0.63]]) put(brim, loop(r, 0.022), 0xc98a35, 0, h, 0).rotation.x = Math.PI / 2;
  } else if (hat === 'propeller') {
    put(head, new THREE.SphereGeometry(0.67, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.42), color, 0, 0.04, 0, { side: THREE.DoubleSide });
    put(head, rod(0.04, 0.3), INK, 0, 0.8, 0);
    for (const s of [-1, 1]) { const wing = put(head, ball(0.34), s < 0 ? SUN : SKY, s * 0.32, 0.94, 0); wing.scale.set(1, 0.12, 0.36); wing.rotation.x = s * 0.4; }
  } else if (hat === 'leaf') {
    put(head, rod(0.035, 0.34), 0x2f9e58, 0, 0.72, 0);
    for (const s of [-1, 1]) { const leaf = put(head, ball(0.28), 0x5fd45a, s * 0.24, 0.94, 0); leaf.scale.set(1, 0.3, 0.55); leaf.rotation.z = s * 0.45; }
  } else if (hat === 'crown') {
    put(head, new THREE.CylinderGeometry(0.42, 0.38, 0.22, 32, 1, true), SUN, 0, 0.62, 0, { side: THREE.DoubleSide, metalness: 0.5 });
    for (let i = 0; i < 6; i += 1) { const a = (i / 6) * Math.PI * 2 + 0.52; put(head, new THREE.ConeGeometry(0.13, 0.26, 16), SUN, Math.cos(a) * 0.4, 0.84, Math.sin(a) * 0.4, { metalness: 0.5 }); put(head, ball(0.06), CORAL, Math.cos(a) * 0.4, 0.98, Math.sin(a) * 0.4); }
  }
  // The blur of a top that is still turning.
  for (const [r, h] of [[0.62, 0.1], [0.92, 0.22]]) put(it, loop(r, 0.03, 4.4), 0xffffff, 0, h, 0, { transparent: true, opacity: 0.55 }).rotation.set(Math.PI / 2, 0, random() * 6);
  return it;
}

function tree(parent, x, z, size = 1, color = MINT) {
  const it = group(parent, x, 0, z, random() * 6, size);
  put(it, new THREE.CylinderGeometry(0.16, 0.26, 1.5, 24), 0xc9824d, 0, 0.7, 0);
  for (const [bx, by, bz, r] of [[0, 2.1, 0, 0.95], [0.7, 1.7, 0.2, 0.62], [-0.65, 1.75, 0.25, 0.66], [0.1, 1.7, -0.6, 0.6], [0.15, 2.85, 0, 0.6]]) put(it, ball(r), color, bx, by, bz);
  for (let i = 0; i < 6; i += 1) { const a = i * 1.05; put(it, loop(0.13, 0.055), pick([CREAM, SUN]), Math.cos(a) * 0.9, 1.95 + Math.sin(i * 2.4) * 0.45, Math.sin(a) * 0.9).lookAt(it.localToWorld(v(Math.cos(a) * 9, 2, Math.sin(a) * 9))); }
}

function flower(parent, x, z) {
  const it = group(parent, x, 0, z, random() * 6, 0.7 + random() * 0.5);
  put(it, rod(0.035, 0.4), 0x2f9e58, 0, 0.2, 0);
  const color = pick([0xffffff, CORAL, GRAPE, 0xff9ccf]);
  for (let i = 0; i < 5; i += 1) put(it, ball(0.11), color, Math.cos(i * 1.257) * 0.13, 0.43, Math.sin(i * 1.257) * 0.13).scale.y = 0.6;
  put(it, ball(0.08), SUN, 0, 0.48, 0);
}

/** An island like a layer cake, its scalloped turf at y = 0 of the returned group. */
function island(scene, x, y, z, r, layers) {
  const it = group(scene, x, y, z);
  put(it, puck(r, 0.9, 0.4), 0x8fdc58);
  const lobes = Math.round(r * 5.2);
  for (let i = 0; i < lobes; i += 1) { const a = (i / lobes) * Math.PI * 2; const drip = put(it, ball(0.62), 0x7fd04c, Math.cos(a) * (r - 0.42), -0.72, Math.sin(a) * (r - 0.42)); drip.scale.y = 0.85 + (i % 3) * 0.28; }
  let down = -0.8;
  layers.forEach((color, i) => {
    const wide = r * (0.95 - i * i * 0.07 - i * 0.08);
    put(it, puck(wide, 1.25, 0.5), color, 0, down, 0);
    down -= 1.12;
  });
  put(it, ball(r * 0.22), SUN, 0, down - 0.2, 0);
  put(it, loop(r * 0.3, 0.12), CREAM, 0, down + 0.05, 0).rotation.x = Math.PI / 2;
  return it;
}

function pad(scene, x, y, z, r, color) {
  const it = group(scene, x, y, z);
  put(it, puck(r, 0.5, 0.24), color);
  put(it, loop(r * 0.55, 0.075), CREAM, 0, 0.01, 0).rotation.x = Math.PI / 2;
  put(it, puck(r * 0.5, 0.4, 0.2), CREAM, 0, -0.45, 0);
  return it;
}

function hoop(scene, at, facing, r) {
  const it = group(scene, ...at);
  for (let i = 0; i < 8; i += 1) put(it, loop(r, 0.2, Math.PI / 4), i % 2 ? CREAM : CORAL).rotation.z = (i * Math.PI) / 4;
  it.lookAt(v(...facing));
}

/** Drags a flat outline along a curve, keeping it upright. */
function sweep(curve, outline, steps) {
  const position = [];
  const index = [];
  const n = outline.length;
  for (let i = 0; i <= steps; i += 1) {
    const at = curve.getPointAt(i / steps);
    const side = curve.getTangentAt(i / steps).cross(v(0, 1, 0)).normalize();
    for (const [s, u] of outline) position.push(at.x + side.x * s, at.y + u, at.z + side.z * s);
    if (i < steps) for (let j = 0; j < n; j += 1) { const [a, b] = [i * n + j, i * n + ((j + 1) % n)]; index.push(a, a + n, b, b, a + n, b + n); }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

function slide(scene, x, z, high, low, r, turns, start) {
  const points = [];
  for (let i = 0; i <= 60; i += 1) { const a = start + (i / 60) * turns * Math.PI * 2; points.push(v(x + Math.cos(a) * r, high + ((low - high) * i) / 60, z + Math.sin(a) * r)); }
  const curve = new THREE.CatmullRomCurve3(points);
  const outline = [];
  for (let i = 0; i <= 16; i += 1) { const a = Math.PI + (i / 16) * Math.PI; outline.push([Math.cos(a) * 1.02, Math.sin(a) * 0.8 + 0.5]); }
  for (let i = 16; i >= 0; i -= 1) { const a = Math.PI + (i / 16) * Math.PI; outline.push([Math.cos(a) * 0.86, Math.sin(a) * 0.64 + 0.5]); }
  put(scene, sweep(curve, outline, 260), SKY);
  for (const s of [-0.94, 0.94]) {
    const rim = curve.getSpacedPoints(160).map((p, i) => p.clone().addScaledVector(curve.getTangentAt(i / 160).cross(v(0, 1, 0)).normalize(), s).setY(p.y + 0.52));
    put(scene, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rim), 260, 0.13, 12), CREAM);
  }
  for (let y = low; y < high + 1; y += 1.5) put(scene, rod(0.45, 1.5), Math.round((y - low) / 1.5) % 2 ? CREAM : CORAL, x, y, z);
  put(scene, ball(0.8), SUN, x, high + 1.2, z);
  return curve;
}

function house(parent, x, z, turn, wall, roof, floors = 1) {
  const it = group(parent, x, 0, z, turn);
  for (let f = 0; f < floors; f += 1) {
    const y = f * 1.7;
    put(it, brick(2.3 - f * 0.4, 1.7, 2.1 - f * 0.4, 0.28), f % 2 ? CREAM : wall, 0, y + 0.85, 0);
    if (f) { put(it, loop(0.3, 0.09), roof, 0, y + 0.9, 1.05 - f * 0.2); put(it, puck(0.3, 0.1, 0.05), 0x9fe4ff, 0, y + 0.9, 1.06 - f * 0.2).rotation.x = Math.PI / 2; }
  }
  put(it, brick(0.7, 1.1, 0.2, 0.09), roof, 0, 0.55, 1.05);
  put(it, ball(0.07), SUN, 0.2, 0.55, 1.18);
  const top = floors * 1.7;
  put(it, new THREE.LatheGeometry([[0, -0.08], [1.5, -0.08], [1.66, 0], [1.62, 0.12], [1.15, 0.36], [0.5, 0.95], [0.14, 1.6], [0, 1.7]].map((p) => new THREE.Vector2(...p)), 48), roof, 0, top, 0).scale.setScalar(1.08 - floors * 0.1);
  put(it, ball(0.2), SUN, 0, top + 1.6 * (1.08 - floors * 0.1), 0);
}

function wheel(parent, x, z, turn) {
  const it = group(parent, x, 0, z, turn);
  for (const s of [-1, 1]) for (const lean of [-1, 1]) { const leg = put(it, rod(0.16, 4.7), CREAM, lean * 0.85, 2.15, s * 0.75); leg.rotation.z = lean * 0.38; }
  const hub = group(it, 0, 4.3, 0);
  for (const s of [-0.5, 0.5]) put(hub, loop(3, 0.13), CORAL, 0, 0, s);
  const axle = put(hub, rod(0.36, 1.9), SUN);
  axle.rotation.x = Math.PI / 2;
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    for (const s of [-0.5, 0.5]) put(hub, rod(0.07, 3), CREAM, Math.cos(a) * 1.5, Math.sin(a) * 1.5, s).rotation.z = a - Math.PI / 2;
    const car = group(hub, Math.cos(a) * 3, Math.sin(a) * 3 - 0.5, 0);
    put(car, puck(0.6, 0.62, 0.28), BRIGHT[i % 5], 0, 0.1, 0);
    put(car, puck(0.66, 0.2, 0.1), CREAM, 0, 0.98, 0);
    put(car, rod(0.05, 0.9), CREAM, 0, 0.45, -0.4);
    if (i % 2) put(car, ball(0.32), 0xffcf9f, 0, 0.36, 0.1);
  }
}

function star(r) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i += 1) { const a = Math.PI / 2 + (i / 10) * Math.PI * 2; const q = i % 2 ? r * 0.52 : r; shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); }
  return new THREE.ExtrudeGeometry(shape, { depth: r * 0.3, bevelSize: r * 0.12, bevelThickness: r * 0.14, bevelSegments: 6 }).center();
}

function tower(parent) {
  const it = group(parent, 0, 0, 0);
  let y = 0;
  [[2.3, GRAPE], [1.95, CREAM], [1.7, CORAL], [1.4, CREAM], [1.15, SKY]].forEach(([r, color], i) => {
    put(it, puck(r, 1.55, 0.3), color, 0, y + 1.5, 0);
    if (color !== CREAM) for (let k = 0; k < 9; k += 1) { const a = (k / 9) * Math.PI * 2 + i; const ring = put(it, loop(0.26, 0.08), CREAM, Math.cos(a) * r, y + 0.75, Math.sin(a) * r); ring.rotation.y = Math.PI / 2 - a; }
    y += 1.5;
  });
  put(it, puck(1.7, 0.4, 0.2), SUN, 0, y + 0.3, 0);
  put(it, rod(0.12, 1.4), CREAM, 0, y + 0.9, 0);
  put(it, star(1.25), 0xffcf3a, 0, y + 2.5, 0, { emissive: 0xff9a00, emissiveIntensity: 0.35 }).rotation.y = 0.25;
  for (let i = 0; i < 9; i += 1) { const a = 2.6 - i * 0.55; put(it, puck(0.62, 0.3, 0.14), BRIGHT[i % 5], Math.cos(a) * 2.75, 0.7 + i * 0.72, Math.sin(a) * 2.75); }
}

function flag(parent, x, z, color) {
  const it = group(parent, x, 0, z);
  put(it, puck(0.35, 0.22, 0.1), CREAM, 0, 0.2, 0);
  put(it, rod(0.07, 2.4), CREAM, 0, 1.2, 0);
  put(it, ball(0.15), SUN, 0, 2.45, 0);
  const cloth = new THREE.PlaneGeometry(1.3, 0.8, 16, 1).translate(0.68, 0, 0);
  const p = cloth.attributes.position;
  for (let i = 0; i < p.count; i += 1) { p.setZ(i, Math.sin(p.getX(i) * 4.5) * 0.12); p.setY(i, p.getY(i) * (1 - p.getX(i) * 0.35)); }
  cloth.computeVertexNormals();
  put(it, cloth, color, 0, 1.95, 0, { side: THREE.DoubleSide });
}

function cloud(scene, x, y, z, size) {
  const it = group(scene, x, y, z, 0, size);
  for (let i = 0; i < 11; i += 1) { const a = i / 10 - 0.5; const r = 1.5 - Math.abs(a) * 1.5 + random() * 0.5; put(it, ball(r), 0xffffff, a * 7.5, r * 0.55 + random() * 0.4, (random() - 0.5) * 2, { roughness: 1, clearcoat: 0, envMapIntensity: 0 }); }
}

function balloon(scene, x, y, z, size, colors) {
  const it = group(scene, x, y, z, random() * 3, size);
  for (let i = 0; i < 12; i += 1) put(it, new THREE.SphereGeometry(2, 8, 32, (i / 12) * Math.PI * 2, Math.PI / 6), colors[i % colors.length]).scale.y = 1.12;
  put(it, new THREE.CylinderGeometry(0.95, 0.5, 0.7, 32, 1, true), colors[0], 0, -2.15, 0, { side: THREE.DoubleSide });
  for (let i = 0; i < 4; i += 1) put(it, rod(0.03, 1), CREAM, Math.cos(i * 1.57) * 0.45, -2.9, Math.sin(i * 1.57) * 0.45);
  put(it, puck(0.62, 0.8, 0.25), 0xc9824d, 0, -3.2, 0);
}

/** The piece being placed: see-through, with a bright frame and a dotted path to its socket. */
function ghost(scene, x, y, z, size) {
  const it = group(scene, x, y, z, 0.35);
  put(it, brick(size, size, size), 0x9af4ff, 0, 0, 0, { transparent: true, opacity: 0.45, emissive: 0x35d6ff, emissiveIntensity: 0.7, depthWrite: false });
  const light = { emissive: 0x8ff2ff, emissiveIntensity: 1.6 };
  for (let axis = 0; axis < 3; axis += 1) for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const edge = put(it, rod(0.04, size), 0xffffff, 0, 0, 0, light);
    edge.position.setComponent(axis, 0).setComponent((axis + 1) % 3, (a * size) / 2).setComponent((axis + 2) % 3, (b * size) / 2);
    if (axis === 0) edge.rotation.z = Math.PI / 2;
    if (axis === 2) edge.rotation.x = Math.PI / 2;
  }
}

export function build() {
  const scene = new THREE.Scene();
  const start = island(scene, -0.5, 1.2, 9, 6.6, [0xffb067, CORAL, GRAPE]);
  const town = island(scene, 6.2, 8.6, -5, 4.9, [0xffb067, 0xff8fb1, SKY]);
  const fair = island(scene, -6.6, 15.4, -12, 4.8, [CREAM, SUN, CORAL]);
  const goal = island(scene, 3.6, 21.6, -20, 5, [0xffb067, MINT, GRAPE]);

  // The start: players, the bridge under construction and spare pieces.
  player(start, -2.5, 0, 3.6, { color: SKY, hat: 'caping', turn: 0.35, size: 1.55, tip: 0.07, hands: [[-1.05, 1.35, 0.35], [0.95, 0.7, 0.35]] });
  player(start, 0.55, 0.75, 2.6, { color: CORAL, hat: 'propeller', turn: 0.15, size: 1.3, tip: -0.2, glad: true, hands: [[-1, 1.5, 0.2], [1, 1.5, 0.2]] });
  player(start, 3.3, 0, 3.7, { color: GRAPE, hat: 'crown', turn: -0.35, size: 1.3, tip: -0.06, hands: [[-0.95, 0.7, 0.3], [1, 1.45, 0.3]] });
  for (const [x, y, z, color, size] of [[-4.6, 0.65, 1.2, SUN, 1.3], [-4.7, 1.95, 1.1, CORAL, 1.3], [-3.3, 0.6, 0.4, MINT, 1.2], [4.9, 0.55, 1.2, SUN, 1.1], [1.7, 0.4, 5, MINT, 0.8]]) piece(start, x, y, z, color, size).rotation.y = random() - 0.5;
  ghost(start, -4.6, 4.15, 1.2, 1.35);
  for (let i = 0; i < 4; i += 1) put(start, ball(0.08), 0xffffff, -4.55, 2.8 + i * 0.22, 1.2, { emissive: 0x8ff2ff, emissiveIntensity: 1.6 });
  const arch = group(start, 2.7, 0, -1.2, -0.25);
  for (const s of [-1.6, 1.6]) for (let i = 0; i < 3; i += 1) piece(arch, s, 0.5 + i, 0, [GRAPE, SUN][i % 2], 1);
  for (let i = 0; i < 6; i += 1) put(arch, loop(1.6, 0.42, Math.PI / 6), i % 2 ? CREAM : CORAL, 0, 3, 0).rotation.z = (i * Math.PI) / 6;
  tree(start, -2.2, -3.6, 1.15);
  tree(start, 0.2, -4.4, 0.95, 0x5fd45a);
  flag(start, 5.1, -0.8, MINT);

  // The course: pads, hoops and the slide home.
  [[5.3, 2.9, 4.6], [7.3, 4.3, 3.2], [5, 5.5, 1.8], [6.9, 7, 0.8]].forEach(([x, y, z], i) => pad(scene, x, y, z, 1.05, BRIGHT[(i + 1) % 5]));
  player(scene, 5.1, 6.2, 1.8, { color: MINT, hat: 'leaf', size: 0.95, turn: -0.2, tip: 0.18, glad: true, hands: [[-1, 1.5, 0.2], [1, 1.5, 0.2]] });
  [[1.2, 10.2, -6.6], [-0.9, 12.1, -8]].forEach(([x, y, z], i) => pad(scene, x, y, z, 1.05, [SUN, GRAPE][i]));
  hoop(scene, [0.1, 14, -8], [-4, 13, 6], 1.75);
  player(scene, 0.2, 12.9, -7.6, { color: SUN, trim: CORAL, hat: 'propeller', size: 0.95, turn: -0.35, tip: 0.35, glad: true, hands: [[-1.1, 1.2, 0.2], [1.1, 1.3, 0.2]] });
  [[-2.2, 17.3, -14], [-0.6, 19, -16], [0.4, 20.6, -17]].forEach(([x, y, z], i) => pad(scene, x, y, z, 1.05, [SKY, CORAL, SUN][i]));
  const run = slide(scene, -6.4, -1.2, 14.6, 1.9, 2.5, 2.6, -1.7);
  for (const [t, color] of [[0.35, CORAL], [0.79, GRAPE]]) { const at = run.getPointAt(t); player(scene, at.x, at.y - 0.05, at.z, { color, hat: 'leaf', size: 0.85, turn: 0.2, tip: 0.2, glad: true, hands: [[-0.9, 1.7, 0.2], [0.9, 1.7, 0.2]] }); }

  // The town, the fair and the finish.
  house(town, -1.9, -0.4, 0.15, CORAL, SKY, 2);
  house(town, 1.1, -1.7, -0.25, SUN, CORAL, 3);
  house(town, 2.6, 1.2, -0.5, MINT, GRAPE);
  tree(town, -3.3, 1.6, 0.7);
  tree(town, 3.4, -0.8, 0.8, 0x5fd45a);
  player(town, 0.2, 0, 2.8, { color: SKY, hat: 'crown', turn: -0.2, size: 0.95 });
  flag(town, -1.6, 2.7, SUN);
  wheel(fair, 0.4, -0.6, 0.35);
  tree(fair, -3.1, 0.9, 0.85, 0x5fd45a);
  player(fair, 2.6, 0, 2.4, { color: CORAL, hat: 'caping', turn: 0.3, size: 0.95 });
  house(fair, -1.9, 2.3, 0.4, SKY, SUN);
  tower(goal);
  flag(goal, 3.4, 2.4, CORAL);
  flag(goal, -3.6, 1.6, SKY);
  tree(goal, 3.6, -0.6, 0.9);
  player(goal, 1.2, 0, 3.4, { color: MINT, hat: 'caping', turn: -0.2, glad: true, hands: [[-0.95, 1.6, 0.2], [0.95, 1.6, 0.2]] });
  for (const [land, r, many, busy] of [[start, 6, 46, 1.1], [town, 4.3, 14, 0], [fair, 4.2, 12, 0], [goal, 4.4, 12, 0]]) for (let i = 0; i < many; i += 1) {
    const a = random() * Math.PI * 2;
    const q = r * Math.sqrt(0.35 + random() * 0.65);
    if (land !== start || Math.hypot(Math.cos(a) * q + 2.5, Math.sin(a) * q - 3.6) > busy) flower(land, Math.cos(a) * q, Math.sin(a) * q);
  }
  for (let i = 0; i < 90; i += 1) {
    const a = random() * Math.PI * 2;
    const q = 2.5 + random() * 4.5;
    put(scene, brick(0.24, 0.05, 0.14, 0.02), pick(BRIGHT), 3.6 + Math.cos(a) * q, 26 + random() * 7.5, -20 + Math.sin(a) * q).rotation.set(random() * 6, random() * 6, random() * 6);
  }

  for (const c of [[-13, 24, -45, 1.5], [12, 11.5, -42, 1.7], [-12, 6, -36, 1.5], [6, 1, -30, 1.7], [-3, -4.5, -8, 1.3], [9, -3.4, 2, 1], [-9, -2.4, 6, 0.9], [18, 32, -70, 2], [-20, 38, -80, 2.2], [0, 14, -80, 2.4]]) cloud(scene, ...c);
  balloon(scene, -8.6, 29.5, -30, 1, [CORAL, CREAM]);
  balloon(scene, 14.5, 18.5, -36, 0.85, [GRAPE, SUN]);
  const far = island(scene, -15, 14, -62, 5, [CREAM, SKY, GRAPE]);
  house(far, 0, 0, 0.2, CORAL, SUN, 3);
  tree(far, 3, 0, 1.2);

  const camera = new THREE.PerspectiveCamera(43, 1, 0.5, 2000);
  camera.position.set(0, 14.5, 44);
  camera.lookAt(0, 11.4, 0);
  return {
    scene, camera, focus: 31, lens: 0.1, reach: 34, center: [0, 13, -6],
    sun: { from: [-0.55, 0.85, 0.62], color: 0xfff0d2, power: 7.6, softness: 0.05 },
    sky: { zenith: 0x1c74ee, horizon: 0x9fd8ff, glow: 0xffffff, power: 0.92, glowPower: 0.2 },
    haze: { density: 0.0018, height: 14 }, bounce: { color: 0xbfd9c0, power: 0.7 }, exposure: 0.72, bloom: 0.12, vivid: 1.22,
  };
}
