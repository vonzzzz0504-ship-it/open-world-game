// The printed chart: a picture of the real ground at the present tide. Haul the moon and the picture
// is reprinted, a few rows a frame, so sandbars and roads surface on paper as they do in the world.
import { WORLD } from '../config.js';
import { clamp } from '../core/noise.js';
import { distanceToRoad, placeAt } from '../world/heightfield.js';

const SIDE = 768;
const METRES = (WORLD.half * 2) / SIDE;
const ROWS_A_FRAME = 40;
const REPRINT_AT = 0.3;

const SEA = [[182, 224, 208], [134, 200, 194], [88, 164, 176], [58, 126, 154], [46, 104, 138]];
const SEA_STEPS = [1.1, 3.2, 6.8, 12];
const SAND = [247, 226, 176];
const LAND = { meadow: [193, 206, 132], heath: [214, 200, 130], ochre: [232, 178, 116], basalt: [176, 170, 176], jungle: [140, 182, 120], slate: [186, 192, 206], reef: [240, 210, 170] };
const LAND_NAMES = Object.keys(LAND);
const INK = [40, 44, 84];

export class ChartImage {
  constructor(field) {
    this.field = field;
    this.side = SIDE;
    this.heights = new Float32Array(SIDE * SIDE);
    this.kinds = new Uint8Array(SIDE * SIDE);
    this.canvas = document.createElement('canvas');
    this.canvas.width = SIDE;
    this.canvas.height = SIDE;
    this.ctx = this.canvas.getContext('2d');
    this.printed = null;
    this.printing = null;
    this.row = 0;
  }

  /** Read the ground for rows `from` to `to`; done once, in slices, while the game loads. */
  survey(from, to) {
    for (let j = from; j < Math.min(to, SIDE); j += 1) {
      const z = (j + 0.5) * METRES - WORLD.half;
      for (let i = 0; i < SIDE; i += 1) {
        const x = (i + 0.5) * METRES - WORLD.half;
        const o = j * SIDE + i;
        this.heights[o] = this.field.height(x, z);
        if (this.heights[o] > -12) {
          const place = placeAt(x, z, 1.4);
          this.kinds[o] = distanceToRoad(x, z) < 12 ? 255 : place ? LAND_NAMES.indexOf(place.biome) : 0;
        }
      }
    }
  }

  /** Reprint if the sea has moved; `all` finishes the picture now. */
  update(sea, all = false) {
    if (this.printing === null) {
      if (this.printed !== null && Math.abs(sea - this.printed) < REPRINT_AT) return;
      this.printing = sea;
      this.row = 0;
    }
    const to = all ? SIDE : Math.min(SIDE, this.row + ROWS_A_FRAME);
    this.print(this.row, to, this.printing);
    this.row = to;
    if (to >= SIDE) {
      this.printed = this.printing;
      this.printing = null;
    }
  }

  print(from, to, sea) {
    const { heights, kinds } = this;
    const image = this.ctx.createImageData(SIDE, to - from);
    const { data } = image;
    for (let j = from; j < to; j += 1) {
      for (let i = 0; i < SIDE; i += 1) {
        const o = j * SIDE + i;
        const h = heights[o];
        const right = heights[j * SIDE + Math.min(SIDE - 1, i + 1)];
        const below = heights[Math.min(SIDE - 1, j + 1) * SIDE + i];
        const depth = sea - h;
        let color;
        let light = 1;
        let ink = 0;
        if (depth > 0) {
          let step = 0;
          while (step < SEA_STEPS.length && depth > SEA_STEPS[step]) step += 1;
          color = SEA[step];
          // Fine engraved lines along the shallows.
          if (step < 3 && (j + (i >> 5)) % 4 === 0) light = 0.955;
          if (right < sea && below < sea) {
            for (const edge of SEA_STEPS) if ((depth > edge) !== (sea - right > edge) || (depth > edge) !== (sea - below > edge)) ink = 0.13;
          } else ink = 0.92;
        } else {
          const kind = kinds[o];
          const bare = h < 1.2 || kind === 255;
          color = bare ? SAND : LAND[LAND_NAMES[kind]] ?? SAND;
          light = clamp(1 + ((right - h) * -0.55 + (below - h) * 0.5) * 0.14, 0.72, 1.16);
          if (bare) light = clamp(light, 0.9, 1.06);
          if (right >= sea && below >= sea) {
            const ring = Math.floor(h / 6);
            if (h > 3 && (Math.floor(right / 6) !== ring || Math.floor(below / 6) !== ring)) ink = 0.26;
          } else ink = 0.92;
        }
        const grain = 1 + ((((i * 73856093) ^ (j * 19349663)) >>> 0) % 17) * 0.0022 - 0.018;
        const k = ((j - from) * SIDE + i) * 4;
        for (let c = 0; c < 3; c += 1) data[k + c] = clamp((color[c] * (1 - ink) + INK[c] * ink) * light * grain, 0, 255);
        data[k + 3] = 255;
      }
    }
    this.ctx.putImageData(image, 0, from);
  }
}

/** Metres in the world to pixels on the printed chart. */
export const toChart = (v) => (v + WORLD.half) / METRES;
