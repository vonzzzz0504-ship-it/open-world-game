// A voyage without a screen: the game's own traveller, tide and quest, wired to stand-ins for the
// window, plus a small helmsman that presses the same keys a player would.
import * as THREE from '../game/vendor/three.module.min.js';
import { FOOT, TIDE } from '../game/src/config.js';
import { turnTo } from '../game/src/core/noise.js';
import { raiseLandmarks } from '../game/src/landmarks/raiseLandmarks.js';
import { Traveller } from '../game/src/player/traveller.js';
import { Quest } from '../game/src/quest/quest.js';
import { MoonLine } from '../game/src/tide/moonLine.js';
import { Footing } from '../game/src/world/footing.js';
import { Heightfield } from '../game/src/world/heightfield.js';

const STEP = 1 / 60;
const NOTHING = { x: 0, y: 0, run: false, jump: false, hold: false, act: false, acting: false, haul: 0, lookX: 0, lookY: 0 };

export class HeadlessVoyage {
  constructor() {
    const field = new Heightfield();
    field.growRows(0, field.side);
    const footing = new Footing(field);
    const silent = { play() {} };
    this.world = {
      field, footing, scene: new THREE.Scene(), stage: { camera: new THREE.PerspectiveCamera() }, spray: { burst() {}, foam: () => 0xffffff },
      landmarks: raiseLandmarks(field, footing),
    };
    this.line = new MoonLine();
    this.traveller = new Traveller(this.world, this.line, silent);
    this.quest = new Quest(this.world, silent);
    this.clock = 0;
    this.offer = null;
  }

  get at() {
    return this.traveller.at;
  }

  /** One frame with the given keys held. */
  frame(wish = {}) {
    const { traveller, quest, line } = this;
    const full = { ...NOTHING, ...wish };
    this.clock += STEP;
    const gifts = quest.gifts();
    traveller.boat.gift = gifts.sail;
    traveller.keeper.gifts = gifts;
    line.gift = gifts.haul;
    traveller.camera.idle = 0;
    traveller.update(STEP, full, this.clock);
    line.events.length = 0;
    this.offer = quest.update(STEP, { at: traveller.at, aboard: traveller.aboard, view: traveller.view, sea: line.level, tide: line.tide, clock: this.clock, eye: this.world.stage.camera.position, acting: full.acting });
    if (full.act) {
      if (this.offer?.run) this.offer.run();
      else if (traveller.aboard) traveller.stepAshore();
      else if (traveller.canBoard) traveller.board();
    }
  }

  wait(seconds, wish) {
    for (let t = 0; t < seconds; t += STEP) this.frame(wish);
  }

  haulTo(level) {
    for (let t = 0; t < 40 && Math.abs(this.line.level - level) > 0.15; t += STEP) this.frame({ haul: Math.sign(level - this.line.level) });
    this.wait(1);
  }

  face(x, z) {
    this.traveller.camera.yaw = Math.atan2(x - this.at.x, this.at.z - z);
  }

  /** Walk, swim or fly straight at a point. Jumps when something stops it. */
  goTo(x, z, { reach = 1, seconds = 30, run = true, until = null } = {}) {
    let stuck = 0;
    for (let t = 0; t < seconds; t += STEP) {
      if (until?.() || Math.hypot(x - this.at.x, z - this.at.z) < reach) return true;
      this.face(x, z);
      const jump = stuck > 0.35;
      this.frame({ y: 1, run: run && this.traveller.view === 'foot', jump, hold: jump });
      stuck = this.traveller.keeper.speed < 0.8 ? stuck + STEP : 0;
      if (jump) stuck = 0;
    }
    return false;
  }

  /** Follow the quest's own route on foot. */
  walkRoute(id, { reach = 3 } = {}) {
    const goal = this.quest.goalOf(id);
    const route = this.quest.planner.find('ebb', this.at, goal);
    for (const p of route.points.slice(2)) {
      if (Math.hypot(goal.x - this.at.x, goal.z - this.at.z) < 24) break;
      this.goTo(p.x, p.z, { reach, seconds: 12 });
    }
    return Math.hypot(goal.x - this.at.x, goal.z - this.at.z);
  }

