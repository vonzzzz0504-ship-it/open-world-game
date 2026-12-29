// Props shared by the scenes: blood bags, cells, signs, furniture, workers. Units: a worker is about 2 tall.
import * as THREE from 'three';
import { flat, mesh, INK } from './memphis.js';
import { person } from './people.js';

export const C = {
  yellow: '#FFD234', pink: '#FF7EB3', sky: '#5CC8FF', mint: '#5EDFB0', lilac: '#B9A0FF', peach: '#FF9C6B', cobalt: '#2F5BFF', green: '#2FCB7A',
  blood: '#E5243F', bloodDark: '#B3122E', bloodPale: '#FF8E9B', plasma: '#FFD66B', platelet: '#FFE9A6', film: '#F1F5FF', white: '#FFFFFF', cream: '#FFF3DC', steel: '#D5DBF2',
};

const mats = new Map();
export const M = (hex, o = {}) => {
  const key = hex + JSON.stringify(o);
  if (!mats.has(key)) mats.set(key, flat(hex, o));
  return mats.get(key);
};

export function group(parent, x = 0, y = 0, z = 0, ry = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  parent.add(g);
  return g;
}

/** Marks a mesh as see-through or purely graphic: no outline and no shadow. */
export function ghost(m) {
  m.userData.noOutline = true;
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
const extrude = (shape, depth, bevel = 0) => new THREE.ExtrudeGeometry(shape, {
  depth: depth - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 10,
}).translate(0, 0, bevel - depth / 2);

/** A rounded board standing up, centred on its own middle. */
export const board = (parent, w, h, r, d, mat, x = 0, y = 0, z = 0) => mesh(extrude(roundRect(w, h, r), d), mat, x, y, z, parent);

/** A rounded board lying flat; y is its underside. */
export function slab(parent, w, d, r, h, mat, x = 0, y = 0, z = 0, hole) {
  const s = roundRect(w, d, r);
  if (hole) s.holes.push(roundRect(...hole));
  return mesh(extrude(s, h).rotateX(-Math.PI / 2).translate(0, h / 2, 0), mat, x, y, z, parent);
}
export const cyl = (parent, r0, r1, h, mat, x = 0, y = 0, z = 0, n = 40) => mesh(new THREE.CylinderGeometry(r0, r1, h, n).translate(0, h / 2, 0), mat, x, y, z, parent);
export const ball = (parent, r, mat, x = 0, y = 0, z = 0, sy = 1) => {
  const m = mesh(new THREE.SphereGeometry(r, 28, 18), mat, x, y, z, parent);
  m.scale.y = sy;
  return m;
};
export const tube = (parent, points, r, mat) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 60, r, 10), mat, 0, 0, 0, parent);
/** A straight bar between two points. */
export const bar = (parent, a, b, r, mat) => mesh(new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(...a), new THREE.Vector3(...b)), 1, r, 10), mat, 0, 0, 0, parent);

export function ground(world, hex, o) {
  return ghost(mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), M(hex, o), 0, 0, 0, world));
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
  const m = ghost(mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: textTexture(lines, bg, fg, w, h) }), x, y, z, parent));
  m.receiveShadow = false;
  return m;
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
  ghost(mesh(new THREE.ShapeGeometry(wedge, 32), M(C.yellow, { shadow: false }), 0, 0, 0, face));
  const hand = (turn, len) => ghost(mesh(new THREE.PlaneGeometry(0.2, len).translate(0, len / 2 - 0.1, 0), M(INK, { shadow: false }), 0, 0, 0.03, face)).rotateZ(-turn);
  hand(0, r * 0.68);
  hand((minutes / 60) * Math.PI * 2, r * 0.68);
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    ghost(mesh(new THREE.CircleGeometry(0.07, 12), M(INK, { shadow: false }), Math.sin(a) * r * 0.7, Math.cos(a) * r * 0.7, 0.02, face));
  }
  return g;
}

/** The slice of a rounded rectangle between heights a and b, standing on y = 0. */
function bandShape(w, h, r, a, b) {
  const half = (y) => {
    const d = y < r ? r - y : y > h - r ? y - (h - r) : 0;
    return w / 2 - r + Math.sqrt(Math.max(r * r - d * d, 0));
  };
  const ys = Array.from({ length: 41 }, (_, i) => a + ((b - a) * i) / 40);
  return new THREE.Shape([...ys.map((y) => new THREE.Vector2(half(y), y)), ...ys.reverse().map((y) => new THREE.Vector2(-half(y), y))]);
}

