// The keeper you play: running, jumping, climbing onto things, swimming and flying a kite. Weight comes
// from acceleration and friction; nothing is ever set straight to full speed.
import * as THREE from '../../vendor/three.module.min.js';
import { FOOT, KITE, WORLD } from '../config.js';
import { clamp, ease, turnTo } from '../core/noise.js';
import { BLOWHOLES } from '../world/atlas.js';
import { waveHeight } from '../world/ocean.js';
import { Figure, KEEPER_COLORS, Scarf, buildKite } from './figure.js';

export class Keeper {
  constructor(footing, materials) {
    this.footing = footing;
    this.at = new THREE.Vector3();
    this.velocity = new THREE.Vector3();
    this.heading = 0;
    this.mode = 'foot';
    this.grounded = true;
    this.sinceGround = 0;
    this.jumpAsked = 9;
    this.climb = null;
    this.bank = 0;
    this.squash = 0;
    this.gifts = { jump: 1, sink: 1 };
    this.events = [];
    this.figure = new Figure(materials.stone, KEEPER_COLORS, { spool: true });
    this.scarf = new Scarf(materials.cloth);
    this.kite = buildKite(materials.cloth);
    this.figure.root.add(this.kite);
    this.kite.position.set(0, 2.85, -0.35);
    this.neck = new THREE.Vector3();
    this.push = new THREE.Vector3();
  }

  addTo(scene) {
    scene.add(this.figure.root, this.scarf.mesh);
  }

  place(x, z, heading = this.heading) {
    this.at.set(x, this.footing.floor(x, z, 1e9), z);
    this.velocity.set(0, 0, 0);
    this.heading = heading;
    this.mode = 'foot';
    this.climb = null;
    this.scarf.fresh = true;
  }

  get speed() {
    return Math.hypot(this.velocity.x, this.velocity.z);
  }

  /** `move` is the wished direction on the ground in the world, 0 to 1 long; `want` is the raw wish: y, run, jump, hold. */
  update(dt, move, want, sea, clock, haul) {
    if (want.jump) this.jumpAsked = 0;
    else this.jumpAsked += dt;
    if (this.climb) this.updateClimb(dt);
    else if (this.mode === 'kite') this.updateKite(dt, move, want, sea, clock);
    else this.updateFoot(dt, move, want, sea, clock, haul);
    const edge = WORLD.shore + 40;
    this.at.x = clamp(this.at.x, -edge, edge);
    this.at.z = clamp(this.at.z, -edge, edge);
  }

