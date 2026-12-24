// The outrigger: hull, float and crab-claw sail, and how she handles. She takes time to gather way,
// carries it through a turn, leans on her float, and sits down on the sand when the sea leaves her.
import * as THREE from '../../vendor/three.module.min.js';
import { BOAT, WORLD } from '../config.js';
import { MeshKit, smoothPath } from '../core/meshKit.js';
import { clamp, ease } from '../core/noise.js';
import { waveHeight } from '../world/ocean.js';

const HELM = new THREE.Vector3(0.1, 0.42, 1.95);

function buildHull(material) {
  const kit = new MeshKit(11);
  const half = BOAT.length / 2;
  // Rows run bow to stern; each is one rib of the hull from rail to keel to rail.
  const ribs = Array.from({ length: 15 }, (_, k) => {
    const t = k / 14;
    const z = -half + t * BOAT.length;
    const u = t * 2 - 1;
    const wide = 0.68 * (1 - Math.abs(u) ** 2.6) + 0.045;
    const rail = 0.62 + 0.78 * Math.abs(u) ** 3.2;
    const keel = -0.42 + 0.72 * Math.abs(u) ** 4;
    return [[-wide, rail, z], [-wide * 0.96, rail * 0.45 + keel * 0.55, z], [-wide * 0.5, keel * 0.92 + 0.04, z], [0, keel, z], [wide * 0.5, keel * 0.92 + 0.04, z], [wide * 0.96, rail * 0.45 + keel * 0.55, z], [wide, rail, z]];
  });
  kit.sheet(ribs, {
    color: '#a5563f',
    smooth: true,
    vary: 0,
    paint: (p, shade) => {
      if (p.y > 0.42 + 0.55 * Math.abs(p.z / half) ** 3.2) shade.set('#fbe6bd');
      else if (p.y < -0.08 + 0.5 * Math.abs(p.z / half) ** 4) shade.set('#2f6470');
    },
  });
  for (const side of [0, 6]) kit.tube(ribs.map((rib) => rib[side]), 0.05, 5, { color: '#6d3f36' });
  kit.box(1.12, 0.06, 3.4, { at: [0, 0.3, 0.9], color: ['#c98f5c', '#dba872'] });
  for (const z of [-1.5, 0.35, 2.6]) kit.box(1.25, 0.09, 0.3, { at: [0, 0.52, z], color: '#8a5a44' });
  // Eyes on the bow, so she can see where she is going.
  for (const side of [-1, 1]) {
    kit.ball(0.15, 1, { at: [side * 0.4, 0.5, -2.75], size: [0.35, 1, 1.1], color: '#fff6df', glow: 0.2 });
    kit.ball(0.075, 1, { at: [side * 0.445, 0.5, -2.79], size: [0.4, 1, 1], color: '#22264a' });
  }
  // The float on its two bent arms.
  const float = smoothPath([[-2.55, 0.28, -2.3], [-2.6, -0.02, -1.4], [-2.6, -0.06, 0.6], [-2.55, 0.16, 2]], 12);
  kit.tube(float, float.map((_, i) => 0.09 + 0.15 * Math.sin((i / 12) * Math.PI)), 8, { color: ['#2f6470', '#fbe6bd'], smooth: true });
  for (const z of [-1.2, 1]) kit.tube(smoothPath([[0.75, 0.62, z], [-0.7, 0.74, z], [-1.9, 0.55, z], [-2.58, 0.05, z]], 10), 0.055, 6, { color: '#8a5a44' });
  // Stern lantern and a coil of moon-rope.
  kit.tube(smoothPath([[0, 1.1, 3.4], [0, 2, 3.75], [0, 2.3, 3.45]], 8), 0.045, 5, { color: '#6d3f36' });
  kit.ball(0.2, 1, { at: [0, 2.02, 3.42], size: [1, 1.25, 1], color: '#ffcf7d', glow: 2.4, vary: 0 });
  for (let i = 0; i < 3; i += 1) kit.add(new THREE.TorusGeometry(0.28 - i * 0.03, 0.05, 5, 12).rotateX(Math.PI / 2), { at: [0.15, 0.4 + i * 0.08, -0.55], color: '#fff0c2', glow: 0.5 });
  kit.tube([[0, 0.3, -0.75], [0, 3.5, -0.5]], [0.085, 0.06], 6, { color: '#8a5a44' });
  return kit.mesh(material);
}

