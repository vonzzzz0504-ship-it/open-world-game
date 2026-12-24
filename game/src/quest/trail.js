// The way ahead, drawn on the world: a run of arrows over the sand or the water, coral for the ebb
// road and blue for the flood road, cased in cream exactly as the chart draws them.
import * as THREE from '../../vendor/three.module.min.js';
import { waveHeight } from '../world/ocean.js';

const COUNT = 18;
const GAP = 13;
const TINT = { ebb: new THREE.Color(1.15, 0.2, 0.06), flood: new THREE.Color(0.05, 0.34, 1.05) };
const ARROW = [[0, 1], [0.8, -0.35], [0.8, -1], [0, 0.3], [-0.8, -1], [-0.8, -0.35]];
const CASING = [[0, 1.34], [1.02, -0.27], [1.02, -1.42], [0, 0], [-1.02, -1.42], [-1.02, -0.27]];

function chevron(points, lift) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, lift, 0);
}

export class Trail {
  constructor(footing) {
    this.footing = footing;
    const layer = (points, lift, color) => {
      const material = new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, depthWrite: false });
      const mesh = new THREE.InstancedMesh(chevron(points, lift), material, COUNT);
      mesh.frustumCulled = false;
      mesh.renderOrder = 5 + lift;
      return mesh;
    };
    this.casing = layer(CASING, 0, new THREE.Color(1.25, 1.12, 0.86));
    this.arrows = layer(ARROW, 0.05, TINT.ebb);
    this.arrows.instanceMatrix = this.casing.instanceMatrix;
    this.mesh = new THREE.Group();
    this.mesh.add(this.casing, this.arrows);
    this.shown = 0;
  }

  /** Lay the arrows along `route` ahead of `at`. Returns how far off the route the traveller is. */
  update(dt, route, at, sea, clock, on = true) {
    const { mesh, footing } = this;
    mesh.visible = Boolean(route) && on;
    if (!route) return 0;
    const { points } = route;
    let near = 0;
    let off = Infinity;
    points.forEach((p, i) => {
      const d = Math.hypot(p.x - at.x, p.z - at.z);
      if (d < off) {
        off = d;
        near = i;
      }
    });
    if (!mesh.visible) return off;
    this.arrows.material.color.copy(TINT[route.kind]);
    const matrix = new THREE.Matrix4();
    const turn = new THREE.Quaternion();
    const place = new THREE.Vector3();
    const size = new THREE.Vector3();
    const angles = new THREE.Euler(0, 0, 0, 'YXZ');
    let walked = -((clock * 5) % GAP) - 5;
    let n = 0;
    for (let i = near; i < points.length - 1 && n < COUNT; i += 1) {
      const a = points[i];
      const b = points[i + 1];
      const long = Math.hypot(b.x - a.x, b.z - a.z);
      while (n < COUNT && walked + long >= (n + 1) * GAP) {
        const t = ((n + 1) * GAP - walked) / Math.max(long, 0.001);
        if (t < 0) {
          n += 1;
          continue;
        }
        const x = a.x + (b.x - a.x) * t;
        const z = a.z + (b.z - a.z) * t;
        const surface = (px, pz) => {
          const ground = footing.field.height(px, pz);
          return Math.max(ground, sea + waveHeight(px, pz, clock, sea - ground));
        };
        const y = surface(x, z);
        const dx = (b.x - a.x) / Math.max(long, 0.001);
        const dz = (b.z - a.z) / Math.max(long, 0.001);
        angles.set(Math.atan2(surface(x + dx * 1.5, z + dz * 1.5) - surface(x - dx * 1.5, z - dz * 1.5), 3) + 0.92, -Math.atan2(dx, -dz), 0);
        const fade = Math.min(1, n / 2) * Math.min(1, (COUNT - n) / 7);
        matrix.compose(place.set(x, y + 1.05, z), turn.setFromEuler(angles), size.setScalar(1.1 * fade));
        this.casing.setMatrixAt(n, matrix);
        n += 1;
      }
      walked += long;
    }
    this.casing.count = n;
    this.arrows.count = n;
    this.casing.instanceMatrix.needsUpdate = true;
    return off;
  }
}
