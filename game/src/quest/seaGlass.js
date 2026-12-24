// Sea-glass: shards left where people used to be. Each one is a reason to leave the straight line.
import * as THREE from '../../vendor/three.module.min.js';
import { KITE } from '../config.js';
import { MeshKit } from '../core/meshKit.js';
import { GATES, WRECKS } from '../landmarks/wayside.js';
import { BLOWHOLES, ROADS } from '../world/atlas.js';
import { printMaterial } from '../render/printMaterial.js';

/** Where every shard lies. The kind says how it is reached. */
export function shardSpots(footing) {
  const { field } = footing;
  const spots = [];
  GATES.forEach((g) => spots.push({ kind: 'gate', x: g.x, z: g.z, y: footing.floor(g.x, g.z, field.height(g.x, g.z) + 1.5) + 1.7 }));
  WRECKS.forEach((w) => {
    const x = w.x + 7;
    const z = w.z + 5;
    spots.push({ kind: 'wreck', x, z, y: field.height(x, z) + 1.4 });
  });
  BLOWHOLES.forEach((h) => spots.push({ kind: 'plume', x: h.x, z: h.z, y: field.height(h.x, h.z) + KITE.liftCeiling * h.strength * 0.82 }));
  ROADS.forEach((road) => {
    // The bend nearest the middle that the sea really covers: some roads cross an island half way.
    const middle = Math.floor(road.line.length / 2);
    const [x, z] = [0, 1, -1].map((k) => road.line[middle + k]).find(([px, pz]) => field.height(px, pz) < 0) ?? road.line[middle];
    spots.push({ kind: 'road', x, z, y: field.height(x, z) + 1.3 });
  });
  return spots.map((spot, id) => ({ ...spot, id }));
}

export class SeaGlass {
  constructor(footing) {
    this.spots = shardSpots(footing);
    this.found = new Set();
    this.seen = new Set();
    const kit = new MeshKit(41);
    kit.add(new THREE.OctahedronGeometry(0.62, 0), { size: [0.72, 1.35, 0.5], color: ['#3fb8a5', '#c9fff0'], glow: 0.9, vary: 0.22 });
    kit.add(new THREE.OctahedronGeometry(0.3, 0), { at: [0.46, -0.32, 0.1], turn: [0.3, 0, 0.6], size: [0.6, 1.2, 0.5], color: ['#57a7d8', '#d8f4ff'], glow: 0.9, vary: 0.22 });
    this.mesh = new THREE.InstancedMesh(kit.geometry(), printMaterial({ glow: true, wear: false }), this.spots.length);
    this.mesh.frustumCulled = false;
    this.matrix = new THREE.Matrix4();
    this.turn = new THREE.Quaternion();
    this.up = new THREE.Vector3(0, 1, 0);
  }

  /** Spin the shards; returns the one just picked up, or null. */
  update(clock, at, reach) {
    let taken = null;
    const size = new THREE.Vector3();
    const where = new THREE.Vector3();
    for (const spot of this.spots) {
      const gone = this.found.has(spot.id);
      const far = Math.hypot(spot.x - at.x, spot.z - at.z);
      if (far < 190) this.seen.add(spot.id);
      if (!gone && !taken && far < reach && Math.abs(spot.y - at.y - 1) < reach + 1) {
        this.found.add(spot.id);
        taken = spot;
      }
      const scale = gone || spot === taken ? 0 : 1 + Math.min(1.7, far * 0.006);
      this.turn.setFromAxisAngle(this.up, clock * 1.3 + spot.id);
      this.matrix.compose(where.set(spot.x, spot.y + Math.sin(clock * 1.8 + spot.id) * 0.16, spot.z), this.turn, size.setScalar(scale));
      this.mesh.setMatrixAt(spot.id, this.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    return taken;
  }
}
