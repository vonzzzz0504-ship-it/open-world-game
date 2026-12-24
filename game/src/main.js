// Moontow starts here: raise the stage, grow the world behind the title, then run the voyage.
import { Input } from './core/input.js';
import { loadVoyage } from './core/saveSlot.js';
import { Soundscape } from './audio/soundscape.js';
import { Game } from './game.js';
import { air } from './render/air.js';
import { Stage } from './render/stage.js';
import { setScene } from './shots.js';
import { TitleSheet } from './ui/titleSheet.js';
import { World } from './world/world.js';

const canvas = document.getElementById('stage');
const sheet = new TitleSheet();
const shot = new URLSearchParams(window.location.search).get('shot');

async function boot() {
  const stage = new Stage(canvas);
  const input = new Input(canvas);
  const sound = new Soundscape();
  const world = new World(stage);
  await world.grow((share, words) => sheet.loading(share, words));
  await document.fonts.ready;
  const game = new Game(world, input, sound);
  sheet.loading(0.95, 'Filling the sea');
  let mode = 'title';

  const play = () => {
    sheet.hide();
    game.hud.show(true);
    mode = 'play';
    input.active = true;
    input.release();
    input.settle();
    input.lock();
    sound.start();
  };
  const actions = {
    begin: () => { game.begin(); game.ended = finish; play(); },
    resume: () => { game.resume(loadVoyage()); game.ended = finish; play(); },
    carryOn: () => { if (game.finale) game.carryOn(); play(); },
    sound: () => sound.toggle(),
  };
  const rest = () => {
    if (mode !== 'play' || game.finale) return;
    mode = 'rest';
    input.active = false;
    input.release();
    input.unlock();
    if (game.table.open) game.table.show(false);
    game.hud.show(false);
    game.save();
    sheet.rest(actions);
  };
  function finish() {
    mode = 'ending';
    input.active = false;
    input.unlock();
    sheet.ending(actions, { played: game.played, found: game.quest.glass.found.size, all: game.quest.glass.spots.length });
  }

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Escape' && !event.repeat) {
      if (mode === 'rest') play();
      else if (game.table.open) game.openChart(false);
      else rest();
    }
    if (event.code === 'KeyN' && !event.repeat) sound.toggle();
  });
  // Leaving pointer lock with Escape never reaches the page as a key, so watch the lock itself.
  document.addEventListener('pointerlockchange', () => { if (!input.locked && !game.table.open) rest(); });
  window.addEventListener('blur', rest);

  if (shot) {
    await setScene(shot, { game, world, sheet, stage });
    window.moontowGame = game;
    window.moontowReady = true;
    return;
  }

  /** Behind the title the moon rises and sinks by itself, and the sea goes with her. */
  const idle = (dt) => {
    game.clock += dt;
    air.uTime.value = game.clock;
    game.line.level = -1 + Math.cos(game.clock * 0.16) * -5;
    game.line.apply();
    const { camera } = game.traveller;
    camera.shift = -2.4;
    camera.yaw = -0.12 + Math.sin(game.clock * 0.05) * 0.1;
    camera.pitch = -0.02;
    camera.idle = 0;
    const { boat, keeper } = game.traveller;
    boat.update(dt, null, game.line.level, game.clock);
    keeper.show(dt, game.clock, 0, 0);
    camera.update(dt, { at: keeper.at, view: 'foot', heading: 0, speed: 0, strain: 0, sea: game.line.level, clock: game.clock });
    game.quest.lamps.update(dt, game.line.level, game.clock, stage.camera.position);
    game.quest.people.update(dt, keeper.at, game.clock);
    game.quest.glass.update(game.clock, { x: 1e5, y: 0, z: 1e5 }, 0);
    world.update(dt, { eye: stage.camera.position, sea: game.line.level, clock: game.clock, boat: { x: 0, z: 0, speed: 0, heading: 0 } });
    stage.light(keeper.at);
  };

  game.settleIn();
  let last = performance.now();
  const frame = (now) => {
    const real = (now - last) / 1000;
    last = now;
    const dt = Math.min(0.05, Math.max(0.001, real));
    if (mode === 'play' || mode === 'ending') game.step(dt);
    else if (mode === 'title') idle(dt);
    input.settle();
    stage.render();
    if (mode === 'play' && real < 0.5) stage.watch(real);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  sheet.front(actions, loadVoyage());
  window.moontow = { game, play: actions.begin, stage };
}

boot().catch((error) => {
  sheet.loading(1, `Moontow could not start: ${error.message}`);
  console.error(error);
});
