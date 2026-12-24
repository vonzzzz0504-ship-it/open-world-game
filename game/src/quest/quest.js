// What there is to do: which lamps are lit, where you are headed and both ways to get there, what the
// person or lamp in front of you offers, and the last rope at the Mooring.
import { GIFTS } from '../config.js';
import { placeById } from '../world/atlas.js';
import { Lamps } from './lamps.js';
import { People } from './people.js';
import { RoutePlanner } from './routePlanner.js';
import { SeaGlass } from './seaGlass.js';
import { ALL_LIT, LAMP_LINES } from './story.js';
import { Trail } from './trail.js';

const TIE_SECONDS = 3.2;
const LOST = 55;

export class Quest {
  constructor(world, sound) {
    const { footing, landmarks, scene, field } = world;
    this.world = world;
    this.sound = sound;
    this.lamps = new Lamps(landmarks.built, footing, landmarks.materials.bronze);
    this.people = new People(footing, landmarks.materials.stone);
    this.glass = new SeaGlass(footing);
    this.planner = new RoutePlanner(field);
    this.trail = new Trail(footing);
    this.gems = landmarks.built.hand.gems;
    this.cleat = landmarks.built.hand.cleat;
    scene.add(this.lamps.group, this.people.group, this.glass.mesh, this.trail.mesh);
    this.notes = [];
    this.begin();
  }

  begin() {
    this.lamps.list.forEach((lamp) => { lamp.lit = false; });
    this.glass.found.clear();
    this.glass.seen.clear();
    this.moored = false;
    this.tied = 0;
    this.learned = false;
    this.setTarget('candle');
    this.dressGems();
  }

  setTarget(id) {
    this.target = id;
    this.routes = { ebb: null, flood: null };
    this.wanted = ['ebb', 'flood'];
    this.rest = 0;
  }

  /** The spot to walk to for a place: its lamp, or the cleat at the Mooring. */
  goalOf(id) {
    return this.lamps.find(id) ?? (id === 'hand' ? this.cleat : placeById(id));
  }

  /** Read one route a frame, and read again when the traveller has wandered well off it. */
  plan(dt, at, off) {
    this.rest -= dt;
    if (off > LOST && this.rest <= 0 && !this.wanted.length) this.wanted = ['ebb', 'flood'];
    const kind = this.wanted.shift();
    if (!kind || !this.target) return;
    this.routes = { ...this.routes, [kind]: this.planner.find(kind, at, this.goalOf(this.target)) };
    this.rest = 2.5;
  }

  /** What the F key would do here, or null: { key, text, run?, hold? }. */
  offer(at, aboard) {
    const lamp = this.lamps.within(at, aboard ? 7 : 3.8);
    if (lamp && !lamp.lit) return { key: 'F', text: `Light the lamp at ${lamp.place.name}`, run: () => this.light(lamp) };
    if (aboard) return null;
    const person = this.people.within(at);
    if (person) return { key: 'F', text: `Talk to ${person.name.split(',')[0]}`, run: () => this.talk(person) };
    const { cleat } = this;
    if (!this.moored && Math.hypot(cleat.x - at.x, cleat.z - at.z) < 5.5 && Math.abs(cleat.y - at.y) < 4) {
      if (this.lamps.litCount === 6) return { key: 'F', text: 'Hold to tie the moon', hold: true, held: this.tied };
      return { key: '\u2026', text: `The rope will not hold yet: ${this.lamps.litCount} of 6 lamps lit` };
    }
    return null;
  }

  light(lamp) {
    this.lamps.light(lamp);
    this.sound.play('lamp');
    this.notes.push(LAMP_LINES[lamp.id]);
    this.world.spray.burst(lamp.x, lamp.y + 2, lamp.z, 60, { color: '#ffd58a', size: 0.22, spread: 4, up: 7, fall: 5, life: 1.6 });
    this.dressGems();
    if (this.lamps.litCount === 6) {
      this.notes.push(ALL_LIT);
      this.setTarget('hand');
    } else {
      // The next nearest dark lamp is only a suggestion; the chart can overrule it.
      const next = this.lamps.list.filter((other) => !other.lit).sort((a, b) => Math.hypot(a.x - lamp.x, a.z - lamp.z) - Math.hypot(b.x - lamp.x, b.z - lamp.z))[0];
      this.setTarget(next.id);
    }
    this.changed = true;
  }

  talk(person) {
    this.said = this.people.speak(person);
    this.sound.play('talk');
  }

  /** One gem on the great hand wakes for each lamp. */
  dressGems() {
    const lit = this.lamps?.litCount ?? 0;
    this.gems.forEach((gem, i) => gem.material.color.setRGB(...(i < lit ? [2.8, 1.8, 0.7] : [0.08, 0.09, 0.16])));
  }

  /** What the gifts earned so far are worth. */
  gifts() {
    const n = GIFTS.filter((gift) => this.glass.found.size >= gift.at).length;
    return { sail: 1 + (n >= 1 ? 0.18 : 0) + (n >= 5 ? 0.22 : 0), sink: n >= 6 ? 0.4 : n >= 2 ? 0.72 : 1, haul: n >= 3 ? 1.45 : 1, jump: n >= 4 ? 1.22 : 1 };
  }

  update(dt, { at, aboard, view, sea, tide, clock, eye, acting, still }) {
    this.lamps.update(dt, sea, clock, eye);
    this.people.update(dt, at, clock);
    const shard = still ? null : this.glass.update(clock, at, view === 'foot' ? 2.8 : 6);
    if (shard) {
      const found = this.glass.found.size;
      const gift = GIFTS.find((g) => g.at === found);
      this.sound.play(gift ? 'gift' : 'glass');
      this.world.spray.burst(shard.x, shard.y, shard.z, 26, { color: '#9ff5e2', size: 0.2, spread: 3.4, up: 4, fall: 5, life: 0.9 });
      this.notes.push(gift ? [gift.name, gift.text] : ['Sea-glass', `${found} of ${this.glass.spots.length}`]);
      this.changed = true;
    }
    this.routeKind = tide < 0.5 ? 'ebb' : 'flood';
    const goal = this.goalOf(this.target);
    const near = goal && Math.hypot(goal.x - at.x, goal.z - at.z) < 26;
    const off = this.trail.update(dt, this.routes[this.routeKind], at, sea, clock, !near && view !== 'kite');
    this.plan(dt, at, near ? 0 : off);
    if (!this.learned && sea < -3.4) this.learned = true;

    const offer = this.offer(at, aboard);
    if (offer?.hold && acting) {
      this.tied = Math.min(1, this.tied + dt / TIE_SECONDS);
      if (this.tied >= 1) {
        this.moored = true;
        this.changed = true;
        this.sound.play('moor');
      }
    } else this.tied = Math.max(0, this.tied - dt * 1.5);
    return offer;
  }

  /** The first lesson, shown on the task slip until it has been learned. */
  get coach() {
    if (this.lamps.litCount > 0 || this.target !== 'candle') return null;
    if (!this.learned) return 'Hold Q, or the left mouse button, and haul the moon down until the sand road shows.';
    return 'The road is dry. Follow the orange arrows, then climb the stair around the tower.';
  }
}
