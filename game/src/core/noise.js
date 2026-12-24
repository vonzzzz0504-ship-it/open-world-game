// Seeded randomness and smooth noise: the same world grows on every machine.

/** A small fast generator (mulberry32): same seed, same sequence. */
export function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PERM = new Uint8Array(512);
const GRAD = new Float32Array(512);
{
  const random = seededRandom(90210);
  const order = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  for (let i = 0; i < 512; i += 1) PERM[i] = order[i & 255];
  for (let i = 0; i < 256; i += 1) {
    const angle = (i / 256) * Math.PI * 2;
    GRAD[i * 2] = Math.cos(angle);
    GRAD[i * 2 + 1] = Math.sin(angle);
  }
}

/** Gradient noise in the plane, about -1 to 1. */
export function noise2(x, y) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const a = PERM[xi & 255] + (yi & 255);
  const b = PERM[(xi + 1) & 255] + (yi & 255);
  const g00 = PERM[a] * 2;
  const g01 = PERM[a + 1] * 2;
  const g10 = PERM[b] * 2;
  const g11 = PERM[b + 1] * 2;
  const n00 = GRAD[g00] * fx + GRAD[g00 + 1] * fy;
  const n10 = GRAD[g10] * (fx - 1) + GRAD[g10 + 1] * fy;
  const n01 = GRAD[g01] * fx + GRAD[g01 + 1] * (fy - 1);
  const n11 = GRAD[g11] * (fx - 1) + GRAD[g11 + 1] * (fy - 1);
  const top = n00 + (n10 - n00) * u;
  const low = n01 + (n11 - n01) * u;
  return (top + (low - top) * v) * 1.5;
}

/** Layered noise, about -1 to 1. */
export function fbm(x, y, octaves) {
  let sum = 0;
  let size = 0.5;
  for (let i = 0; i < octaves; i += 1) {
    sum += noise2(x, y) * size;
    x = x * 2.03 + 17.1;
    y = y * 2.03 - 9.7;
    size *= 0.5;
  }
  return sum;
}

/** Layered noise folded into sharp crests, 0 to 1. */
export function ridges(x, y, octaves) {
  let sum = 0;
  let size = 0.55;
  for (let i = 0; i < octaves; i += 1) {
    const n = 1 - Math.abs(noise2(x, y));
    sum += n * n * size;
    x = x * 2.1 + 5.3;
    y = y * 2.1 + 11.9;
    size *= 0.48;
  }
  return Math.min(1, sum);
}

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export function smoothstep(a, b, v) {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Move `value` toward `target`, closing the gap at `rate` per second whatever the frame time. */
export const ease = (value, target, rate, dt) => target + (value - target) * Math.exp(-rate * dt);

/** The shortest signed turn from angle a to angle b. */
export function turnTo(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Read a curve of [x, y] points, straight between them. */
export function curve(points, x) {
  if (x <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i += 1) {
    if (x <= points[i][0]) {
      const [x0, y0] = points[i - 1];
      const [x1, y1] = points[i];
      return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    }
  }
  return points[points.length - 1][1];
}