  updateFoot(dt, move, want, sea, clock, haul) {
    const { at, velocity, footing } = this;
    const ground = footing.field.height(at.x, at.z);
    const surface = sea + waveHeight(at.x, at.z, clock, sea - ground);
    const swimming = surface - FOOT.swimDepth > footing.floor(at.x, at.z, at.y + FOOT.step) && at.y < surface - FOOT.swimDepth + 0.12;
    if (swimming && this.mode !== 'swim' && velocity.y < -5) this.events.push('splash');
    this.mode = swimming ? 'swim' : 'foot';

    const wading = clamp((surface - at.y) / FOOT.swimDepth, 0, 1);
    let top = swimming ? FOOT.swim * (want.run ? 1.35 : 1) : (want.run ? FOOT.run : FOOT.walk) * (1 - wading * 0.45);
    if (haul > 0.2 && !swimming) top *= 0.55;
    const long = Math.hypot(move.x, move.z);
    const grip = this.grounded || swimming ? FOOT.accel * (swimming ? 0.4 : 1) : FOOT.airAccel;
    if (long > 0.01) {
      const tx = move.x * top;
      const tz = move.z * top;
      const dx = tx - velocity.x;
      const dz = tz - velocity.z;
      const gap = Math.hypot(dx, dz);
      const gain = Math.min(gap, grip * dt);
      if (gap > 0.0001) {
        velocity.x += (dx / gap) * gain;
        velocity.z += (dz / gap) * gain;
      }
      const before = this.heading;
      this.heading += turnTo(this.heading, Math.atan2(move.x, -move.z)) * (1 - Math.exp(-(swimming ? 5 : 11) * dt));
      this.bank = ease(this.bank, clamp(turnTo(before, this.heading) / Math.max(dt, 0.001), -3, 3) * 0.12 * (this.speed / FOOT.run), 8, dt);
    } else {
      const slow = Math.exp(-(this.grounded ? FOOT.friction : swimming ? 3 : 0.6) * dt);
      velocity.x *= slow;
      velocity.z *= slow;
      this.bank = ease(this.bank, 0, 8, dt);
    }

    this.sinceGround = this.grounded || swimming ? 0 : this.sinceGround + dt;
    if (this.jumpAsked < 0.14 && this.sinceGround < 0.13) {
      velocity.y = FOOT.jump * this.gifts.jump * (swimming ? 0.72 : 1);
      this.grounded = false;
      this.sinceGround = 1;
      this.jumpAsked = 9;
      this.events.push('jump');
    } else if (this.jumpAsked < 0.14 && !this.grounded && !swimming && this.clearance() > 1.6) {
      this.openKite();
      return;
    }

    this.stepSideways(dt, long > 0.1 ? move : null);
    if (this.climb) return;

    if (this.blowhole(sea)) {
      velocity.y = Math.max(velocity.y, Math.min(19, velocity.y + 70 * dt));
      this.grounded = false;
      if (this.jumpAsked < 0.3) this.openKite();
    }

    if (swimming && velocity.y <= 0.5) {
      const float = surface - FOOT.swimDepth;
      velocity.y = 0;
      at.y = ease(at.y, float, 7, dt);
      this.grounded = false;
      return;
    }
    velocity.y -= FOOT.gravity * dt * (velocity.y > 0 && want.hold ? 0.82 : 1.12);
    velocity.y = Math.max(velocity.y, -38);
    at.y += velocity.y * dt;
    this.settle(dt);
  }

  /** Land, or stay on the ground when it falls away gently. */
  settle(dt) {
    const { at, velocity, footing } = this;
    const reach = this.grounded ? 0.45 : 0;
    const floor = footing.floor(at.x, at.z, at.y + FOOT.step + Math.max(0, -velocity.y * dt));
    if (velocity.y <= 0.01 && at.y <= floor + reach) {
      if (!this.grounded) {
        this.squash = clamp(-velocity.y / 22, 0.1, 1);
        this.events.push(velocity.y < -9 ? 'land-hard' : 'land');
      }
      at.y = at.y < floor && this.grounded ? ease(at.y, floor, 26, dt) : floor;
      if (floor - at.y > 0.5) at.y = floor;
      velocity.y = 0;
      this.grounded = true;
      if (this.mode === 'kite') this.closeKite();
    } else this.grounded = false;
  }

  /** Move across the ground, sliding along walls and refusing cliffs; start a climb where one is low enough. */
  stepSideways(dt, move) {
    const { at, velocity, footing } = this;
    const run = Math.hypot(velocity.x, velocity.z) * dt;
    if (run < 0.00001) return;
    let nx = at.x + velocity.x * dt;
    let nz = at.z + velocity.z * dt;
    const here = footing.field.height(at.x, at.z);
    const there = footing.field.height(nx, nz);
    let blocked = false;
    if (there > at.y + 0.02 && (there - Math.max(here, at.y - 0.3)) / run > FOOT.maxClimb && footing.floor(nx, nz, at.y + FOOT.step) < there + 0.01) {
      const [sx, sz] = footing.field.slope(nx, nz, 1.2);
      const steep = Math.hypot(sx, sz) || 1;
      const into = (velocity.x * sx + velocity.z * sz) / steep;
      if (into > 0) {
        velocity.x -= (sx / steep) * into;
        velocity.z -= (sz / steep) * into;
        nx = at.x + velocity.x * dt;
        nz = at.z + velocity.z * dt;
        blocked = true;
        if (footing.field.height(nx, nz) > at.y + FOOT.step) { nx = at.x; nz = at.z; }
      }
    }
    at.x = nx;
    at.z = nz;
    if (footing.pushOut(at, FOOT.radius, at.y + FOOT.step, at.y + FOOT.height)) blocked = true;
    if (blocked && move && this.velocity.y < 6) this.tryClimb(move);
  }

