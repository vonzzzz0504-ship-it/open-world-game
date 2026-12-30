// Props shared by the scenes: blood bags, cells, signs, furniture, workers. Units: a worker is about 2 tall.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint, mesh, INK } from './studio3d.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const C = {
  yellow: '#FFD234', pink: '#FF7EB3', sky: '#5CC8FF', mint: '#5EDFB0', lilac: '#B9A0FF', peach: '#FF9C6B', cobalt: '#2F5BFF', green: '#2FCB7A',
  blood: '#E5243F', bloodDark: '#B3122E', bloodPale: '#FF8E9B', plasma: '#FFD66B', platelet: '#FFE9A6', film: '#F1F5FF', white: '#FFFFFF', steel: '#D5DBF2',
};

const WET = [C.blood, C.bloodDark, C.plasma, C.platelet];
const mats = new Map();
export const M = (hex, o = { wet: WET.includes(hex), metal: hex === C.steel }) => {
  const key = hex + JSON.stringify(o);
  if (!mats.has(key)) mats.set(key, paint(hex, o));
  return mats.get(key);
};

export function group(parent, x = 0, y = 0, z = 0, ry = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  parent.add(g);
  return g;
}

/** Marks a mesh as see-through or printed on: it casts no shadow. */
export function ghost(m) {
  m.castShadow = false;
  return m;
}

export function roundRect(w, h, r) {
  const s = new THREE.Shape();
  const x = w / 2, y = h / 2;
  s.moveTo(-x + r, -y).lineTo(x - r, -y).absarc(x - r, -y + r, r, -Math.PI / 2, 0).lineTo(x, y - r).absarc(x - r, y - r, r, 0, Math.PI / 2)
    .lineTo(-x + r, y).absarc(-x + r, y - r, r, Math.PI / 2, Math.PI).lineTo(-x, -y + r).absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  return s;
}
/** A shape with depth and soft edges, centred on z = 0. */
export const extrude = (shape, depth, bevel = Math.min(0.14, depth * 0.3)) => toCreasedNormals(new THREE.ExtrudeGeometry(shape, {
  depth: depth - bevel * 2, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 4, curveSegments: 14,
}), 0.7).translate(0, 0, bevel - depth / 2);

/** A rounded board standing up, centred on its own middle. */
export const board = (parent, w, h, r, d, mat, x = 0, y = 0, z = 0) => mesh(extrude(roundRect(w, h, r), d), mat, x, y, z, parent);

/** A rounded board lying flat; y is its underside. */
export function slab(parent, w, d, r, h, mat, x = 0, y = 0, z = 0, hole) {
  const s = roundRect(w, d, r);
  if (hole) s.holes.push(roundRect(...hole));
  return mesh(extrude(s, h).rotateX(-Math.PI / 2).translate(0, h / 2, 0), mat, x, y, z, parent);
}
/** A cylinder standing on y with soft rims; r0 is the top radius. */
export function cyl(parent, r0, r1, h, mat, x = 0, y = 0, z = 0, n = 48) {
  const b = Math.min(0.12, h * 0.3, r0 * 0.4, r1 * 0.4);
  const at = (r, yy, turn, up) => Array.from({ length: 5 }, (_, i) => [r - b + Math.sin(turn + (i / 4) * Math.PI / 2) * b, yy + up * Math.cos(turn + (i / 4) * Math.PI / 2) * b]);
  const rim = (r, yy, up) => at(r, yy, 0, up);
  // A twin point beside each bend keeps the caps and the side flat.
  const outline = [[0, 0], [r1 - b - 0.001, 0], ...rim(r1, b, -1), [r1 + (r0 - r1) * 0.01, b + (h - 2 * b) * 0.01], [r0 + (r1 - r0) * 0.01, h - b - (h - 2 * b) * 0.01], ...rim(r0, h - b, 1).reverse(), [r0 - b - 0.001, h], [0, h]];
  return mesh(new THREE.LatheGeometry(outline.map(([a, c]) => new THREE.Vector2(a, c)), n), mat, x, y, z, parent);
}
export const ball = (parent, r, mat, x = 0, y = 0, z = 0, sy = 1) => {
  const m = mesh(new THREE.SphereGeometry(r, 28, 18), mat, x, y, z, parent);
  m.scale.y = sy;
  return m;
};
export const tube = (parent, points, r, mat) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 60, r, 10), mat, 0, 0, 0, parent);
/** A straight bar between two points. */
export const bar = (parent, a, b, r, mat) => mesh(new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(...a), new THREE.Vector3(...b)), 1, r, 10), mat, 0, 0, 0, parent);

