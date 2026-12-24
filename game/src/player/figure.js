// A person of Tetherholm: wide hat, oilskin coat, sash and scarf, jointed and posed by hand-written
// motion. The keeper you play and the villagers are all one of these in different colours.
import * as THREE from '../../vendor/three.module.min.js';
import { MeshKit, smoothPath } from '../core/meshKit.js';
import { ease } from '../core/noise.js';

export const KEEPER_COLORS = { coat: ['#17606e', '#2c8b92'], trim: '#fbe6bd', sash: '#e0574a', hat: ['#d99a3c', '#ffd98a'], band: '#e0574a', skin: '#c98a62', legs: '#4a3550', boots: '#6b3f36', hair: '#33223a', scarf: '#ff6a52' };

const joint = (parent, x, y, z) => {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  parent.add(group);
  return group;
};

export class Figure {
  constructor(material, colors = KEEPER_COLORS, { spool = false } = {}) {
    this.root = new THREE.Group();
    this.root.rotation.order = 'YXZ';
    this.hips = joint(this.root, 0, 0.86, 0);
    this.torso = joint(this.hips, 0, 0, 0);
    this.head = joint(this.torso, 0, 0.66, 0);
    this.arms = [-1, 1].map((side) => {
      const shoulder = joint(this.torso, side * 0.25, 0.54, 0);
      return { side, shoulder, elbow: joint(shoulder, 0, -0.29, 0) };
    });
    this.legs = [-1, 1].map((side) => {
      const hip = joint(this.hips, side * 0.12, 0, 0);
      return { side, hip, knee: joint(hip, 0, -0.42, 0) };
    });
    const dress = (parent, draw) => {
      const kit = new MeshKit(3);
      draw(kit);
      const mesh = kit.mesh(material);
      parent.add(mesh);
      return mesh;
    };

    dress(this.torso, (kit) => {
      const coat = [[0.33, -0.36], [0.285, -0.16], [0.215, 0.04], [0.235, 0.3], [0.25, 0.5], [0.15, 0.62], [0.05, 0.64]].map(([r, y]) => new THREE.Vector2(r, y));
      kit.add(new THREE.LatheGeometry(coat, 12), { size: [1, 1, 0.78], color: colors.coat, vary: 0.02 });
      kit.add(new THREE.TorusGeometry(0.33, 0.028, 5, 14).rotateX(Math.PI / 2), { at: [0, -0.35, 0], size: [1, 1, 0.78], color: colors.trim });
      kit.add(new THREE.CylinderGeometry(0.228, 0.232, 0.11, 12), { at: [0, 0.05, 0], size: [1, 1, 0.8], color: colors.sash });
      kit.box(0.05, 0.6, 0.03, { at: [0, 0.27, -0.185], color: colors.trim });
      kit.add(new THREE.TorusGeometry(0.15, 0.06, 6, 12).rotateX(Math.PI / 2), { at: [0, 0.62, 0], color: colors.scarf });
      if (spool) {
        kit.add(new THREE.CylinderGeometry(0.17, 0.17, 0.035, 12).rotateZ(Math.PI / 2), { at: [-0.17, 0.33, 0.29], color: '#d6a24e' });
        kit.add(new THREE.CylinderGeometry(0.17, 0.17, 0.035, 12).rotateZ(Math.PI / 2), { at: [0.17, 0.33, 0.29], color: '#d6a24e' });
        kit.add(new THREE.CylinderGeometry(0.115, 0.115, 0.31, 12).rotateZ(Math.PI / 2), { at: [0, 0.33, 0.29], color: '#fff0c2', glow: 1.1, vary: 0.1 });
        kit.box(0.46, 0.05, 0.05, { at: [0, 0.33, 0.29], color: '#8a5a44' });
      }
    });
    dress(this.head, (kit) => {
      kit.add(new THREE.IcosahedronGeometry(0.175, 2), { at: [0, 0.16, 0], size: [0.95, 1.06, 0.98], color: colors.skin, smooth: true, vary: 0 });
      kit.add(new THREE.IcosahedronGeometry(0.182, 2), { at: [0, 0.19, 0.035], size: [1, 1, 0.98], color: colors.hair, smooth: true, vary: 0 });
      kit.box(0.03, 0.045, 0.02, { at: [-0.065, 0.16, -0.17], color: '#2a1d30' }).box(0.03, 0.045, 0.02, { at: [0.065, 0.16, -0.17], color: '#2a1d30' });
      const brim = [[0.6, 0.2], [0.42, 0.285], [0.2, 0.41], [0.045, 0.5], [0, 0.52]].map(([r, y]) => new THREE.Vector2(r, y));
      kit.add(new THREE.LatheGeometry(brim, 18), { color: colors.hat, vary: 0.035 });
      kit.add(new THREE.LatheGeometry([...brim].reverse().map((p) => new THREE.Vector2(p.x, p.y - 0.02)), 18), { color: '#8f5a34', vary: 0.02 });
      kit.add(new THREE.CylinderGeometry(0.235, 0.275, 0.055, 18, 1, true), { at: [0, 0.385, 0], color: colors.band });
    });
    for (const { shoulder, elbow } of this.arms) {
      dress(shoulder, (kit) => kit.tube([[0, 0.02, 0], [0, -0.3, 0]], [0.088, 0.078], 7, { color: colors.coat[1] }));
      dress(elbow, (kit) => {
        kit.tube([[0, 0.02, 0], [0, -0.2, 0]], [0.076, 0.092], 7, { color: colors.coat[1] });
        kit.add(new THREE.CylinderGeometry(0.097, 0.097, 0.05, 8), { at: [0, -0.2, 0], color: colors.trim });
        kit.ball(0.066, 1, { at: [0, -0.28, 0], color: colors.skin, smooth: true });
      });
    }
    for (const { hip, knee } of this.legs) {
      dress(hip, (kit) => kit.tube([[0, 0.04, 0], [0, -0.44, 0]], [0.112, 0.09], 7, { color: colors.legs }));
      dress(knee, (kit) => {
        kit.tube([[0, 0.02, 0], [0, -0.2, 0]], [0.088, 0.075], 7, { color: colors.legs });
        kit.tube([[0, -0.14, 0], [0, -0.4, 0]], [0.1, 0.085], 7, { color: colors.boots });
        kit.box(0.15, 0.09, 0.28, { at: [0, -0.4, -0.05], color: colors.boots });
      });
    }
    this.phase = 0;
    this.blend = { torso: [0, 0, 0], head: [0, 0], arms: [[0, 0, 0], [0, 0, 0]], legs: [[0, 0], [0, 0]], lift: 0, tip: 0 };
  }