  tryClimb(move) {
    const { at, footing } = this;
    const long = Math.hypot(move.x, move.z);
    const x = at.x + (move.x / long) * 0.95;
    const z = at.z + (move.z / long) * 0.95;
    const reach = FOOT.mantle + (this.mode === 'swim' ? 1 : 0);
    const top = footing.floor(x, z, at.y + reach);
    if (top < at.y + FOOT.step * 0.9 || top > at.y + reach) return;
    if (footing.floor(x, z, 1e9) > top + 0.1 && footing.floor(x, z, top + FOOT.height) > top + 0.1) return;
    this.climb = { from: at.clone(), to: new THREE.Vector3(x, top, z), t: 0, long: 0.2 + (top - at.y) * 0.13 };
    this.velocity.multiplyScalar(0.3);
    this.events.push('climb');
  }

  updateClimb(dt) {
    const { climb, at } = this;
    climb.t = Math.min(1, climb.t + dt / climb.long);
    const up = Math.min(1, climb.t * 1.5);
    const over = Math.max(0, (climb.t - 0.4) / 0.6);
    at.set(climb.from.x + (climb.to.x - climb.from.x) * over, climb.from.y + (climb.to.y - climb.from.y) * up, climb.from.z + (climb.to.z - climb.from.z) * over);
    if (climb.t >= 1) {
      this.climb = null;
      this.velocity.y = 0;
      this.grounded = true;
      this.mode = 'foot';
    }
  }

  clearance() {
    return this.at.y - this.footing.floor(this.at.x, this.at.z, this.at.y + 0.1);
  }

  openKite() {
    this.mode = 'kite';
    this.jumpAsked = 9;
    this.grounded = false;
    this.velocity.y = Math.max(this.velocity.y, 1.5);
    this.events.push('kite');
  }

  closeKite() {
    this.mode = 'foot';
    this.jumpAsked = 9;
    this.events.push('fold');
  }

  /** The blowhole under or around the keeper, if the sea is high enough for it to breathe. */
  blowhole(sea, wide = 1) {
    const { at } = this;
    const hole = BLOWHOLES.find((h) => sea > h.opens && Math.hypot(at.x - h.x, at.z - h.z) < h.r * wide);
    return hole && at.y < this.footing.field.height(hole.x, hole.z) + KITE.liftCeiling * hole.strength ? hole : null;
  }