export function ground(world, hex, o) {
  return ghost(mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), M(hex, o), 0, 0.14, 0, world)); // hides the lower bevel of the tables
}

/** Text drawn to a texture. `lines` = [[text, px, font weight], ...], stacked and centred. */
function textTexture(lines, bg, fg, w, h) {
  const c = document.createElement('canvas');
  const k = 512 / Math.max(w, h);
  c.width = Math.round(w * k);
  c.height = Math.round(h * k);
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const total = lines.reduce((sum, [, size]) => sum + size * 1.08, 0) * k;
  let y = (c.height - total) / 2;
  for (const [text, size, weight = 800] of lines) {
    g.font = `${weight} ${size * k}px IT`;
    g.fillText(text, c.width / 2, y + size * k * 0.58);
    y += size * k * 1.08;
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
export function label(parent, lines, bg, fg, w, h, x, y, z) {
  return ghost(mesh(new THREE.PlaneGeometry(w, h), paint('#FFFFFF', { map: textTexture(lines, bg, fg, w, h) }), x, y, z, parent));
}

/** A sign on one post, facing +z. */
export function sign(parent, lines, { w = 4, h = 2.4, bg = C.white, fg = INK, post = 3, x = 0, y = 0, z = 0, ry = 0 } = {}) {
  const g = group(parent, x, y, z, ry);
  if (post) cyl(g, 0.16, 0.16, post, M(C.steel), 0, 0, -0.12, 12);
  board(g, w, h, 0.35, 0.36, M(bg), 0, post + h / 2, 0);
  label(g, lines, bg, fg, w - 0.7, h - 0.5, 0, post + h / 2, 0.2);
  return g;
}

/** A day calendar on a post: a big number under a coloured header. */
export function calendar(parent, days, header, { post = 1.4, x = 0, y = 0, z = 0, ry = 0 } = {}) {
  const g = group(parent, x, y, z, ry);
  cyl(g, 0.16, 0.16, post, M(C.steel), 0, 0, -0.12, 12);
  board(g, 4, 4.4, 0.35, 0.36, M(C.white), 0, post + 2.2, 0);
  board(g, 4, 0.9, 0.3, 0.44, M(header), 0, post + 3.95, 0);
  label(g, [[String(days), 2.2], ['HARI', 0.85]], C.white, INK, 3.3, 3.3, 0, post + 1.8, 0.2);
  return g;
}

export function clock(parent, r, minutes, x, y, z, ry) {
  const g = group(parent, x, y, z, ry);
  cyl(g, 0.2, 0.2, 5, M(C.steel), 0, 0, -0.2, 12);
  mesh(new THREE.CylinderGeometry(r, r, 0.5, 48).rotateX(Math.PI / 2), M(C.cobalt), 0, 5 + r * 0.8, 0, g);
  mesh(new THREE.CylinderGeometry(r * 0.84, r * 0.84, 0.56, 48).rotateX(Math.PI / 2), M(C.white), 0, 5 + r * 0.8, 0, g);
  const face = group(g, 0, 5 + r * 0.8, 0.3);
  const wedge = new THREE.Shape().moveTo(0, 0).absarc(0, 0, r * 0.78, Math.PI / 2, Math.PI / 2 - (minutes / 60) * Math.PI * 2, true).lineTo(0, 0);
  ghost(mesh(new THREE.ShapeGeometry(wedge, 32), M(C.yellow), 0, 0, 0, face));
  const hand = (turn, len) => ghost(mesh(new THREE.PlaneGeometry(0.2, len).translate(0, len / 2 - 0.1, 0), M(INK), 0, 0, 0.03, face)).rotateZ(-turn);
  hand(0, r * 0.68);
  hand((minutes / 60) * Math.PI * 2, r * 0.68);
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    ghost(mesh(new THREE.CircleGeometry(0.07, 12), M(INK), Math.sin(a) * r * 0.7, Math.cos(a) * r * 0.7, 0.02, face));
  }
  return g;
}

// Sculpted in Blender by model.py.
const { scene: sculpted } = await new GLTFLoader().loadAsync('model.glb');
/** A copy of a sculpted model. `look(kind, name)` gives the paint; the kind is the lowercase start of the part's name. */
function sculpt(parent, name, look) {
  const model = sculpted.getObjectByName(name).clone();
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.material = look(o.name.match(/^[a-z]+/)[0], o.name);
    o.castShadow = o.receiveShadow = true;
  });
  parent.add(model);
  return model;
}

