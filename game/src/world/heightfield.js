// The ground itself: one height sample every 2.25 m, grown from the atlas. Terrain, sea foam,
// walking, sailing, routes and the chart all read this same array, so the map always matches the world.
import { WORLD } from '../config.js';
import { clamp, curve, fbm, noise2, ridges, smoothstep } from '../core/noise.js';
import { MOUNDS, PLACES, ROADS, TERRACES, WELLS } from './atlas.js';

const SIDE = WORLD.cells + 1;

/** The larger of two heights, melted together over `k` metres. */
function blendMax(a, b, k) {
  const h = clamp(0.5 + (0.5 * (a - b)) / k, 0, 1);
  return b + (a - b) * h + k * h * (1 - h);
}

function seabed(x, z) {
  const broad = fbm(x * 0.0021 + 4.2, z * 0.0021 - 7.7, 3);
  const shoal = smoothstep(0.3, 0.62, broad);
  return -23 + broad * 9 + shoal * 13.5 + noise2(x * 0.021, z * 0.021) * 1.1;
}

function islandHeight(place, x, z) {
  const dx = x - place.x;
  const dz = z - place.z;
  const far = Math.hypot(dx, dz) / place.r;
  if (far > 3.2) return -40;
  const coast = noise2((x * 0.95) / place.r + place.seed * 3.3, (z * 0.95) / place.r - place.seed) * 0.42;
  const warp = coast + fbm(x * (1.9 / place.r) + place.seed, z * (1.9 / place.r) - place.seed, 4) * 0.42;
  const d = far * (1 + Math.max(-0.42, warp) * smoothstep(0.15, 0.75, far));
  let h = curve(place.profile, d);
  const inland = smoothstep(0.86, 0.4, d);
  if (place.hills > 0 && inland > 0) {
    const crest = place.biome === 'ochre' || place.biome === 'slate' || place.biome === 'basalt';
    const lift = crest ? ridges(x * 0.017, z * 0.017, 4) - 0.35 : fbm(x * 0.012, z * 0.012, 4) + 0.12;
    h += lift * place.hills * inland;
  }
  return h + noise2(x * 0.06, z * 0.06) * 0.35 * smoothstep(1.3, 0.8, d);
}

/** Distance from a point to a bent line, and nothing more. */
function distanceToLine(line, x, z) {
  let best = Infinity;
  for (let i = 1; i < line.length; i += 1) {
    const [ax, az] = line[i - 1];
    const [bx, bz] = line[i];
    const ex = bx - ax;
    const ez = bz - az;
    const t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez), 0, 1);
    best = Math.min(best, Math.hypot(x - ax - ex * t, z - az - ez * t));
  }
  return best;
}

const roadBounds = ROADS.map((road) => {
  const xs = road.line.map((p) => p[0]);
  const zs = road.line.map((p) => p[1]);
  return [Math.min(...xs) - 90, Math.max(...xs) + 90, Math.min(...zs) - 90, Math.max(...zs) + 90];
});

function roadHeight(x, z) {
  let h = -60;
  for (let i = 0; i < ROADS.length; i += 1) {
    const box = roadBounds[i];
    if (x < box[0] || x > box[1] || z < box[2] || z > box[3]) continue;
    const road = ROADS[i];
    const bend = noise2(x * 0.018 + i * 7, z * 0.018) * 11;
    const d = Math.max(0, distanceToLine(road.line, x + bend, z - bend) - road.width * 0.45);
    const crown = road.top + noise2(x * 0.045, z * 0.045 + i) * 0.55;
    h = Math.max(h, crown - (d / 15) * (d / 15) * 3.2);
  }
  return h;
}

/** The height the atlas asks for at one point: only ever called while the world is being grown. */
function growHeight(x, z) {
  let h = seabed(x, z);
  for (const place of PLACES) h = blendMax(h, islandHeight(place, x, z), 2.4);
  for (const mound of MOUNDS) {
    const d = Math.hypot(x - mound.x, z - mound.z) / mound.r;
    if (d < 1) h += Math.max(0, mound.top - h) * smoothstep(1, 0, d) * (1 + 0.16 * noise2(x * 0.03, z * 0.03));
  }
  h = blendMax(h, roadHeight(x, z), 1.6);
  for (const pad of TERRACES) {
    const d = Math.hypot(x - pad.x, z - pad.z);
    if (d < pad.r + pad.blend) h += (pad.y - h) * smoothstep(pad.r + pad.blend, pad.r, d);
  }
  for (const well of WELLS) {
    const d = Math.hypot(x - well.x, z - well.z);
    if (d < well.r + 9) {
      h += (well.rim - h) * smoothstep(well.r + 9, well.r + 3, d);
      h += (well.floor - h) * smoothstep(well.r + 0.6, well.r - 2.2, d);
    }
  }
  return h;
}

export class Heightfield {
  constructor() {
    this.side = SIDE;
    this.data = new Float32Array(SIDE * SIDE);
  }

  /** Grow the rows from `from` up to `to`; the loader calls this in slices so the page can paint. */
  growRows(from, to) {
    for (let j = from; j < to; j += 1) {
      const z = j * WORLD.cell - WORLD.half;
      for (let i = 0; i < SIDE; i += 1) this.data[j * SIDE + i] = growHeight(i * WORLD.cell - WORLD.half, z);
    }
  }

  /** Ground height at any point; far off the chart it is simply deep. */
  height(x, z) {
    const u = (x + WORLD.half) / WORLD.cell;
    const v = (z + WORLD.half) / WORLD.cell;
    if (u < 0 || v < 0 || u >= WORLD.cells || v >= WORLD.cells) return -28;
    const i = Math.floor(u);
    const j = Math.floor(v);
    const fx = u - i;
    const fz = v - j;
    const k = j * SIDE + i;
    const d = this.data;
    const north = d[k] + (d[k + 1] - d[k]) * fx;
    const south = d[k + SIDE] + (d[k + SIDE + 1] - d[k + SIDE]) * fx;
    return north + (south - north) * fz;
  }

  /** The slope at a point as [rise per metre east, rise per metre south]. */
  slope(x, z, reach = WORLD.cell) {
    return [
      (this.height(x + reach, z) - this.height(x - reach, z)) / (2 * reach),
      (this.height(x, z + reach) - this.height(x, z - reach)) / (2 * reach),
    ];
  }

  /** How steep the ground is: 0 flat, 1 is 45 degrees. */
  steepness(x, z) {
    const [sx, sz] = this.slope(x, z);
    return Math.hypot(sx, sz);
  }
}

/** The island a point belongs to, by how deep inside it lies; null out at sea. */
export function placeAt(x, z, reach = 1.25) {
  let best = null;
  let depth = reach;
  for (const place of PLACES) {
    const d = Math.hypot(x - place.x, z - place.z) / place.r;
    if (d < depth) {
      depth = d;
      best = place;
    }
  }
  return best;
}

/** How near a point is to the middle of a sand road, in metres (Infinity when none is close). */
export function distanceToRoad(x, z) {
  let best = Infinity;
  for (let i = 0; i < ROADS.length; i += 1) {
    const box = roadBounds[i];
    if (x < box[0] || x > box[1] || z < box[2] || z > box[3]) continue;
    best = Math.min(best, distanceToLine(ROADS[i].line, x, z));
  }
  return best;
}