  /** Follow the quest's flood route under sail, steering with the tiller. */
  sailRoute(id, reach = 34) {
    const goal = this.quest.goalOf(id);
    const { boat } = this.traveller;
    const { points } = this.quest.planner.find('flood', this.at, goal);
    let next = 0;
    let still = 0;
    for (let t = 0; t < 240; t += STEP) {
      if (Math.hypot(goal.x - boat.at.x, goal.z - boat.at.z) < reach) break;
      while (next < points.length - 1 && Math.hypot(points[next].x - boat.at.x, points[next].z - boat.at.z) < 16) next += 1;
      const p = points[next];
      const off = turnTo(boat.heading, Math.atan2(p.x - boat.at.x, boat.at.z - p.z));
      const backing = still > 0.8;
      if (backing && Math.hypot(goal.x - boat.at.x, goal.z - boat.at.z) < 170) break;
      this.frame(backing ? { x: 0.6, y: -1 } : { x: Math.max(-1, Math.min(1, off * 2)), y: Math.abs(off) > 1.4 ? 0.3 : 1 });
      if (!boat.afloat && this.line.level > 5) break;
      still = boat.speed < 0.6 ? still + STEP : 0;
      if (backing && boat.speed > 0.6) this.wait(1.2, { x: 0.6, y: -1 });
    }
    return Math.hypot(goal.x - boat.at.x, goal.z - boat.at.z);
  }

  /** Climb to a spot: by the stairs if they lead there, otherwise pulling up over ledges. */
  climbTo(goal) {
    return this.climbBy(goal, FOOT.step - 0.05) || this.climbBy(goal, FOOT.mantle - 0.1);
  }

  /** Search a way over steps no higher than `rise`, then walk it. */
  climbBy(goal, rise, half = 46, cell = 0.8) {
    const { footing } = this.world;
    const side = Math.ceil((half * 2) / cell);
    const [ox, oz] = [goal.x - half, goal.z - half];
    const key = (i, j, y) => `${i},${j},${Math.round(y * 2)}`;
    const start = { i: Math.floor((this.at.x - ox) / cell), j: Math.floor((this.at.z - oz) / cell), y: this.at.y, from: null };
    const seen = new Set([key(start.i, start.j, start.y)]);
    let ring = [start];
    let end = null;
    while (ring.length && !end) {
      const wider = [];
      for (const node of ring) {
        const x = ox + (node.i + 0.5) * cell;
        const z = oz + (node.j + 0.5) * cell;
        if (Math.hypot(x - goal.x, z - goal.z) < 1.6 && Math.abs(node.y - goal.y) < 1.2) {
          end = node;
          break;
        }
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const i = node.i + di;
          const j = node.j + dj;
          if (i < 0 || j < 0 || i >= side || j >= side) continue;
          const y = footing.floor(ox + (i + 0.5) * cell, oz + (j + 0.5) * cell, node.y + rise);
          if (y < node.y - 3 || seen.has(key(i, j, y))) continue;
          const body = { x: ox + (i + 0.5) * cell, z: oz + (j + 0.5) * cell };
          if (footing.pushOut(body, 0.1, y + 0.3, y + FOOT.height)) continue;
          seen.add(key(i, j, y));
          wider.push({ i, j, y, from: node });
        }
      }
      ring = wider;
    }
    if (!end) return false;
    const path = [];
    for (let node = end; node; node = node.from) path.push([ox + (node.i + 0.5) * cell, oz + (node.j + 0.5) * cell]);
    path.reverse();
    for (const [x, z] of path) this.goTo(x, z, { reach: 0.75, seconds: 4, run: false });
    return Math.hypot(this.at.x - goal.x, this.at.z - goal.z) < 4 && Math.abs(this.at.y - goal.y) < 3;
  }

  /** Whistle, wade out and climb aboard. */
  takeBoat() {
    const { traveller } = this;
    traveller.whistle();
    this.goTo(traveller.boat.at.x, traveller.boat.at.z, { reach: 4, seconds: 60 });
    this.frame({ act: true });
    return traveller.aboard;
  }

  /** Press F at a lamp and report whether it caught. */
  light(id) {
    this.frame();
    this.frame({ act: true });
    return this.quest.lamps.find(id).lit;
  }
}

export { TIDE };