/** A blood bag standing on its lower edge. `layers` = [[share of the height, colour], ...] from the bottom up. */
export function bag(parent, { w = 5, h = 6.4, d = 1.5, layers = [[1, C.blood]], tag = 'O', x = 0, y = 0, z = 0, ry = 0, s = 1, ports = true } = {}) {
  const g = group(parent, x, y, z, ry);
  g.scale.setScalar(s);
  let top = 0.55;
  const bands = layers.map(([share, hex]) => [(top += share * 6.45), hex]);
  const looks = { isi: layers.length > 1 ? M(C.blood, { wet: true, bands }) : M(layers[0][1]), film: M(C.film, { film: true }), las: M(C.film, { film: true }), port: M(C.film) };
  const model = sculpt(g, 'kantong', (kind, name) => looks[kind] ?? M(name.startsWith('tutup1') ? C.sky : C.white));
  model.scale.set(w / 5, h / 6.4, d / 1.5);
  model.traverse((o) => {
    if (/^(port|tutup)/.test(o.name)) o.visible = ports;
    if (/^(film|las)/.test(o.name)) o.castShadow = false;
  });
  if (tag) {
    board(g, 2.7, 2.1, 0.22, 0.1, M(C.white), 0.1, 3.7, 0.78);
    label(g, [[tag, 1.55]], C.white, C.blood, 2.3, 1.75, 0.1, 3.7, 0.835);
  }
  return g;
}

/** A red cell: a disc with a dimple, lying flat. */
export function redCell(parent, r, x, y, z, rx = 0, rz = 0, hex = C.blood) {
  const g = group(parent, x, y, z);
  g.rotation.set(rx, 0, rz);
  const half = [[0.2, 0.09], [0.42, 0.16], [0.62, 0.27], [0.8, 0.29], [0.94, 0.19], [1, 0]];
  const profile = [[0, 0.08], ...half, ...half.slice(0, -1).reverse().map(([a, b]) => [a, -b]), [0, -0.08]].reverse(); // bottom first, or the faces turn inward
  mesh(new THREE.LatheGeometry(new THREE.SplineCurve(profile.map(([a, b]) => new THREE.Vector2(a * r, b * r))).getPoints(48), 56), M(hex), 0, 0, 0, g);
  return g;
}

/** Citrate as a claw; `held` puts a calcium ball inside it. */
export function claw(parent, x, y, z, turn, held = true, s = 1) {
  const g = group(parent, x, y, z);
  g.rotation.z = turn;
  g.scale.setScalar(s);
  const arc = Math.PI * 1.42;
  mesh(new THREE.TorusGeometry(0.86, 0.26, 14, 36, arc).rotateZ(-arc / 2 + Math.PI), M(C.yellow), 0, 0, 0, g);
  for (const e of [-1, 1]) ball(g, 0.36, M(C.yellow), Math.cos(Math.PI + (e * arc) / 2) * 0.86, Math.sin(Math.PI + (e * arc) / 2) * 0.86, 0);
  if (held) ball(g, 0.56, M(C.cobalt));
  return g;
}

