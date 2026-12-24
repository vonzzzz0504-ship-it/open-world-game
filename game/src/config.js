// Every tuning number and colour key in one place.

/** The square sea chart: `cells` height samples a side, `cell` metres apart, centred on 0,0. North is -z. */
export const WORLD = { cells: 1024, cell: 2.25, half: 1152, shore: 1090 };

/** The sea level the player hauls between ebb and flood, in metres, and how the haul feels. */
export const TIDE = { ebb: -7, flood: 7, start: -1.5, speed: 1.9, spinUp: 1.6, spinDown: 2.6 };

/** How high the moon stands and how wide it looks at ebb and at flood, in degrees. */
export const MOON = { azimuth: 0, lowElevation: 13.5, highElevation: 25, lowRadius: 9.2, highRadius: 6.8, distance: 1500 };

export const FOOT = {
  walk: 6.2,
  run: 10.5,
  accel: 42,
  airAccel: 14,
  friction: 11,
  jump: 9.4,
  gravity: 24,
  step: 0.75,
  mantle: 1.7,
  maxClimb: 1.15,
  radius: 0.42,
  height: 1.75,
  swim: 4.4,
  swimDepth: 1.15,
};

export const KITE = { speed: 15.5, sink: 2.3, turn: 2.1, lift: 15, liftCeiling: 74 };

export const BOAT = {
  speed: 24,
  reverse: 5,
  accel: 0.62,
  turn: 1.05,
  drift: 1.9,
  draft: 0.55,
  length: 7.2,
  callRange: 90,
};

export const CAMERA = {
  foot: { distance: 7.2, height: 2.1, fov: 53 },
  boat: { distance: 15, height: 3.9, fov: 55 },
  kite: { distance: 12.5, height: 2.4, fov: 57 },
  near: 0.3,
  far: 5200,
  sensitivity: 0.0023,
};

/** Colour keys for the light, read by tide: harvest moon at ebb, milk light at slack, silver moon at flood. */
export const LIGHT_KEYS = {
  zenith: ['#3d4c86', '#2f6a86', '#1b2f63'],
  mid: ['#d98a8c', '#86b9b0', '#3b6da3'],
  horizon: ['#ffd09a', '#f8e2b8', '#a5dcd8'],
  glow: ['#ff9a5c', '#ffe0a0', '#a8d0ff'],
  moon: ['#ffd9a0', '#fff3d6', '#f4f8ff'],
  key: ['#ffcfa2', '#fff0d2', '#dcebff'],
  skyFill: ['#a596c8', '#a9c9d0', '#7f9fd6'],
  groundFill: ['#8a6470', '#7f8468', '#42597e'],
  deep: ['#1f4a72', '#17586f', '#14386b'],
  shallow: ['#5fc2ae', '#63cdb8', '#4fb0bf'],
};

export const INK = '#22264a';

/** How many shards of sea-glass earn each keeper's gift. */
export const GIFTS = [
  { at: 4, name: 'Waxed sail', text: 'The outrigger runs faster.' },
  { at: 8, name: 'Feather struts', text: 'The kite sinks more slowly.' },
  { at: 12, name: 'Oiled spool', text: 'The moon hauls faster.' },
  { at: 16, name: 'Spring soles', text: 'You jump higher.' },
  { at: 20, name: 'Second sail', text: 'The outrigger flies.' },
  { at: 24, name: 'Moonsilk kite', text: 'The kite barely sinks at all.' },
];

export const SAVE_KEY = 'moontow.save.v1';
