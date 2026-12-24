// Every word the game says, apart from the names on the chart.

export const PREMISE = [
  'The moon slipped her mooring years ago, and the sea has wandered after her ever since.',
  'You are Ilo, the last towkeeper. You have a rope that reaches.',
];

export const LAMP_LINES = {
  candle: ['Candlewick is lit', 'The first line is fast. She felt that.'],
  ribs: ['The Ribs are lit', 'Something very large sleeps easier.'],
  vesper: ['Low Vesper is lit', 'A drowned bell counts the hour.'],
  eye: ["The Needle's Eye is lit", 'Threaded, on the first try. We will say so.'],
  organ: ['The Stone Organ is lit', 'The wind finds the right note.'],
  lantern: ['Lanternwood is lit', 'A thousand small lights, and now the big one.'],
};

export const ALL_LIT = ['Six lines hold the moon', 'Go to the Mooring in the north and tie the last one.'];
export const ENDING = {
  title: 'The moon is moored',
  lines: ['Six lamps, one hand, and a rope that reached.', 'She stays where you put her now. The sea is yours to move, whenever you like.'],
};

/** Who lives here, what they wear, and what they tell you. */
export const PEOPLE = [
  {
    id: 'maro', name: 'Maro, who had the rope before you', at: [-19.6, 591.5], faces: [-14, 596],
    wears: { coat: ['#6a4562', '#a06a80'], trim: '#f6dfae', sash: '#d9a441', hat: ['#8a5a3c', '#c99257'], band: '#3f6d80', skin: '#a8714f', legs: '#3f3a52', boots: '#54382f', hair: '#e8e2da', scarf: '#d9a441' },
    says: [
      'My back went the same year she slipped. The rope is yours now, Ilo.',
      'Lean on it and she comes down. The sea runs out after her and leaves roads of sand.',
      'Let her climb and the flood covers the lot. Then you sail.',
      'Six lamps, then the stone hand in the north. Start with Candlewick. You can see it from here, melting.',
    ],
  },
  {
    id: 'suli', name: 'Suli, kite maker', at: [137, 556], faces: [128, 545],
    wears: { coat: ['#b8503f', '#ec8a5e'], trim: '#fff0d0', sash: '#2f7d84', hat: ['#c7923f', '#ffd98c'], band: '#2f7d84', skin: '#8f5b3e', legs: '#3f4a5e', boots: '#5b3a34', hair: '#2a1d28', scarf: '#fff0d0' },
    says: [
      'The blowholes only breathe when the sea stands over them. Raise the moon, jump in, open your kite.',
      'Jump again in the air and it opens. Again, and it folds.',
      'Steep turns cost you height. So does hurry.',
    ],
  },
  {
    id: 'dov', name: 'Dov, glass picker', at: [116, 552], faces: [128, 545],
    wears: { coat: ['#4d6b3f', '#8fae5c'], trim: '#f4e7bf', sash: '#7a4f86', hat: ['#7b6a4a', '#c0aa74'], band: '#e0574a', skin: '#d2a07a', legs: '#51414a', boots: '#4a332e', hair: '#7a4a2e', scarf: '#8ed0c4' },
    says: [
      'Sea-glass gathers where people used to be. Wrecks, moon gates, the middles of the sand roads.',
      'Some of it rides on top of the plumes. I have never seen anyone reach those.',
      'Bring four pieces home in your pocket and I will wax that sail. I hear about it. I always hear.',
    ],
  },
  {
    id: 'fenn', name: 'Fenn, boatwright', at: [52, 477], faces: [60, 446],
    wears: { coat: ['#28506e', '#4d8fb0'], trim: '#ffe6b8', sash: '#e58b4c', hat: ['#a8743c', '#e9bd6d'], band: '#28506e', skin: '#b97d58', legs: '#5a4a44', boots: '#3f2f2f', hair: '#1f1a26', scarf: '#e58b4c' },
    says: [
      'Her name is Second Thoughts. Whistle and she comes to the nearest deep water.',
      'Pull the sea out from under her and she sits down on the sand. She does not mind. I do.',
      'At full run, jump from the deck. The mast does the throwing and the kite does the rest.',
    ],
  },
  {
    id: 'oss', name: 'Oss, who minds the lighthouse', at: [-222, 303], faces: [-215, 325],
    wears: { coat: ['#a5823c', '#e0c06a'], trim: '#fdf3d6', sash: '#44638c', hat: ['#5f6f86', '#a5b6c6'], band: '#e0574a', skin: '#c9906a', legs: '#4a4256', boots: '#54382f', hair: '#b9552f', scarf: '#44638c' },
    says: [
      'Somebody stood the lamp too near itself. It has been running down the walls ever since.',
      'The stair still holds. It goes round and round, and then you are there.',
    ],
  },
  {
    id: 'reth', name: 'Reth, of the thousand lights', at: [-624, -404], faces: [-642, -408],
    wears: { coat: ['#5b3f78', '#9a72b8'], trim: '#ffe9b0', sash: '#e8a13f', hat: ['#4c7a5c', '#9cc67a'], band: '#ffcf7d', skin: '#7d4f38', legs: '#38405a', boots: '#4a332e', hair: '#f0e8dc', scarf: '#ffcf7d' },
    says: [
      'Our lamp fell down the root well when I was small. Nobody could ever lift it.',
      'You do not have to lift it. You could lift the sea.',
    ],
  },
];
