// A small sculptor's bench: shapes are added one by one, each with a colour, and leave as a single
// mesh. A whole lighthouse costs one draw call.
import * as THREE from '../../vendor/three.module.min.js';
import { noise2, seededRandom } from './noise.js';

const scratch = new THREE.Vector3();
const scratchNormal = new THREE.Vector3();
const normalMatrix = new THREE.Matrix3();
const shade = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);

/** A round tube along `points`, `radii` wide at each (a number or a list), closed at both ends. */
export function tubeGeometry(points, radii, sides = 7, { wobble = 0, flatten = 1 } = {}) {
  const path = points.map((p) => (p.isVector3 ? p : new THREE.Vector3(...p)));
  const count = path.length;
  const position = [];
  const index = [];
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();
  const over = new THREE.Vector3();
  tangent.subVectors(path[1], path[0]).normalize();
  side.crossVectors(tangent, Math.abs(tangent.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : UP).normalize();
  for (let i = 0; i < count; i += 1) {
    tangent.subVectors(path[Math.min(count - 1, i + 1)], path[Math.max(0, i - 1)]).normalize();
    side.addScaledVector(tangent, -side.dot(tangent)).normalize();
    over.crossVectors(tangent, side);
    const radius = typeof radii === 'number' ? radii : radii[i];
    for (let s = 0; s < sides; s += 1) {
      const angle = (s / sides) * Math.PI * 2;
      const r = radius * (1 + wobble * noise2(s * 1.7 + i * 0.37, i * 0.61 + path[0].x));
      const a = Math.cos(angle) * r;
      const b = Math.sin(angle) * r * flatten;
      position.push(path[i].x + side.x * a + over.x * b, path[i].y + side.y * a + over.y * b, path[i].z + side.z * a + over.z * b);
    }
    if (i > 0) {
      for (let s = 0; s < sides; s += 1) {
        const n = (s + 1) % sides;
        const p = (i - 1) * sides;
        index.push(p + s, p + n, p + sides + s, p + n, p + sides + n, p + sides + s);
      }
    }
  }
  const first = position.length / 3;
  position.push(path[0].x, path[0].y, path[0].z, path[count - 1].x, path[count - 1].y, path[count - 1].z);
  for (let s = 0; s < sides; s += 1) {
    const n = (s + 1) % sides;
    index.push(first, n, s, first + 1, (count - 1) * sides + s, (count - 1) * sides + n);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** Points along a smooth curve through `points`. */
export function smoothPath(points, steps) {
  return new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))).getPoints(steps);
}

