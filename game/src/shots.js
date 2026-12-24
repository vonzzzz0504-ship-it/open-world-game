// Scenes for the screenshots: `?shot=<name>` puts the running game into a moment worth showing, steps
// it for a few seconds with real wishes, and leaves the last frame standing.
const REST = { x: 0, y: 0, run: false, jump: false, hold: false, act: false, acting: false, haul: 0, lookX: 0, lookY: 0 };

const STEP = 1 / 30;

const SCENES = {
  /** At ebb on the sand road, leaning on the rope: the moon comes down behind the Needle's Eye. */
  haul({ game }) {
    game.line.level = -4.9;
    game.traveller.keeper.place(-119.4, 97, -1.2);
    game.quest.lamps.find('candle').lit = true;
    [2, 5, 11].forEach((id) => game.quest.glass.found.add(id));
    game.quest.setTarget('eye');
    return { walk: { ...REST, x: -1, y: 0.25 }, seconds: 1.9, wish: { ...REST, haul: -1 }, yaw: 0.17, pitch: 0.12 };
  },
  /** At flood under sail, bound for the drowned town with the Stone Organ beyond. */
  sail({ game }) {
    game.line.level = 5.6;
    game.traveller.boat.place(520, 560, 0.42);
    game.traveller.board();
    ['candle', 'ribs'].forEach((id) => { game.quest.lamps.find(id).lit = true; });
    [2, 5, 11, 8, 0, 6].forEach((id) => game.quest.glass.found.add(id));
    game.quest.setTarget('vesper');
    return { seconds: 5.2, wish: { ...REST, y: 1 }, yaw: 0.2, pitch: 0.03 };
  },
  /** On the wing toward the Mooring with every lamp's rope drawn tight. */
  kite({ game }) {
    game.line.level = 3.4;
    const { keeper } = game.traveller;
    keeper.place(56, -560, -0.2);
    keeper.at.y = 62;
    keeper.openKite();
    game.quest.lamps.list.forEach((lamp) => { lamp.lit = true; lamp.warmth = 1; });
    for (let id = 0; id < 17; id += 1) game.quest.glass.found.add(id);
    game.quest.dressGems();
    game.quest.setTarget('hand');
    return { seconds: 2, wish: { ...REST, y: 1 }, yaw: -0.16, pitch: 0.05 };
  },
  /** The chart table with both ways to a far place. */
  chart({ game }) {
    game.line.level = -6.2;
    game.traveller.keeper.place(-300, 556, -0.6);
    ['candle', 'ribs'].forEach((id) => { game.quest.lamps.find(id).lit = true; });
    game.quest.setTarget('organ');
    return { seconds: 0.5, wish: REST, yaw: 0, pitch: 0.1, chart: true };
  },
};

export async function setScene(name, { game, world, sheet, stage }) {
  const scene = SCENES[name]({ game, world });
  const { traveller } = game;
  sheet.hide();
  game.hud.show(true);
  game.line.apply();
  traveller.camera.yaw = scene.yaw;
  traveller.camera.pitch = scene.pitch;
  traveller.camera.fresh = true;
  world.gather(traveller.at);
  const spend = (wish, seconds) => {
    game.input.read = () => ({ ...wish });
    for (let t = 0; t < seconds; t += STEP) {
      game.step(STEP);
      traveller.camera.idle = 0;
    }
  };
  if (scene.walk) spend(scene.walk, 1.8);
  spend(scene.wish, scene.seconds);
  if (scene.chart) {
    game.table.show(true);
    game.hud.show(false);
    game.table.fillList(game.state());
    world.chart.update(game.line.level, true);
  }
  world.chart.printed = null;
  world.chart.printing = null;
  world.chart.update(game.line.level, true);
  world.gather(stage.camera.position);
  game.still = true;
  game.step(0.001);
  stage.render();
  stage.render();
}