/** The crab-claw: two spars that meet at the bow with a bellied sail between them, a moon painted on it. */
function buildSail(cloth) {
  const kit = new MeshKit(12);
  const yard = (t) => new THREE.Vector3(0, 0.25 + 5.7 * t ** 0.94, -2.05 + 1.55 * t + 1.1 * t * t);
  const boom = (t) => new THREE.Vector3(0, 0.25 + 1.05 * t + 0.6 * t * t, -2.05 + 4.75 * t);
  const rows = Array.from({ length: 41 }, (_, j) => {
    const t = j / 40;
    const a = yard(t);
    const b = boom(t);
    return Array.from({ length: 33 }, (__, i) => {
      const u = i / 32;
      const p = a.clone().lerp(b, u);
      const hollow = Math.sin(u * Math.PI);
      p.x += hollow * t * 0.95;
      p.z -= hollow * t ** 3 * 0.75;
      return p.toArray();
    });
  });
  const middle = new THREE.Vector3(0, 2.75, 0.62);
  kit.sheet(rows, {
    color: '#f0654c',
    smooth: true,
    vary: 0,
    paint: (p, shade) => {
      const r = Math.hypot(p.y - middle.y, p.z - middle.z);
      if (r < 0.82) shade.set('#fff0c8');
      else if (r > 1.75 && r < 2.15) shade.set('#fbd9a4');
    },
  });
  const mesh = kit.mesh(cloth);
  const spars = new MeshKit(13);
  spars.tube(Array.from({ length: 9 }, (_, i) => yard(i / 8).toArray()), 0.06, 6, { color: '#8a5a44' });
  spars.tube(Array.from({ length: 9 }, (_, i) => boom(i / 8).toArray()), 0.055, 6, { color: '#8a5a44' });
  spars.tube([yard(1).toArray(), yard(1).add(new THREE.Vector3(0, 0.35, 0.9)).toArray()], [0.03, 0.02], 4, { color: '#fbe6bd' });
  return { mesh, spars };
}

export class Boat {
  constructor(field, footing, materials) {
    this.field = field;
    this.footing = footing;
    this.at = new THREE.Vector3();
    this.velocity = new THREE.Vector3();
    this.heading = 0;
    this.spin = 0;
    this.lean = 0;
    this.pitch = 0;
    this.roll = 0;
    this.afloat = true;
    this.gift = 1;
    this.events = [];
    this.root = new THREE.Group();
    this.root.rotation.order = 'YXZ';
    this.root.add(buildHull(materials.bronze));
    const { mesh, spars } = buildSail(materials.cloth);
    this.sail = new THREE.Group();
    this.sail.add(mesh, spars.mesh(materials.bronze));
    this.sail.position.set(0, 0.35, -0.2);
    this.root.add(this.sail);
    this.belly = mesh;
    this.ride = { at: new THREE.Vector3(), turn: this.root.quaternion, lean: 0, velocity: this.velocity };
  }

  place(x, z, heading) {
    this.at.set(x, 0, z);
    this.velocity.set(0, 0, 0);
    this.heading = heading;
    this.spin = 0;
  }

  get speed() {
    return Math.hypot(this.velocity.x, this.velocity.z);
  }

  /** `helm` is { turn: -1..1, drive: -1..1 }, or null when nobody is aboard. */
  update(dt, helm, sea, clock) {
    const { at, velocity, field } = this;
    const fx = Math.sin(this.heading);
    const fz = -Math.cos(this.heading);
    const ground = field.height(at.x, at.z);
    const wasAfloat = this.afloat;
    this.afloat = sea - ground > BOAT.draft;
    let ahead = velocity.x * fx + velocity.z * fz;
    let aside = -velocity.x * fz + velocity.z * fx;
    const top = BOAT.speed * this.gift;
    const turn = helm ? helm.turn : 0;
    const drive = helm ? helm.drive : 0;

    if (this.afloat) {
      const want = drive > 0 ? top * drive : drive * BOAT.reverse;
      const rate = drive > 0 ? BOAT.accel * (ahead < 6 ? 1.7 : 1) : drive < 0 ? 1.15 : 0.32;
      ahead = ease(ahead, want, rate, dt);
      aside = ease(aside, 0, BOAT.drift, dt);
      const way = clamp(Math.abs(ahead) / 9, 0.32, 1);
      this.spin = ease(this.spin, turn * BOAT.turn * way * (ahead < -0.5 ? -1 : 1), 2.6, dt);
      ahead *= 1 - Math.abs(this.spin) * 0.16 * dt;
    } else {
      if (wasAfloat) this.events.push('ground');
      ahead = ease(ahead, 0, 7, dt);
      aside = ease(aside, 0, 9, dt);
      this.spin = ease(this.spin, 0, 8, dt);
    }
    this.heading += this.spin * dt;
    const nx = Math.sin(this.heading);
    const nz = -Math.cos(this.heading);
    velocity.x = nx * ahead - nz * aside;
    velocity.z = nz * ahead + nx * aside;
    this.fend(dt, sea, ahead);
    at.x = clamp(at.x + velocity.x * dt, -WORLD.shore, WORLD.shore);
    at.z = clamp(at.z + velocity.z * dt, -WORLD.shore, WORLD.shore);
    if (this.afloat && this.footing.pushOut(at, 1.5, sea + 0.3, sea + 3.5, true)) {
      if (this.speed > 7) this.events.push('bump');
      velocity.multiplyScalar(0.45);
    }
    this.settle(dt, sea, clock, turn, drive, ahead);
  }

