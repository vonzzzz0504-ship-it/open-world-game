// Plays Moontow from the first step to the last rope with the game's own physics, and fails if any
// lamp, climb, sail or flight a player needs has stopped being possible.
import { BLOWHOLES } from '../game/src/world/atlas.js';
import { HeadlessVoyage, TIDE } from './headless-voyage.mjs';

const voyage = new HeadlessVoyage();
const { quest, traveller, world } = voyage;
let failed = 0;

function check(what, ok) {
  const minutes = Math.floor(voyage.clock / 60);
  const seconds = String(Math.floor(voyage.clock % 60)).padStart(2, '0');
  const { x, y, z } = voyage.at;
  console.log(`${ok ? 'ok  ' : 'FAIL'}  ${minutes}:${seconds}  ${what}  (at ${x.toFixed(0)}, ${y.toFixed(1)}, ${z.toFixed(0)})`);
  if (!ok) failed += 1;
}

/** Ride a blowhole up and glide onto something. */
function flyFrom(hole, goal) {
  voyage.goTo(hole.x, hole.z, { reach: 1.5, seconds: 40 });
  const { keeper } = traveller;
  for (let t = 0; t < 14 && keeper.at.y < goal.y + 9; t += 1 / 60) {
    voyage.face(hole.x + 0.01, hole.z);
    voyage.frame({ jump: keeper.mode !== 'kite' && keeper.velocity.y > 3 });
  }
  const flew = keeper.mode === 'kite';
  // Stand off, come back in, flare over the ledge and fold.
  voyage.goTo(goal.x + 10, goal.z + 46, { reach: 6, seconds: 12 });
  for (let t = 0; t < 20 && keeper.mode === 'kite'; t += 1 / 60) {
    voyage.face(goal.x, goal.z);
    const far = Math.hypot(goal.x - keeper.at.x, goal.z - keeper.at.z);
    if (far < 14) traveller.camera.yaw = keeper.heading;
    voyage.frame({ y: far < 14 ? -1 : 1, jump: far < 3 });
  }
  voyage.wait(1.5);
  voyage.goTo(goal.x, goal.z, { reach: 2, seconds: 3, run: false });
  return flew;
}

voyage.haulTo(TIDE.ebb + 0.05);
check('the moon hauls down to ebb', voyage.line.level < -6.7);

check('the sand road leads to Candlewick', voyage.walkRoute('candle') < 26);
check('the lighthouse stair can be climbed', voyage.climbTo(quest.goalOf('candle')));
check('Candlewick lights', voyage.light('candle'));

check('the sand roads lead to the Ribs', voyage.walkRoute('ribs') < 26);
voyage.goTo(quest.goalOf('ribs').x, quest.goalOf('ribs').z, { reach: 2.5 });
check('the Ribs light', voyage.light('ribs'));

voyage.haulTo(TIDE.flood - 0.05);
check('the moon climbs to flood while the keeper swims', voyage.line.level > 6.7 && traveller.keeper.mode === 'swim');
check('the boat comes when whistled for', voyage.takeBoat());
check('the outrigger reaches Low Vesper', voyage.sailRoute('vesper', 13) < 16);
if (!quest.lamps.within(voyage.at, 7)) {
  voyage.frame({ act: true });
  voyage.goTo(quest.goalOf('vesper').x, quest.goalOf('vesper').z, { reach: 2.5, seconds: 20 });
}
check('Low Vesper lights', voyage.light('vesper'));

if (!traveller.aboard) voyage.takeBoat();
voyage.sailRoute('eye', 60);
voyage.frame({ act: true });
check('the kite rides the blowhole', flyFrom(BLOWHOLES[0], quest.goalOf('eye')));
check("the Needle's Eye lights", voyage.light('eye'));

check('the boat comes again', voyage.takeBoat());
voyage.sailRoute('organ', 50);
voyage.frame({ act: true });
voyage.walkRoute('organ');
check('the organ pipes can be climbed', voyage.climbTo(quest.goalOf('organ')));
check('the Stone Organ lights', voyage.light('organ'));

voyage.takeBoat();
voyage.sailRoute('lantern', 60);
voyage.frame({ act: true });
voyage.walkRoute('lantern');
const well = quest.goalOf('lantern');
voyage.goTo(well.x, well.z, { reach: 2.6, seconds: 30 });
check('the flood lifts the lamp out of the root well', well.y > 6);
check('Lanternwood lights', voyage.light('lantern'));
check('all six lamps are lit', quest.lamps.litCount === 6 && quest.target === 'hand');

const out = { x: well.x + 22, z: well.z + 6 };
check('the root well can be climbed out of', voyage.goTo(out.x, out.z, { reach: 3, seconds: 15 }));
voyage.haulTo(TIDE.ebb + 0.05);
check('the last sand road leads to the Mooring', voyage.walkRoute('hand') < 28);
check('the wrist can be climbed', voyage.climbTo(quest.goalOf('hand')));
voyage.wait(4, { acting: true });
check('the moon is moored', quest.moored);

const bad = quest.glass.spots.filter((spot) => {
  const floor = world.footing.floor(spot.x, spot.z, spot.y);
  return spot.kind === 'plume' ? spot.y - floor < 20 : spot.y - floor < 0.6 || spot.y - floor > 2.6;
});
check(`all ${quest.glass.spots.length} shards of sea-glass can be reached${bad.length ? `, except ${bad.map((s) => `${s.kind} ${s.id}`).join(', ')}` : ''}`, bad.length === 0);

console.log(failed ? `\n${failed} checks failed.` : '\nThe whole voyage can be sailed.');
process.exitCode = failed ? 1 : 0;