  /**
   * Pose for this moment. `mode` is foot, air, kite, swim, helm or sit; `speed` in m/s; `haul` 0..1
   * leans the whole body into the moon-line; `clock` drives breathing.
   */
  pose(dt, { mode, speed = 0, haul = 0, rise = 0, bank = 0, clock = 0 }) {
    const stride = Math.min(1, speed / 7);
    this.phase += dt * (mode === 'swim' ? 4.2 + speed * 0.5 : 2.6 + speed * 1.12);
    const s = Math.sin(this.phase);
    const c = Math.cos(this.phase);
    const run = Math.min(1, Math.max(0, (speed - 6) / 4));
    const breath = Math.sin(clock * 1.7);
    const want = { torso: [-0.05 - 0.2 * stride - 0.13 * run, s * 0.1 * stride, bank * 0.3], head: [0.04 + 0.16 * stride, 0], arms: [], legs: [], lift: Math.abs(c) * 0.075 * stride - 0.03 * stride, tip: 0 };
    [-1, 1].forEach((side, i) => {
      const swing = s * side;
      want.arms[i] = [-swing * (0.55 + 0.4 * run) * stride + 0.04 * breath, side * (0.13 + 0.08 * stride), 0.22 + (0.75 + run * 0.5) * stride];
      const forward = swing * (0.62 + 0.25 * run) * stride;
      const tuck = Math.max(0, -c * side) * (0.95 + 0.5 * run) * stride;
      want.legs[i] = [forward + tuck * 0.35, -0.06 - tuck - Math.max(0, -forward) * 0.4];
    });
    if (mode === 'air') {
      const up = rise > 0 ? 1 : 0;
      want.torso = [-0.14, 0, 0];
      want.arms = [[0.5 + up * 0.7, -0.75, 0.5], [0.5 + up * 0.7, 0.75, 0.5]];
      want.legs = [[0.75, -1.15], [-0.12, -0.55]];
      want.lift = 0;
    } else if (mode === 'kite') {
      want.torso = [-0.34, 0, bank * 0.5];
      want.head = [0.3, 0];
      want.arms = [[2.72, -0.36, 0.16], [2.72, 0.36, 0.16]];
      want.legs = [[-0.42 + 0.12 * s, -0.5], [-0.62 - 0.12 * s, -0.3]];
      want.lift = 0;
    } else if (mode === 'swim') {
      want.torso = [-1.05, 0, s * 0.12];
      want.head = [0.85, 0];
      want.arms = [[1.6 + s * 1.15, -0.35 - Math.max(0, c) * 0.4, 0.3], [1.6 - s * 1.15, 0.35 + Math.max(0, -c) * 0.4, 0.3]];
      want.legs = [[-0.25 + s * 0.42, -0.25], [-0.25 - s * 0.42, -0.25]];
      want.lift = 0;
    } else if (mode === 'helm') {
      want.torso = [-0.06 + breath * 0.015, 0, -bank * 0.6];
      want.head = [0.03, bank * 0.5];
      want.arms = [[0.55, -0.3, 0.75], [0.95 + bank * 0.4, 0.22, 0.45]];
      want.legs = [[0.26, -0.35], [-0.18, -0.12]];
      want.lift = -0.03;
    } else if (mode === 'sit') {
      want.torso = [-0.05 + breath * 0.02, 0, 0];
      want.arms = [[0.5, -0.15, 0.7], [0.5, 0.15, 0.7]];
      want.legs = [[1.45, -1.5], [1.35, -1.35]];
      want.lift = -0.42;
    }
    if (haul > 0 && mode !== 'kite' && mode !== 'swim') {
      const tug = Math.sin(clock * 5.2) * 0.12;
      const mix = (a, b) => a + (b - a) * haul;
      want.tip = mix(0, 0.4 + tug * 0.3);
      want.torso = [mix(want.torso[0], 0.12), mix(want.torso[1], 0.12), mix(want.torso[2], 0)];
      want.head = [mix(want.head[0], 0.2), 0];
      want.arms = [[mix(want.arms[0][0], 2.15 + tug), mix(want.arms[0][1], 0.2), mix(want.arms[0][2], 0.15 - tug)], [mix(want.arms[1][0], 1.95 - tug), mix(want.arms[1][1], -0.16), mix(want.arms[1][2], 0.4 + tug * 2)]];
      if (speed < 1) want.legs = [[mix(want.legs[0][0], 0.5), mix(want.legs[0][1], -0.2)], [mix(want.legs[1][0], -0.42), mix(want.legs[1][1], -0.5)]];
    }
    const k = mode === 'foot' && stride > 0.1 ? 22 : 11;
    const b = this.blend;
    const to = (list, target) => { for (let i = 0; i < target.length; i += 1) list[i] = ease(list[i], target[i], k, dt); };
    to(b.torso, want.torso);
    to(b.head, want.head);
    want.arms.forEach((arm, i) => to(b.arms[i], arm));
    want.legs.forEach((leg, i) => to(b.legs[i], leg));
    b.lift = ease(b.lift, want.lift, k, dt);
    b.tip = ease(b.tip, want.tip, 9, dt);
    this.apply();
  }