/** A blood bag standing on its lower edge. `layers` = [[share of the height, colour], ...] from the bottom up. */
export function bag(parent, { w = 5, h = 6.4, d = 1.5, layers = [[1, C.blood]], tag = 'O', tagTurn = 0, x = 0, y = 0, z = 0, ry = 0, s = 1, ports = true } = {}) {
  const g = group(parent, x, y, z, ry);
  g.scale.setScalar(s);
  board(g, w + 1, h + 1.1, 1, 0.3, M(C.film), 0, h / 2 + 0.55, 0);
  let from = 0;
  for (const [share, hex, look] of layers) {
    const to = from + share * h;
    mesh(extrude(bandShape(w, h, 0.9, from, to), d, layers.length > 1 ? 0 : 0.28), M(hex, look), 0, 0.55, 0, g);
    from = to;
  }
  if (ports) {
    for (const [px, len, hex] of [[-1.3, 0.8, C.white], [0, 1.2, C.sky], [1.3, 0.8, C.white]]) {
      cyl(g, 0.24, 0.24, len, M(C.film), px, h + 0.9, 0, 14);
      cyl(g, 0.36, 0.36, 0.34, M(hex), px, h + 0.9 + len, 0, 14);
    }
  }
  if (tag) {
    board(g, w * 0.56, h * 0.36, 0.22, 0.12, M(C.white), 0.2, h * 0.52, d / 2 + 0.04);
    label(g, [[tag, h * 0.24]], C.white, C.blood, w * 0.46, h * 0.28, 0.2, h * 0.52, d / 2 + 0.12).rotation.z = tagTurn;
  }
  ghost(board(g, 0.3, h * 0.42, 0.15, 0.05, M(C.white, { shadow: false }), -w / 2 + 0.62, h * 0.62, d / 2 + 0.05));
  return g;
}

/** A red cell: a disc with a dimple, lying flat. */
export function redCell(parent, r, x, y, z, rx = 0, rz = 0, hex = C.blood) {
  const g = group(parent, x, y, z);
  g.rotation.set(rx, 0, rz);
  const half = [[0.45, 0.16], [0.62, 0.27], [0.8, 0.28], [0.94, 0.18], [1, 0]];
  const profile = [[0, 0.12], ...half, ...half.slice(0, -1).reverse().map(([a, b]) => [a, -b]), [0, -0.12]].reverse(); // bottom first, or the faces turn inward
  mesh(new THREE.LatheGeometry(profile.map(([a, b]) => new THREE.Vector2(a * r, b * r)), 44), M(hex), 0, 0, 0, g);
  for (const s of [1, -1]) ghost(cyl(g, r * 0.46, r * 0.46, r * 0.02, M(C.bloodDark), 0, s * r * 0.15, 0));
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
export function arcArrow(parent, r, a0, a1, width, hex, x, y, z, both = false) {
  const dir = Math.sign(a1 - a0);
  const s = new THREE.Shape();
  const at = (rad, a) => [Math.cos(a) * rad, Math.sin(a) * rad];
  const head = (width * 1.5) / r;
  const n = 24;
  const pts = [];
  for (let i = 0; i <= n; i += 1) pts.push(at(r + width / 2, a0 + ((a1 - a0) * i) / n));
  pts.push(at(r + width * 1.15, a1), at(r, a1 + dir * head), at(r - width * 1.15, a1));
  for (let i = n; i >= 0; i -= 1) pts.push(at(r - width / 2, a0 + ((a1 - a0) * i) / n));
  if (both) pts.push(at(r - width * 1.15, a0), at(r, a0 - dir * head), at(r + width * 1.15, a0));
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

const YOU = { col: C.cobalt, hat: C.yellow };
const CREW = [{ col: C.white, hat: C.mint }, { col: C.pink, hat: C.white }, { col: C.lilac, hat: C.white }];
/**
 * A worker. who: 'you' (yellow helmet) or a crew number. `turn` 0 faces the camera side (+z).
 * arms: 'up', 'front', 'out' or 'down'. In the kit's pose the arms hang down and the body faces +x.
 */
export function worker(parent, who, x, y, z, { turn = 0, arms = 'down', s = 1.35, lean = 0 } = {}) {
  const p = person(parent, who === 'you' ? YOU : CREW[who]);
  p.g.position.set(x, y - 0.1 * s, z);
  p.g.scale.setScalar(s);
  p.g.rotation.set(0, turn - Math.PI / 2, lean, 'YXZ');
  [-1, 1].forEach((side, i) => {
    if (arms === 'up') p.arms[i].rotation.x = -side * 2.6;
    if (arms === 'out') p.arms[i].rotation.x = -side * 1.45;
    if (arms === 'front') p.arms[i].rotation.z = 1.5;
    if (arms === 'down') p.arms[i].rotation.x = -side * 0.22;
  });
  return p;
}
