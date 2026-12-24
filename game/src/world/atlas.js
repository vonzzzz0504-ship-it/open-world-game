// The sea chart as data: where each island lies, what it is made of, what stands on it and which
// sand roads the ebb uncovers between them. Everything else (terrain, map, routes, quest) reads this.

/** Island shapes as [distance from the middle in radii, height in metres]. */
const MEADOW = [[0, 22], [0.4, 17], [0.66, 11.5], [0.8, 8.6], [0.9, 3], [1.02, -4.5], [1.25, -10], [1.75, -24]];
const REEF = [[0, -4.6], [0.55, -4.9], [0.92, -5.4], [1.12, -9.5], [1.6, -24]];
const MESA = [[0, 15], [0.5, 13], [0.74, 9.5], [0.86, 6.8], [0.94, 0], [1.06, -6], [1.3, -13], [1.7, -24]];
const ROCK = [[0, 11], [0.6, 9.5], [0.8, 6], [0.95, -2], [1.15, -9], [1.7, -24]];

export const PLACES = [
  {
    id: 'home', name: 'Tetherholm', x: 0, z: 690, r: 262, seed: 3.1, profile: MEADOW, hills: 13, biome: 'meadow',
    blurb: 'Where the towkeepers live',
  },
  {
    id: 'candle', name: 'Candlewick', x: -235, z: 290, r: 92, seed: 8.4, profile: ROCK, hills: 3, biome: 'heath',
    blurb: 'A lighthouse that melted a little',
    lamp: { tide: 'any', hint: 'Climb the stair that winds around the tower.' },
  },
  {
    id: 'ribs', name: 'The Ribs', x: -655, z: 235, r: 205, seed: 12.7, profile: REEF, hills: 0, biome: 'reef',
    blurb: 'Something enormous came here to rest',
    lamp: { tide: 'ebb', hint: 'The lamp stands on the sea floor. Haul the moon down and walk in.' },
  },
  {
    id: 'vesper', name: 'Low Vesper', x: 610, z: 300, r: 178, seed: 21.3, profile: REEF, hills: 0, biome: 'reef',
    blurb: 'A town the sea keeps',
    lamp: { tide: 'flood', hint: 'The stair fell long ago. Let the flood lift you to the belfry balcony.' },
  },
  {
    id: 'eye', name: "The Needle's Eye", x: 0, z: -140, r: 150, seed: 33.9, profile: MESA, hills: 5, biome: 'ochre',
    blurb: 'Thread it with a kite',
    lamp: { tide: 'flood', hint: 'The blowhole breathes at flood. Jump in, open your kite (Space twice) and rise to the ledge.' },
  },
  {
    id: 'organ', name: 'The Stone Organ', x: 690, z: -430, r: 172, seed: 41.2, profile: ROCK, hills: 2, biome: 'basalt',
    blurb: 'The wind has been practising',
    lamp: { tide: 'any', hint: 'Follow the pipes upward, jump by jump, around the core.' },
  },
  {
    id: 'lantern', name: 'Lanternwood', x: -680, z: -440, r: 218, seed: 55.6, profile: MEADOW, hills: 9, biome: 'jungle',
    blurb: 'One tree, a thousand lights',
    lamp: { tide: 'flood', hint: 'The lamp floats at the bottom of the root well. Raise the sea and it comes to you.' },
  },
  {
    id: 'hand', name: 'The Mooring', x: 0, z: -850, r: 128, seed: 67.8, profile: ROCK, hills: 2, biome: 'slate',
    blurb: 'It has been reaching for a long time',
  },
  { id: 'thimble', name: 'Thimble Rock', x: 320, z: 600, r: 46, seed: 71.1, profile: ROCK, hills: 1, biome: 'heath' },
  { id: 'crumbs', name: 'The Crumbs', x: -330, z: -120, r: 62, seed: 75.5, profile: ROCK, hills: 2, biome: 'meadow' },
  { id: 'spoon', name: 'Spoon Island', x: 330, z: 20, r: 70, seed: 83.4, profile: MEADOW, hills: 2, biome: 'meadow' },
  { id: 'gannet', name: 'Gannet Stack', x: 350, z: -690, r: 48, seed: 88.2, profile: MESA, hills: 3, biome: 'slate' },
  { id: 'farrow', name: 'Farrow Cay', x: -330, z: -720, r: 74, seed: 93.3, profile: MEADOW, hills: 1, biome: 'meadow' },
  { id: 'dune', name: 'Dune of Errol', x: 930, z: -40, r: 88, seed: 97.7, profile: MEADOW, hills: 2, biome: 'heath' },
  { id: 'mussel', name: 'Mussel Bank', x: -950, z: -90, r: 70, seed: 99.4, profile: ROCK, hills: 1, biome: 'heath' },
];