  apply() {
    const b = this.blend;
    this.hips.position.y = 0.86 + b.lift - Math.abs(b.tip) * 0.12;
    this.torso.rotation.set(b.torso[0], b.torso[1], b.torso[2]);
    this.head.rotation.set(b.head[0], b.head[1], 0);
    this.arms.forEach(({ shoulder, elbow }, i) => {
      shoulder.rotation.set(b.arms[i][0], 0, b.arms[i][1]);
      elbow.rotation.x = b.arms[i][2];
    });
    this.legs.forEach(({ hip, knee }, i) => {
      hip.rotation.x = b.legs[i][0];
      knee.rotation.x = b.legs[i][1];
    });
  }

  /** Where the right hand is in the world. */
  hand(out = new THREE.Vector3()) {
    return this.arms[1].elbow.localToWorld(out.set(0, -0.3, 0));
  }
}

/** The scarf: a ribbon of points that hang, trail and flap behind whoever wears it. */
export class Scarf {
  constructor(material, color = KEEPER_COLORS.scarf, links = 9) {
    this.points = Array.from({ length: links }, () => new THREE.Vector3());
    this.past = Array.from({ length: links }, () => new THREE.Vector3());
    const kit = new MeshKit(2);
    const rows = Array.from({ length: links }, (_, i) => [[-1, i, 0], [1, i, 0]]);
    kit.sheet(rows, { color: [color, '#ffb27d'], vary: 0, smooth: true });
    this.mesh = kit.mesh(material);
    this.mesh.frustumCulled = false;
    const at = this.mesh.geometry.attributes.position;
    this.rest = Array.from({ length: at.count }, (_, i) => [at.getX(i), Math.round(at.getY(i))]);
    this.fresh = true;
  }