  updateKite(dt, move, want, sea, clock) {
    const { at, velocity, footing } = this;
    if (this.jumpAsked < 0.05) {
      this.closeKite();
      return;
    }
    const long = Math.hypot(move.x, move.z);
    let turn = 0;
    // Pulling back lifts the nose: a slow, sinking stall for landing on small things.
    const flare = want.y < 0 ? 1 : 0;
    if (long > 0.05 && !flare) turn = clamp(turnTo(this.heading, Math.atan2(move.x, -move.z)), -1, 1);
    this.heading += turn * KITE.turn * dt;
    this.bank = ease(this.bank, -turn * 0.75, 5, dt);
    const dive = want.run ? 1 : 0;
    const speed = KITE.speed * (long > 0.05 || dive ? 1 : 0.72) * (1 + dive * 0.55) * (1 - flare * 0.72);
    const fx = Math.sin(this.heading);
    const fz = -Math.cos(this.heading);
    const lift = this.blowhole(sea, long < 0.05 ? 1.9 : 1);
    if (lift && long < 0.05 && !dive) {
      // Hands off the lines inside a plume and it holds you over its middle while you climb.
      velocity.x = ease(velocity.x, (lift.x - at.x) * 1.3, 3.4, dt);
      velocity.z = ease(velocity.z, (lift.z - at.z) * 1.3, 3.4, dt);
    } else {
      velocity.x = ease(velocity.x, fx * speed, 1.9, dt);
      velocity.z = ease(velocity.z, fz * speed, 1.9, dt);
    }
    const sink = -KITE.sink * this.gifts.sink * (1 + dive * 2.6) * (1 + Math.abs(turn) * 0.35) * (1 + flare * 0.5);
    velocity.y = ease(velocity.y, lift ? KITE.lift * lift.strength : sink, lift ? 3.2 : 2.4, dt);
    const nx = at.x + velocity.x * dt;
    const nz = at.z + velocity.z * dt;
    if (footing.field.height(nx, nz) > at.y + 1.2) {
      velocity.x *= -0.2;
      velocity.z *= -0.2;
      this.closeKite();
    } else {
      at.x = nx;
      at.z = nz;
    }
    if (footing.pushOut(at, FOOT.radius + 0.2, at.y + 0.4, at.y + FOOT.height)) {
      velocity.x *= 0.6;
      velocity.z *= 0.6;
    }
    at.y += velocity.y * dt;
    const surface = sea + waveHeight(at.x, at.z, clock, sea - footing.field.height(at.x, at.z));
    if (at.y < surface - 0.4) {
      this.closeKite();
      this.events.push('splash');
      return;
    }
    this.settle(dt);
  }

  /** Dress the figure for this frame. `ride` places it on the boat instead of on its own feet. */
  show(dt, clock, haul, moonHeading, ride = null) {
    const { root } = this.figure;
    this.squash = ease(this.squash, 0, 7, dt);
    let mode = this.mode;
    if (ride) {
      root.position.copy(ride.at);
      root.quaternion.copy(ride.turn);
      mode = 'helm';
    } else {
      const hauling = haul > 0.05 && this.speed < 1.2 && mode === 'foot';
      this.facing = hauling ? this.facing + turnTo(this.facing, moonHeading + 0.6) * (1 - Math.exp(-8 * dt)) : this.heading;
      if (hauling) this.heading = this.facing;
      root.position.copy(this.at);
      root.rotation.set(0, -this.facing, mode === 'kite' ? this.bank * 0.6 : 0);
      if (mode === 'foot' && !this.grounded && this.sinceGround > 0.05) mode = 'air';
      if (this.climb) mode = 'air';
    }
    root.scale.set(1 + this.squash * 0.12, 1 - this.squash * 0.2, 1 + this.squash * 0.12);
    this.figure.pose(dt, { mode, speed: ride ? 0 : this.speed, haul, rise: this.velocity.y, bank: ride ? ride.lean : this.bank, clock });
    // Hauling is done with the whole body: heels in, and lean back from the feet up.
    if (!ride && this.mode === 'foot') root.rotation.x = this.figure.blend.tip;
    const open = this.mode === 'kite' && !ride;
    const size = ease(this.kite.visible ? this.kite.scale.x : 0.05, open ? 1 : 0, 12, dt);
    this.kite.visible = size > 0.06;
    this.kite.scale.setScalar(Math.max(size, 0.01));
    this.kite.rotation.set(-0.12 + Math.sin(clock * 3.1) * 0.03, 0, Math.sin(clock * 2.3) * 0.05);
    root.updateMatrixWorld(true);
    this.figure.torso.localToWorld(this.neck.set(0, 0.62, 0.14));
    const vx = ride ? ride.velocity.x : this.velocity.x;
    const vz = ride ? ride.velocity.z : this.velocity.z;
    this.push.set(-vx * 1.5 + 2.2, 1.5, -vz * 1.5 + 1.2);
    this.scarf.update(dt, this.neck, this.push, clock);
  }

  facing = 0;
}
