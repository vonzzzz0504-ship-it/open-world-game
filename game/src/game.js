// One voyage: the traveller, the moon-line and the quest stepped together, with the HUD told about it.
import { TIDE } from './config.js';
import { saveVoyage } from './core/saveSlot.js';
import { Traveller } from './player/traveller.js';
import { Quest } from './quest/quest.js';
import { air } from './render/air.js';
import { MoonLine } from './tide/moonLine.js';
import { ChartTable } from './ui/chartTable.js';
import { Hud } from './ui/hud.js';

const STILL = { x: 0, y: 0, haul: 0, lookX: 0, lookY: 0 };
const KEYS = {
  foot: [['Q', 'Haul the moon down'], ['E', 'Let the moon climb'], ['Space', 'Jump, again for the kite'], ['C', 'Whistle for the boat'], ['M', 'Chart']],
  boat: [['Q', 'Haul the moon down'], ['E', 'Let the moon climb'], ['Space', 'Leap off with the kite'], ['F', 'Step ashore'], ['M', 'Chart']],
  kite: [['A D', 'Bank'], ['S', 'Slow to land'], ['Shift', 'Dive'], ['Space', 'Fold the kite']],
};

export class Game {
  constructor(world, input, sound) {
    this.world = world;
    this.input = input;
    this.sound = sound;
    this.clock = 0;
    this.played = 0;
    this.sinceSave = 0;
    this.line = new MoonLine();
    this.traveller = new Traveller(world, this.line, sound);
    this.quest = new Quest(world, sound);
    this.hud = new Hud(world.chart);
    this.table = new ChartTable(world.chart, { choose: (id) => this.choose(id), close: () => this.openChart(false) });
    this.finale = null;
    this.ended = null;
    world.chart.update(this.line.level, true);
  }

  begin() {
    this.line.level = TIDE.start;
    this.line.rate = 0;
    this.played = 0;
    this.finale = null;
    this.quest.begin();
    this.traveller.start();
    this.settleIn();
  }

  /** Take up a saved voyage where it was left. */
  resume(voyage) {
    this.begin();
    const { quest, traveller, line } = this;
    line.level = Math.min(TIDE.flood, Math.max(TIDE.ebb, voyage.sea));
    voyage.lamps.forEach((id) => { const lamp = quest.lamps.find(id); if (lamp) lamp.lit = true; });
    voyage.glass.forEach((id) => { if (quest.glass.spots[id]) { quest.glass.found.add(id); quest.glass.seen.add(id); } });
    quest.moored = Boolean(voyage.moored);
    quest.learned = true;
    this.played = Number(voyage.played) || 0;
    const [x, z] = [Number(voyage.at?.[0]), Number(voyage.at?.[1])];
    if (Number.isFinite(x) && Number.isFinite(z)) traveller.keeper.place(x, z, 0);
    const [bx, bz] = [Number(voyage.boat?.[0]), Number(voyage.boat?.[1])];
    if (Number.isFinite(bx) && Number.isFinite(bz)) traveller.boat.place(bx, bz, 0);
    quest.setTarget(quest.goalOf(voyage.target) ? voyage.target : 'candle');
    quest.dressGems();
    this.settleIn();
  }

  settleIn() {
    this.line.apply();
    this.traveller.update(0.001, STILL, this.clock, true);
    this.world.gather(this.world.stage.camera.position);
    this.world.chart.update(this.line.level, true);
  }

  save() {
    const { quest, traveller, line } = this;
    this.sinceSave = 0;
    saveVoyage({
      sea: line.level, lamps: quest.lamps.list.filter((lamp) => lamp.lit).map((lamp) => lamp.id), glass: [...quest.glass.found], target: quest.target, moored: quest.moored, played: this.played,
      at: [traveller.at.x, traveller.at.z], boat: [traveller.boat.at.x, traveller.boat.at.z],
    });
  }

  choose(id) {
    this.quest.setTarget(id);
    this.quest.plan(0, this.traveller.at, 0);
    this.quest.plan(0, this.traveller.at, 0);
    this.sound.play('paper');
    this.table.fillList(this.state());
  }

  openChart(on) {
    this.table.show(on);
    this.sound.play('paper');
    this.hud.show(!on);
    if (on) {
      this.input.unlock();
      this.table.fillList(this.state());
    } else this.input.lock();
  }