  update(dt, neck, push, clock) {
    const { points, past } = this;
    if (this.fresh || points[0].distanceTo(neck) > 5) {
      points.forEach((p, i) => p.copy(neck).add(new THREE.Vector3(0.02 * i, -0.03 * i, 0.12 * i)));
      past.forEach((p, i) => p.copy(points[i]));
      this.fresh = false;
    }
    const gap = 0.165;
    points[0].copy(neck);
    const step = Math.min(dt, 0.033);
    for (let i = 1; i < points.length; i += 1) {
      const p = points[i];
      const vx = (p.x - past[i].x) * 0.93;
      const vy = (p.y - past[i].y) * 0.93;
      const vz = (p.z - past[i].z) * 0.93;
      past[i].copy(p);
      const flap = Math.sin(clock * 8 + i * 0.9) * 2.2;
      p.x += vx + (push.x + flap * push.z * 0.12) * step * step * 5;
      p.y += vy + (-5.5 + flap * 0.9 + push.y) * step * step;
      p.z += vz + (push.z - flap * push.x * 0.12) * step * step * 5;
    }
    for (let k = 0; k < 4; k += 1) {
      for (let i = 1; i < points.length; i += 1) {
        const a = points[i - 1];
        const b = points[i];
        const d = Math.max(0.0001, a.distanceTo(b));
        const pull = (d - gap) / d;
        if (i > 1) {
          a.lerp(b, pull * 0.5);
          b.lerp(a, pull * 0.5);
        } else b.lerp(a, pull);
      }
    }
    // However fast the wearer goes, the cloth never stretches.
    for (let i = 1; i < points.length; i += 1) {
      const d = points[i].distanceTo(points[i - 1]);
      if (d > gap) points[i].lerp(points[i - 1], (d - gap) / d);
    }
    const at = this.mesh.geometry.attributes.position;
    this.rest.forEach(([side, i], n) => {
      const p = points[i];
      const q = points[Math.min(points.length - 1, i + 1)];
      const o = points[Math.max(0, i - 1)];
      const dx = q.x - o.x;
      const dz = q.z - o.z;
      const size = Math.hypot(dx, dz) + 0.05;
      const half = 0.105 * (1 + i * 0.05) * side;
      at.setXYZ(n, p.x - (dz / size) * half * 0.55, p.y + half * 0.85, p.z + (dx / size) * half * 0.55);
    });
    at.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
  }
}

/** The kite: a moon-ray of coral silk on cane struts, held overhead by two short lines. */
export function buildKite(material) {
  const kit = new MeshKit(4);
  const spine = (t) => 1.25 - t * 2.5;
  const rows = Array.from({ length: 25 }, (_, k) => {
    const t = k / 24;
    const half = 2.35 * Math.sin(Math.min(1, t * 1.12 + 0.05) * Math.PI) ** 0.8 + 0.04;
    return Array.from({ length: 41 }, (__, i) => {
      const u = (i / 40) * 2 - 1;
      return [u * half, 0.55 * Math.cos(u * 1.5) - 0.12 + 0.1 * Math.sin(t * 3), spine(t) - Math.abs(u) * half * -0.3];
    });
  });
  kit.sheet(rows, {
    color: '#ef6a50',
    smooth: true,
    vary: 0,
    paint: (p, shade) => {
      const ring = Math.hypot(p.x, p.z + 0.1);
      if (ring < 0.58) shade.set('#fff0c8');
      else if (Math.abs(p.x) > 1.15 && Math.abs(p.x) < 1.6) shade.set('#fbe3b4');
    },
  });
  kit.tube(smoothPath([[-2.2, 0, 0.3], [-1.1, 0.4, 0.05], [0, 0.52, 0], [1.1, 0.4, 0.05], [2.2, 0, 0.3]], 12), 0.035, 5, { color: '#8a5a44' });
  kit.tube([[0, 0.5, -1.2], [0, 0.52, 0], [0, 0.5, 1.2]], 0.035, 5, { color: '#8a5a44' });
  for (const side of [-1, 1]) {
    kit.tube([[side * 0.16, -0.86, 0], [side * 1.1, 0.38, 0.05]], 0.014, 3, { color: '#fbe6bd' });
    kit.tube([[side * 0.16, -0.86, 0], [side * 0.05, 0.45, 0.9]], 0.014, 3, { color: '#fbe6bd' });
  }
  const mesh = kit.mesh(material);
  mesh.visible = false;
  return mesh;
}