export function platelet(parent, r, x, y, z, spiky = false) {
  const g = group(parent, x, y, z);
  if (!spiky) {
    ball(g, r, M(C.platelet), 0, 0, 0, 0.42);
    return g;
  }
  ball(g, r * 0.62, M(C.lilac));
  const n = 16;
  for (let i = 0; i < n; i += 1) {
    const v = 1 - (2 * (i + 0.5)) / n;
    const a = i * 2.39996;
    const dir = new THREE.Vector3(Math.cos(a) * Math.sqrt(1 - v * v), v, Math.sin(a) * Math.sqrt(1 - v * v));
    const spike = mesh(new THREE.ConeGeometry(r * 0.17, r * 0.62, 10).translate(0, r * 0.82, 0), M(C.lilac), 0, 0, 0, g);
    spike.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  }
  return g;
}

/** A flat arrow bent along an arc in its own xy plane. */
export function arcArrow(parent, r, a0, a1, width, hex, x, y, z) {
  const dir = Math.sign(a1 - a0);
  const s = new THREE.Shape();
  const at = (rad, a) => [Math.cos(a) * rad, Math.sin(a) * rad];
  const head = (width * 1.5) / r;
  const n = 24;
  const pts = [];
  for (let i = 0; i <= n; i += 1) pts.push(at(r + width / 2, a0 + ((a1 - a0) * i) / n));
  pts.push(at(r + width * 1.15, a1), at(r, a1 + dir * head), at(r - width * 1.15, a1));
  for (let i = n; i >= 0; i -= 1) pts.push(at(r - width / 2, a0 + ((a1 - a0) * i) / n));
  s.setFromPoints(pts.map((p) => new THREE.Vector2(...p)));
  return mesh(new THREE.ExtrudeGeometry(s, { depth: 0.24, bevelEnabled: false }), M(hex), x, y, z, parent);
}

export function ladder(parent, h, x, y, z, ry, lean) {
  const g = group(parent, x, y, z, ry);
  const inner = group(g);
  inner.rotation.x = -lean;
  for (const s of [-0.55, 0.55]) bar(inner, [s, 0, 0], [s, h, 0], 0.1, M(C.peach));
  for (let i = 0.6; i < h; i += 0.75) bar(inner, [-0.55, i, 0], [0.55, i, 0], 0.08, M(C.peach));
  return g;
}

export function plant(parent, x, y, z, s = 1) {
  const g = group(parent, x, y, z);
  g.scale.setScalar(s);
  cyl(g, 0.75, 0.55, 1.1, M(C.pink), 0, 0, 0, 24);
  for (const [px, py, pz, r, hex] of [[0, 2.3, 0, 1, C.green], [-0.7, 1.8, 0.3, 0.7, C.mint], [0.7, 1.9, 0.1, 0.72, '#22B26A'], [0.1, 1.7, 0.7, 0.6, C.mint]]) ball(g, r, M(hex), px, py, pz, 1.1);
  return g;
}

const CREW = { you: { baju: C.cobalt, topi: C.yellow }, 0: { baju: C.white, topi: C.mint }, 1: { baju: C.pink, topi: C.white }, 2: { baju: C.lilac, topi: C.white } };
const BODY = { kulit: '#FFCBA4', celana: '#4A4468', sepatu: '#2E2A4A', sabuk: '#3A3560', mata: INK, mulut: INK };
/**
 * A worker. who: 'you' (yellow helmet) or a crew number. `turn` 0 faces the camera side (+z).
 * arms: 'up', 'front', 'out' or 'down'. In the model the arms hang down and the body faces +x.
 */
export function worker(parent, who, x, y, z, { turn = 0, arms = 'down', s = 1.55 } = {}) {
  const g = sculpt(parent, 'pekerja', (kind) => M(CREW[who][kind] ?? BODY[kind]));
  g.position.set(x, y, z);
  g.scale.setScalar(s);
  g.rotation.y = turn - Math.PI / 2;
  const pair = ['lengan0', 'lengan1'].map((name) => g.getObjectByName(name));
  [-1, 1].forEach((side, i) => {
    if (arms === 'up') pair[i].rotation.x = -side * 2.6;
    if (arms === 'out') pair[i].rotation.x = -side * 1.45;
    if (arms === 'front') pair[i].rotation.z = 1.5;
    if (arms === 'down') pair[i].rotation.x = -side * 0.22;
  });
  return { g, arms: pair };
}