  step(dt) {
    const { input, traveller, quest, line, sound, world } = this;
    this.clock += dt;
    air.uTime.value = this.clock;
    if (this.finale) return this.stepFinale(dt);
    this.played += dt;
    const wish = input.read(dt);
    if (input.took('KeyM', 'Tab')) this.openChart(!this.table.open);
    const still = this.table.open;
    const gifts = quest.gifts();
    traveller.boat.gift = gifts.sail;
    traveller.keeper.gifts = gifts;
    line.gift = gifts.haul;

    if (!still && input.took('KeyC') && !traveller.aboard) traveller.whistle();
    traveller.update(dt, wish, this.clock, still);
    for (const event of line.events.splice(0)) {
      sound.play('stop');
      if (!this.reached?.[event]) {
        this.reached = { ...this.reached, [event]: true };
        this.hud.news(...(event === 'ebb' ? ['Dead ebb', 'She will come no lower. Every sand road is dry.'] : ['High flood', 'She will climb no higher. Sail where you like.']));
      }
    }

    const offer = quest.update(dt, { at: traveller.at, aboard: traveller.aboard, view: traveller.view, sea: line.level, tide: line.tide, clock: this.clock, eye: world.stage.camera.position, acting: wish.acting, still });
    this.prompt = offer ?? (traveller.canBoard ? { key: 'F', text: 'Go aboard', run: () => traveller.board() } : null);
    if (wish.act && !still) {
      if (this.prompt?.run) this.prompt.run();
      else if (traveller.aboard) traveller.stepAshore();
    }
    if (quest.said) {
      this.hud.speech(quest.said.name, quest.said.line, quest.said.more);
      quest.said = null;
    }
    for (const note of [...quest.notes.splice(0), ...traveller.notes.splice(0)]) this.hud.news(...note);

    this.sinceSave += dt;
    if (quest.changed || this.sinceSave > 6) this.save();
    quest.changed = false;
    this.refresh(dt);
    if (quest.moored && quest.tied >= 1) this.startFinale();
    return undefined;
  }

  /** Everything that follows the camera and the hour. */
  refresh(dt) {
    const { traveller, line, world, sound } = this;
    const { camera } = world.stage;
    const { boat } = traveller;
    world.update(dt, { eye: camera.position, sea: line.level, clock: this.clock, boat: { x: boat.at.x, z: boat.at.z, speed: traveller.aboard ? boat.speed : 0, heading: boat.heading } });
    world.stage.light(traveller.at);
    const speed = traveller.aboard ? boat.speed : traveller.keeper.velocity.length();
    const above = traveller.at.y - line.level;
    sound.update(dt, { tide: line.tide, speed, strain: line.strain, rate: line.rate, shore: Math.max(0.15, 1 - above / 45), clock: this.clock });
    const state = this.state();
    if (this.table.open) this.table.draw(state);
    else if (!this.finale) this.hud.update(dt, state);
  }

  state() {
    const { traveller, quest, line } = this;
    return {
      at: traveller.at, boat: traveller.boat.at, heading: traveller.heading, view: traveller.camera.yaw, sea: line.level, tide: line.tide, rate: line.rate, clock: this.clock,
      lamps: quest.lamps, glass: quest.glass, routes: quest.routes, routeKind: quest.routeKind ?? 'ebb', target: quest.target, coach: quest.coach, moored: quest.moored,
      prompt: this.prompt, keys: KEYS[traveller.view], still: this.still,
    };
  }

  startFinale() {
    this.quest.tied = 0;
    this.finale = { clock: 0, from: this.line.level };
    this.hud.show(false);
    this.save();
  }

  /** The camera walks once around the great hand while the last rope draws tight. */
  stepFinale(dt) {
    const { finale, line, traveller, quest, world } = this;
    finale.clock += dt;
    const t = Math.min(1, finale.clock / 15);
    const smooth = t * t * (3 - 2 * t);
    line.level = finale.from + (-1.2 - finale.from) * smooth;
    line.strain = 1;
    line.apply();
    air.uHaul.value = 0;
    const { look } = world.landmarks.built.hand;
    const { camera } = world.stage;
    // End due south of the hand and low, where the moon comes to rest on its fingertips.
    const angle = 1.15 * (1 - smooth);
    const far = 120 + smooth * 115;
    const cradle = 152 - 235 * Math.tan(Math.asin(air.uMoonDir.value.y));
    camera.position.set(look.x + Math.sin(angle) * far, 58 + (cradle - 58) * smooth, look.z + Math.cos(angle) * far);
    camera.up.set(0, 1, 0);
    // The hand slides to the right of the frame, clear of the closing words.
    camera.lookAt(look.x - 62 * smooth, 74 + smooth * 40, look.z);
    camera.fov = 54;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    air.uEye.value.copy(camera.position);
    traveller.keeper.show(dt, this.clock, 1, 0);
    traveller.keeper.figure.hand(traveller.hand);
    traveller.rope.update(traveller.hand, camera.position, 1, 1);
    traveller.boat.update(dt, null, line.level, this.clock);
    quest.lamps.update(dt, line.level, this.clock, camera.position);
    if (Math.random() < dt * 7) {
      const a = Math.random() * 6.28;
      const r = 30 + Math.random() * 60;
      world.spray.burst(look.x + Math.cos(a) * r, 14, look.z + Math.sin(a) * r, 1, { color: '#ffcf7d', size: 1.5, up: 7, spread: 1, fall: -0.4, life: 9, alpha: 1 });
    }
    this.refresh(dt);
    if (finale.clock > 15 && this.ended) {
      this.ended();
      this.ended = null;
    }
  }

  /** Leave the ending and go on sailing, looking back over the whole sea from the foot of the hand. */
  carryOn() {
    const { camera, keeper } = this.traveller;
    const { cleat } = this.quest;
    this.finale = null;
    this.line.strain = 0;
    keeper.place(cleat.x + 14.8, cleat.z - 4.8, Math.PI);
    keeper.at.y = cleat.y;
    camera.yaw = Math.PI;
    camera.pitch = 0.12;
    camera.fresh = true;
    this.quest.setTarget(null);
  }
}
