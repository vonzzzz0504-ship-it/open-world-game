// The camera: a little behind and above, far enough to read the land and close enough to feel it. It
// drifts round behind you when you leave it alone, leans out with speed, and looks up at the moon
// while she is being hauled.
import * as THREE from '../../vendor/three.module.min.js';
import { CAMERA } from '../config.js';
import { clamp, ease, turnTo } from '../core/noise.js';
import { air } from '../render/air.js';
import { waveHeight } from '../world/ocean.js';

export class FollowCamera {
  constructor(camera, footing) {
    this.camera = camera;
    this.footing = footing;
    this.yaw = 0;
    this.pitch = 0.06;
    this.focus = new THREE.Vector3();
    this.wantFocus = new THREE.Vector3();
    this.back = new THREE.Vector3();
    this.spot = new THREE.Vector3();
    this.distance = CAMERA.foot.distance;
    this.height = CAMERA.foot.height;
    this.fov = CAMERA.foot.fov;
    this.near = 1;
    this.idle = 9;
    this.jolt = 0;
    this.roll = 0;
    this.aside = 0;
    this.shift = 0;
    this.over = 0;
    this.fresh = true;
  }

  /** Point `back` along the view, lifted by `over` when a hillside stands behind the traveller. */
  aim(over) {
    const pitch = Math.min(1.3, this.pitch + over);
    const flat = Math.cos(pitch);
    this.back.set(-Math.sin(this.yaw) * flat, Math.sin(pitch), Math.cos(this.yaw) * flat);
    this.spot.copy(this.focus).addScaledVector(this.back, this.distance);
    return this.footing.clearView(this.focus, this.spot);
  }

  /** Go over a slope rather than press up against the traveller's back; returns how clear the view is. */
  climbOver(dt, snap) {
    let want = 0;
    let clear = this.aim(0);
    for (let over = 0.12; clear < 0.95 && over < 0.62; over += 0.12) {
      const better = this.aim(over);
      if (better <= clear) continue;
      clear = better;
      want = over;
    }
    this.over = ease(this.over, want, 5 * snap, dt);
    return this.aim(this.over);
  }

  look(dx, dy) {
    if (!dx && !dy) return;
    this.yaw += dx;
    this.pitch = clamp(this.pitch + dy, -0.62, 1.15);
    this.idle = 0;
  }

  /** `view` is foot, boat or kite; `heading` where the traveller faces; `speed` 0..1 of their best. */
  update(dt, { at, view, heading, speed, strain, lean = 0, sea, clock }) {
    const kind = CAMERA[view];
    this.idle += dt;
    const settle = Math.min(dt, 0.05);
    if (this.idle > (view === 'foot' ? 1.6 : 0.8) && speed > 0.15 && strain < 0.2) {
      const pull = clamp((this.idle - 0.8) * 0.8, 0, 1) * (view === 'foot' ? 0.85 : 2.1) * speed;
      this.yaw += turnTo(this.yaw, heading) * (1 - Math.exp(-pull * settle));
      const rest = view === 'kite' ? 0.24 : view === 'boat' ? 0.1 : 0.09;
      this.pitch = ease(this.pitch, rest, 0.7 * speed, settle);
    }
    if (strain > 0.1 && this.idle > 0.7) {
      // Turn toward the moon, so she stands over the keeper who is moving her.
      this.yaw += turnTo(this.yaw, 0.1) * (1 - Math.exp(-1.5 * strain * settle));
      this.pitch = ease(this.pitch, 0.07, 1.4 * strain, settle);
    }
    const snap = this.fresh ? 1e6 : 1;
    this.distance = ease(this.distance, kind.distance * (1 + speed * 0.16 + strain * 0.1), 2.4 * snap, dt);
    this.height = ease(this.height, kind.height, 3 * snap, dt);
    this.fov = ease(this.fov, kind.fov + speed * 5, 2.6 * snap, dt);
    this.jolt = ease(this.jolt, 0, 7, dt);
    this.roll = ease(this.roll, lean * 0.22, 3, dt);

    // While the moon is hauled, stand off one shoulder so the rope is seen running up to her.
    this.aside = ease(this.aside, strain * kind.distance * 0.3 * this.near + this.shift, 2.2 * snap, dt);
    this.wantFocus.set(at.x + Math.cos(this.yaw) * this.aside, at.y + this.height, at.z + Math.sin(this.yaw) * this.aside);
    if (this.fresh || this.focus.distanceTo(this.wantFocus) > 40) this.focus.copy(this.wantFocus);
    this.focus.x = ease(this.focus.x, this.wantFocus.x, 16, dt);
    this.focus.z = ease(this.focus.z, this.wantFocus.z, 16, dt);
    this.focus.y = ease(this.focus.y, this.wantFocus.y, view === 'foot' ? 9 : 7, dt);

    const clear = this.climbOver(dt, snap);
    this.near = clear < this.near ? clear : ease(this.near, clear, 3, dt);
    this.spot.copy(this.focus).addScaledVector(this.back, this.distance * Math.max(this.near, 0.12));
    const ground = this.footing.field.height(this.spot.x, this.spot.z);
    const top = Math.max(ground + 0.7, sea + waveHeight(this.spot.x, this.spot.z, clock, sea - ground) + 0.75);
    if (this.spot.y < top) this.spot.y = top;

    const { camera } = this;
    camera.position.copy(this.spot);
    camera.position.y += Math.sin(clock * 47) * this.jolt * 0.22;
    camera.up.set(Math.sin(this.roll) * Math.cos(this.yaw), Math.cos(this.roll), Math.sin(this.roll) * Math.sin(this.yaw));
    // Aim a touch past the traveller, along the view, so the way ahead takes the larger share.
    const tx = this.focus.x + Math.sin(this.yaw) * 6;
    const tz = this.focus.z - Math.cos(this.yaw) * 6;
    const rise = this.focus.y + (this.pitch < 0 ? -this.pitch * 9 : 0) + 0.5 - camera.position.y;
    // Never look so high that the traveller drops out of the bottom of the frame.
    const reach = Math.hypot(tx - camera.position.x, tz - camera.position.z);
    const toBody = Math.atan2(at.y + 0.9 - camera.position.y, Math.hypot(at.x - camera.position.x, at.z - camera.position.z));
    const look = Math.min(Math.atan2(rise, reach) + strain * 0.2, toBody + THREE.MathUtils.degToRad(this.fov) * 0.28);
    camera.lookAt(tx, camera.position.y + Math.tan(look) * reach, tz);
    if (Math.abs(camera.fov - this.fov) > 0.02) {
      camera.fov = this.fov;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
    air.uEye.value.copy(camera.position);
    this.fresh = false;
  }
}
