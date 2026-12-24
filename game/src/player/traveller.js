// The traveller is whoever you are right now: Ilo on foot, on the wing or at the helm. This is where
// getting aboard, leaping off, whistling for the boat and leaning on the moon-rope are decided.
import * as THREE from '../../vendor/three.module.min.js';
import { BOAT, FOOT, KITE } from '../config.js';
import { Footprints } from '../effects/footprints.js';
import { Wake } from '../effects/wake.js';
import { MoonRope } from '../tide/moonRope.js';
import { BERTH, START } from '../world/atlas.js';
import { Boat } from './boat.js';
import { FollowCamera } from './followCamera.js';
import { Keeper } from './keeper.js';

const BOARDING = 6.2;

export class Traveller {
  constructor(world, line, sound) {
    this.world = world;
    this.line = line;
    this.sound = sound;
    this.keeper = new Keeper(world.footing, world.landmarks.materials);
    this.boat = new Boat(world.field, world.footing, world.landmarks.materials);
    this.camera = new FollowCamera(world.stage.camera, world.footing);
    this.wake = new Wake();
    this.prints = new Footprints();
    this.rope = new MoonRope('#fff0c4', 0.07);
    this.aboard = false;
    this.lastStep = 0;
    this.hand = new THREE.Vector3();
    this.move = { x: 0, z: 0 };
    this.notes = [];
    this.keeper.addTo(world.scene);
    world.scene.add(this.boat.root, this.wake.mesh, this.prints.mesh, this.rope.mesh);
    this.start();
  }

  start() {
    this.aboard = false;
    this.keeper.place(START.x, START.z, START.heading);
    this.boat.place(BERTH.x, BERTH.z, BERTH.heading);
    this.camera.yaw = START.heading;
    this.camera.pitch = 0.05;
    this.camera.shift = 0;
    this.camera.fresh = true;
  }

  get at() {
    return this.aboard ? this.boat.at : this.keeper.at;
  }

  get heading() {
    return this.aboard ? this.boat.heading : this.keeper.heading;
  }

  get view() {
    return this.aboard ? 'boat' : this.keeper.mode === 'kite' ? 'kite' : 'foot';
  }

  /** How fast, as a share of the best this way of travelling can do. */
  get pace() {
    if (this.aboard) return Math.min(1.2, this.boat.speed / BOAT.speed);
    return Math.min(1, this.keeper.speed / (this.keeper.mode === 'kite' ? KITE.speed : FOOT.run));
  }

  get canBoard() {
    return !this.aboard && this.keeper.mode !== 'kite' && Math.hypot(this.boat.at.x - this.keeper.at.x, this.boat.at.z - this.keeper.at.z) < BOARDING && Math.abs(this.boat.at.y - this.keeper.at.y) < 5;
  }

  board() {
    this.aboard = true;
    this.keeper.velocity.set(0, 0, 0);
    this.keeper.mode = 'foot';
    this.camera.idle = 9;
    this.sound.play('board');
  }

  stepAshore() {
    const { boat, keeper } = this;
    const sea = this.line.level;
    const spot = boat.landing(sea);
    this.aboard = false;
    if (spot) keeper.at.set(spot.x, spot.y + 0.1, spot.z);
    else keeper.at.set(boat.at.x + Math.cos(boat.heading) * 1.8, sea - 0.4, boat.at.z + Math.sin(boat.heading) * 1.8);
    keeper.velocity.set(0, 0, 0);
    keeper.heading = boat.heading;
    keeper.grounded = Boolean(spot);
    this.sound.play(spot ? 'board' : 'splash');
  }

  /** Spring off the deck: the mast throws you and the kite takes over. */
  leap() {
    const { boat, keeper } = this;
    this.aboard = false;
    keeper.at.copy(boat.ride.at);
    keeper.at.y += 2;
    keeper.heading = boat.heading;
    keeper.velocity.set(boat.velocity.x, 0, boat.velocity.z);
    keeper.openKite();
    keeper.velocity.y = 12 + boat.speed * 0.5;
    this.burst(boat.at.x, this.line.level, boat.at.z, 26, { up: 6, spread: 4 });
  }

  whistle() {
    const { keeper, boat } = this;
    this.sound.play('whistle');
    const sea = this.line.level;
    const spot = boat.nearestWater(keeper.at.x, keeper.at.z, sea);
    if (!spot) return this.notes.push(['No water near', 'Let the moon climb and whistle again.']);
    const far = Math.hypot(boat.at.x - keeper.at.x, boat.at.z - keeper.at.z);
    const away = Math.hypot(spot.x - keeper.at.x, spot.z - keeper.at.z);
    if (far < away + 6) return this.notes.push(['She is close by', `${Math.max(5, Math.round(far / 5) * 5)} metres away.`]);
    boat.place(spot.x, spot.z, Math.atan2(spot.x - keeper.at.x, keeper.at.z - spot.z) + Math.PI / 2);
    boat.at.y = sea;
    this.burst(spot.x, sea, spot.z, 40, { up: 6, spread: 5 });
    return this.notes.push(['The boat has come', away < 14 ? 'She is right beside you.' : `She lies ${Math.round(away / 5) * 5} metres off, on your small chart.`]);
  }