export const placeById = (id) => PLACES.find((place) => place.id === id);

/** Hills and hollows laid over the islands: [x, z, radius, height at the middle]. */
export const MOUNDS = [
  { x: -14, z: 602, r: 84, top: 39 },
  { x: 120, z: 800, r: 120, top: 34 },
  { x: -120, z: 770, r: 90, top: 27 },
  { x: -770, z: -500, r: 80, top: 33 },
  { x: -610, z: -340, r: 60, top: 21 },
  { x: 950, z: -60, r: 60, top: 24 },
];

/** Level ground for things that are built: height `y` out to `r`, easing back over `blend`. */
export const TERRACES = [
  { x: 128, z: 545, r: 58, y: 10.4, blend: 26 },
  { x: -14, z: 602, r: 11, y: 38.5, blend: 14 },
  { x: -235, z: 290, r: 17, y: 10.5, blend: 14 },
  { x: -680, z: -440, r: 34, y: 9.6, blend: 24 },
  { x: 0, z: -850, r: 30, y: 9.4, blend: 18 },
  { x: 690, z: -430, r: 40, y: 8.0, blend: 20 },
  { x: 610, z: 300, r: 118, y: -5.6, blend: 30 },
];

/** Steep-sided pits that the sea fills from below. */
export const WELLS = [{ id: 'root', x: -642, z: -408, r: 12.5, floor: -6.4, rim: 7.4 }];

/**
 * The sand roads: under water at slack and flood, dry at ebb. Each is a bent line of [x, z];
 * `top` is the height of the sand, so a road is open while the sea is below it.
 */
export const ROADS = [
  { from: 'home', to: 'candle', top: -2.3, width: 17, line: [[-40, 520], [-90, 440], [-150, 385], [-215, 330]] },
  { from: 'home', to: 'ribs', top: -3.1, width: 15, line: [[-190, 640], [-300, 560], [-400, 430], [-520, 330], [-620, 260]] },
  { from: 'home', to: 'vesper', top: -3.0, width: 15, line: [[190, 590], [320, 590], [420, 480], [520, 390], [600, 330]] },
  { from: 'candle', to: 'eye', top: -3.4, width: 15, line: [[-215, 260], [-190, 160], [-110, 70], [-70, -20], [-30, -90]] },
  { from: 'eye', to: 'organ', top: -3.7, width: 14, line: [[60, -150], [200, -60], [330, 10], [450, -120], [560, -290], [650, -390]] },
  { from: 'ribs', to: 'lantern', top: -3.8, width: 15, line: [[-680, 180], [-760, 40], [-740, -110], [-690, -240], [-670, -330]] },
  { from: 'eye', to: 'lantern', top: -4.1, width: 13, line: [[-60, -170], [-200, -120], [-330, -120], [-440, -230], [-560, -360]] },
  { from: 'lantern', to: 'hand', top: -4.4, width: 13, line: [[-560, -560], [-440, -680], [-320, -720], [-190, -770], [-60, -830]] },
  { from: 'organ', to: 'hand', top: -4.4, width: 13, line: [[600, -520], [480, -640], [350, -690], [200, -760], [60, -830]] },
  { from: 'vesper', to: 'dune', top: -4.0, width: 13, line: [[680, 240], [780, 150], [860, 60], [920, -20]] },
];

/** Where the sea bursts up through the rock once it stands higher than `opens`. */
export const BLOWHOLES = [
  { x: 27, z: -116, r: 5.2, opens: 1.5, strength: 1 },
  { x: -92, z: -196, r: 4.4, opens: 2.5, strength: 0.9 },
  { x: 742, z: -356, r: 4.6, opens: 1.0, strength: 0.95 },
  { x: 52, z: -806, r: 5.2, opens: 2.0, strength: 1.05 },
  { x: -735, z: -384, r: 4.4, opens: 2.0, strength: 0.9 },
  { x: 338, z: -676, r: 4.2, opens: 1.0, strength: 0.9 },
  { x: 40, z: 640, r: 4.2, opens: 3.0, strength: 0.85 },
];

/** Where a new keeper first stands, looking north over the whole sea. */
export const START = { x: -14, z: 596, heading: 0 };
/** Where the outrigger first lies. */
export const BERTH = { x: 60, z: 446, heading: 0.15 };