  /** Shallow water ahead turns her aside and slows her instead of letting her climb the beach. */
  fend(dt, sea, ahead) {
    if (!this.afloat) return;
    const { at, velocity, field } = this;
    const run = Math.sign(ahead) || 1;
    const px = at.x + Math.sin(this.heading) * 3.4 * run;
    const pz = at.z - Math.cos(this.heading) * 3.4 * run;
    const clear = sea - field.height(px, pz) - BOAT.draft;
    if (clear > 0.9) return;
    const [sx, sz] = field.slope(px, pz, 3);
    const steep = Math.hypot(sx, sz) || 1;
    const into = (velocity.x * sx + velocity.z * sz) / steep;
    const hold = clamp((0.9 - clear) / 0.9, 0, 1);
    if (into > 0) {
      if (hold >= 1 && into > 6) this.events.push('bump');
      velocity.x -= (sx / steep) * into * hold;
      velocity.z -= (sz / steep) * into * hold;
    }
    velocity.x -= (sx / steep) * hold * 5 * dt;
    velocity.z -= (sz / steep) * hold * 5 * dt;
  }

  /** Ride the swell, lean into turns, or lie on the sand. */
  settle(dt, sea, clock, turn, drive, ahead) {
    const { at, field, root } = this;
    const fx = Math.sin(this.heading);
    const fz = -Math.cos(this.heading);
    const top = (x, z) => {
      const ground = field.height(x, z);
      return Math.max(sea + waveHeight(x, z, clock, sea - ground) - 0.06, ground + 0.36);
    };
    const bow = top(at.x + fx * 2.6, at.z + fz * 2.6);
    const stern = top(at.x - fx * 2.6, at.z - fz * 2.6);
    const port = top(at.x + fz * 2.2, at.z - fx * 2.2);
    const starboard = top(at.x - fz * 1.2, at.z + fx * 1.2);
    const pace = clamp(ahead / BOAT.speed, 0, 1.4);
    const lift = pace * pace * 0.16;
    at.y = ease(at.y, (bow + stern) * 0.5 + lift, this.afloat ? 9 : 6, dt);
    this.pitch = ease(this.pitch, Math.atan2(bow - stern, 5.2) + pace * 0.085 + clamp(drive, 0, 1) * (1 - pace) * 0.04, 6, dt);
    this.lean = ease(this.lean, -this.spin * (0.12 + pace * 0.3), 4, dt);
    this.roll = ease(this.roll, Math.atan2(starboard - port, 3.4) * (this.afloat ? 0.7 : 1) + this.lean + Math.sin(clock * 0.9) * 0.018, 6, dt);
    root.position.copy(at);
    root.rotation.set(this.pitch, -this.heading, this.roll);
    const swing = 0.34 + turn * 0.32 + Math.sin(clock * 1.3) * 0.02;
    this.sail.rotation.y = ease(this.sail.rotation.y, this.afloat ? swing * (0.5 + pace * 0.5) : 0.12, 3, dt);
    this.belly.scale.x = ease(this.belly.scale.x, 0.28 + clamp(drive, 0, 1) * 0.5 + pace * 0.45 + Math.sin(clock * 6) * 0.03, 3, dt);
    root.updateMatrixWorld(true);
    this.ride.at.copy(HELM).applyMatrix4(root.matrixWorld);
    this.ride.lean = this.lean * 1.4;
  }

  /** Somewhere to stand within a few steps of the boat, or null when there is only deep water. */
  landing(sea) {
    const { at } = this;
    let best = null;
    for (let ring = 2; ring <= 4; ring += 1) {
      for (let i = 0; i < 16; i += 1) {
        const a = (i / 16) * Math.PI * 2;
        const x = at.x + Math.cos(a) * ring * 1.7;
        const z = at.z + Math.sin(a) * ring * 1.7;
        const y = this.footing.floor(x, z, sea + 3.4);
        if (y > sea - 0.9 && y < sea + 3.4 && (!best || y > best.y)) best = { x, y, z };
      }
      if (best) return best;
    }
    return null;
  }

  /** The nearest water deep enough to float in around a point, for when the keeper calls. */
  nearestWater(x, z, sea) {
    for (let r = 4; r <= 420; r += 5) {
      const spokes = Math.max(10, Math.round(r * 0.5));
      for (let i = 0; i < spokes; i += 1) {
        const a = (i / spokes) * Math.PI * 2;
        const px = x + Math.cos(a) * r;
        const pz = z + Math.sin(a) * r;
        if (Math.abs(px) > WORLD.shore || Math.abs(pz) > WORLD.shore) continue;
        if (sea - this.field.height(px, pz) > 1.7 && !this.footing.near(px, pz).some((s) => s.y1 > sea - 1 && Math.hypot(px - s.x, pz - s.z) < (s.r ?? Math.hypot(s.w, s.d)) + 4)) return { x: px, z: pz };
      }
    }
    return null;
  }
}