  burst(x, y, z, count, options) {
    const { spray } = this.world;
    spray.burst(x, y, z, count, { color: spray.foam(), ...options });
  }

  /** `wish` is what Input read; `still` freezes the body but lets the moon be hauled. */
  update(dt, wish, clock, still = false) {
    const { keeper, boat, camera, line } = this;
    const flying = !this.aboard && keeper.mode === 'kite';
    const haul = flying ? 0 : wish.haul;
    line.update(dt, haul);
    const sea = line.level;

    if (!still) camera.look(wish.lookX, wish.lookY);
    const { yaw } = camera;
    const long = Math.max(1, Math.hypot(wish.x, wish.y));
    this.move.x = still ? 0 : (Math.sin(yaw) * wish.y + Math.cos(yaw) * wish.x) / long;
    this.move.z = still ? 0 : (-Math.cos(yaw) * wish.y + Math.sin(yaw) * wish.x) / long;

    if (this.aboard) {
      if (!still && wish.jump) {
        if (boat.speed > 7) this.leap();
        else this.stepAshore();
      }
      boat.update(dt, still ? { turn: 0, drive: 0 } : { turn: wish.x, drive: wish.y }, sea, clock);
    } else {
      boat.update(dt, null, sea, clock);
      keeper.update(dt, this.move, still ? {} : wish, sea, clock, line.strain);
    }
    keeper.show(dt, clock, line.strain, 0, this.aboard ? boat.ride : null);

    this.react(sea, clock);
    this.wake.update(dt, boat.at.x + Math.sin(boat.heading) * 2.4, boat.at.z - Math.cos(boat.heading) * 2.4, boat.heading, boat.afloat ? Math.min(1, boat.speed / 15) : 0, sea, clock, this.world.field);
    camera.update(dt, { at: this.aboard ? boat.at : keeper.at, view: this.view, heading: this.heading, speed: this.pace, strain: line.strain, lean: this.aboard ? boat.lean : flying ? keeper.bank * 0.5 : 0, sea, clock });
    keeper.figure.hand(this.hand);
    this.rope.update(this.hand, camera.camera.position, line.strain, line.strain);
  }

  /** Turn what happened to the bodies into sound, spray and jolts. */
  react(sea, clock) {
    const { keeper, boat, camera, sound } = this;
    for (const event of keeper.events.splice(0)) {
      sound.play(event);
      if (event === 'splash') this.burst(keeper.at.x, sea, keeper.at.z, 34, { up: 6, spread: 3.4 });
      if (event === 'land-hard') camera.jolt = 1;
      if (event === 'land-hard' || event === 'land') this.world.spray.burst(keeper.at.x, keeper.at.y + 0.1, keeper.at.z, event === 'land' ? 5 : 16, { color: '#f0d9a8', size: 0.3, spread: 2.6, up: 1.4, fall: 3, life: 0.5, grow: 0.6, alpha: 0.6 });
    }
    for (const event of boat.events.splice(0)) {
      if (!this.aboard && event !== 'ground') continue;
      sound.play(event);
      if (event === 'bump') camera.jolt = 0.8;
      if (event === 'ground' && this.aboard) this.notes.push(['Aground', 'Let the moon climb (E) and the sea will lift her.']);
    }
    // Feet: one sound, a print and a little sand or water for each step.
    this.prints.update();
    const step = Math.floor(keeper.figure.phase / Math.PI);
    if (!this.aboard && keeper.mode === 'foot' && keeper.grounded && keeper.speed > 1.5 && step !== this.lastStep) {
      const wet = sea - keeper.at.y > 0.08;
      const sand = keeper.at.y < 1.5;
      sound.play(wet ? 'wade' : sand ? 'sand' : 'step');
      if (sand && !wet && keeper.at.y - this.world.field.height(keeper.at.x, keeper.at.z) < 0.1) this.prints.press(keeper.at.x, keeper.at.z, keeper.heading, this.world.field);
      if (wet) this.burst(keeper.at.x, sea, keeper.at.z, 5, { up: 2.4, spread: 1.6, size: 0.16, life: 0.5 });
      else if (keeper.speed > 7) this.world.spray.burst(keeper.at.x, keeper.at.y + 0.08, keeper.at.z, 2, { color: sand ? '#f4dcae' : '#d9cf96', size: 0.26, spread: 0.7, up: 0.8, fall: 1.5, life: 0.45, grow: 0.7, alpha: 0.5 });
    }
    this.lastStep = step;
    if (boat.afloat && boat.speed > 8 && Math.random() < boat.speed / 32) {
      const fx = Math.sin(boat.heading);
      const fz = -Math.cos(boat.heading);
      for (const side of [-1, 1]) this.burst(boat.at.x + fx * 2.7 - fz * side * 0.5, boat.at.y + 0.15, boat.at.z + fz * 2.7 + fx * side * 0.5, 2, { up: 1.2 + boat.speed * 0.13, spread: 0.8, size: 0.2, life: 0.6, vx: boat.velocity.x * 0.45 - fz * side * 2.6, vz: boat.velocity.z * 0.45 + fx * side * 2.6 });
    }
    this.clock = clock;
  }
}