/** A flat-backed sheet from rows of points: sails, cloth, kites, roofs. */
export function sheetGeometry(rows) {
  const across = rows[0].length;
  const position = rows.flat(2);
  const index = [];
  for (let j = 0; j < rows.length - 1; j += 1) {
    for (let i = 0; i < across - 1; i += 1) {
      const a = j * across + i;
      index.push(a, a + across, a + 1, a + 1, a + across, a + across + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** A boulder: a ball pushed in and out by noise. */
export function boulderGeometry(radius, detail, rough, seed = 1) {
  const geometry = new THREE.IcosahedronGeometry(radius, detail);
  const at = geometry.attributes.position;
  for (let i = 0; i < at.count; i += 1) {
    scratch.fromBufferAttribute(at, i);
    const n = noise2(scratch.x * (1.3 / radius) + seed, scratch.y * (1.3 / radius) - scratch.z * (0.9 / radius) + seed * 2.3);
    scratch.multiplyScalar(1 + n * rough);
    at.setXYZ(i, scratch.x, scratch.y, scratch.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export class MeshKit {
  constructor(seed = 1) {
    this.position = [];
    this.normal = [];
    this.color = [];
    this.glow = [];
    this.random = seededRandom(seed);
    this.frame = new THREE.Matrix4();
  }

  /** Everything added after this is placed relative to `matrix`. */
  within(matrix) {
    this.frame.copy(matrix);
    return this;
  }

  /**
   * Add a shape. `at` is [x, y, z], `turn` Euler angles, `size` a scale (number or list);
   * `color` a hex or [low hex, high hex] painted from bottom to top; `paint(point, shade)` may repaint
   * each corner from where it ended up; `glow` lights it from inside;
   * `smooth` keeps rounded shading; `vary` lets each facet drift a little lighter or darker.
   */
  add(geometry, { at = [0, 0, 0], turn = [0, 0, 0], size = 1, color = '#ffffff', glow = 0, smooth = false, vary = 0.05, matrix = null, paint = null } = {}) {
    const local = matrix ?? new THREE.Matrix4().compose(
      new THREE.Vector3(...at),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn, 'YXZ')),
      typeof size === 'number' ? new THREE.Vector3(size, size, size) : new THREE.Vector3(...size),
    );
    const placed = new THREE.Matrix4().multiplyMatrices(this.frame, local);
    let source = geometry;
    if (!smooth) {
      source = geometry.index ? geometry.toNonIndexed() : geometry.clone();
      source.computeVertexNormals();
    } else if (geometry.index) source = geometry.toNonIndexed();
    source.computeBoundingBox();
    const { min, max } = source.boundingBox;
    const low = new THREE.Color(Array.isArray(color) ? color[0] : color);
    const high = new THREE.Color(Array.isArray(color) ? color[1] : color);
    normalMatrix.getNormalMatrix(placed);
    const flip = placed.determinant() < 0;
    const p = source.attributes.position;
    const n = source.attributes.normal;
    let drift = 1;
    for (let i = 0; i < p.count; i += 1) {
      if (i % 3 === 0) drift = 1 + (this.random() - 0.5) * 2 * vary;
      const k = flip ? i - (i % 3) + (2 - (i % 3)) : i;
      scratch.fromBufferAttribute(p, k);
      shade.copy(low).lerp(high, max.y > min.y ? (scratch.y - min.y) / (max.y - min.y) : 0).multiplyScalar(drift);
      scratch.applyMatrix4(placed);
      if (paint) paint(scratch, shade);
      scratchNormal.fromBufferAttribute(n, k).applyMatrix3(normalMatrix).normalize();
      this.position.push(scratch.x, scratch.y, scratch.z);
      this.normal.push(scratchNormal.x, scratchNormal.y, scratchNormal.z);
      this.color.push(shade.r, shade.g, shade.b);
      this.glow.push(glow);
    }
    return this;
  }

  box(w, h, d, options) {
    return this.add(new THREE.BoxGeometry(w, h, d), options);
  }

  /** A column `h` tall standing on its origin. */
  column(rTop, rBottom, h, sides, options) {
    return this.add(new THREE.CylinderGeometry(rTop, rBottom, h, sides).translate(0, h / 2, 0), options);
  }

  cone(r, h, sides, options) {
    return this.add(new THREE.ConeGeometry(r, h, sides).translate(0, h / 2, 0), options);
  }

  ball(r, detail, options) {
    return this.add(new THREE.IcosahedronGeometry(r, detail), options);
  }

  boulder(r, detail, rough, options) {
    return this.add(boulderGeometry(r, detail, rough, this.random() * 50), options);
  }

  tube(points, radii, sides, options, shape) {
    return this.add(tubeGeometry(points, radii, sides, shape), options);
  }

  sheet(rows, options) {
    return this.add(sheetGeometry(rows), options);
  }

  geometry() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
    geometry.setAttribute('glow', new THREE.Float32BufferAttribute(this.glow, 1));
    return geometry;
  }

  mesh(material, { shadow = true } = {}) {
    const mesh = new THREE.Mesh(this.geometry(), material);
    mesh.castShadow = shadow;
    mesh.receiveShadow = shadow;
    return mesh;
  }
}
