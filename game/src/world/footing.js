// What can be stood on and what stands in the way: the ground, plus every built thing as simple
// solids (posts, blocks, slopes and winding stairs) kept in a grid so a step only asks its neighbours.
import { clamp } from '../core/noise.js';

const CELL = 24;
const cellKey = (i, j) => i * 4096 + j;

export class Footing {
  constructor(field) {
    this.field = field;
    this.cells = new Map();
    this.solids = [];
  }

  put(solid, x, z, reach) {
    solid.stamp = 0;
    this.solids.push(solid);
    for (let i = Math.floor((x - reach) / CELL); i <= Math.floor((x + reach) / CELL); i += 1) {
      for (let j = Math.floor((z - reach) / CELL); j <= Math.floor((z + reach) / CELL); j += 1) {
        const key = cellKey(i, j);
        if (!this.cells.has(key)) this.cells.set(key, []);
        this.cells.get(key).push(solid);
      }
    }
    return solid;
  }

  /** A round post or drum from y0 to y1; `open` ones can be walked through and only hold you up. */
  post(x, z, r, y0, y1, open = false) {
    return this.put({ kind: 'post', x, z, r, y0, y1, open }, x, z, r + 1);
  }

  /** A block turned by `turn` about its middle, `w` by `d` metres, from y0 to y1. */
  block(x, z, w, d, turn, y0, y1, open = false) {
    const solid = { kind: 'block', x, z, w: w / 2, d: d / 2, cos: Math.cos(turn), sin: Math.sin(turn), y0, y1, open };
    return this.put(solid, x, z, Math.hypot(w, d) / 2 + 1);
  }

  /** A sloping walkway: y0 at its near end (local -z), y1 at its far end. */
  ramp(x, z, w, d, turn, y0, y1) {
    const solid = { kind: 'ramp', x, z, w: w / 2, d: d / 2, cos: Math.cos(turn), sin: Math.sin(turn), y0, y1, open: true };
    return this.put(solid, x, z, Math.hypot(w, d) / 2 + 1);
  }

  /** A stair winding around a tower: from y0, rising `pitch` a turn, starting at angle `from`. */
  helix(x, z, r0, r1, y0, y1, pitch, from, hand = 1) {
    return this.put({ kind: 'helix', x, z, r0, r1, y0, y1, pitch, from, hand, open: true }, x, z, r1 + 1);
  }

  near(x, z) {
    return this.cells.get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL))) ?? [];
  }

  /** The top of one solid at a point, no higher than `limit`; -Infinity when it is not there. */
  topOf(solid, x, z, limit) {
    const dx = x - solid.x;
    const dz = z - solid.z;
    if (solid.kind === 'post') return dx * dx + dz * dz <= solid.r * solid.r && solid.y1 <= limit ? solid.y1 : -Infinity;
    if (solid.kind === 'helix') {
      const r = Math.hypot(dx, dz);
      if (r < solid.r0 || r > solid.r1) return -Infinity;
      let turned = (((Math.atan2(dz, dx) - solid.from) * solid.hand) / (Math.PI * 2)) % 1;
      if (turned < 0) turned += 1;
      let best = -Infinity;
      for (let y = solid.y0 + turned * solid.pitch; y <= solid.y1; y += solid.pitch) if (y <= limit) best = y;
      return best;
    }
    const lx = dx * solid.cos - dz * solid.sin;
    const lz = dx * solid.sin + dz * solid.cos;
    if (Math.abs(lx) > solid.w || Math.abs(lz) > solid.d) return -Infinity;
    const y = solid.kind === 'ramp' ? solid.y0 + ((solid.y1 - solid.y0) * (lz + solid.d)) / (2 * solid.d) : solid.y1;
    return y <= limit ? y : -Infinity;
  }

  /** The highest thing underfoot at a point that is not above `limit`: ground or built. */
  floor(x, z, limit) {
    let best = this.field.height(x, z);
    for (const solid of this.near(x, z)) best = Math.max(best, this.topOf(solid, x, z, limit));
    return best;
  }

  /**
   * Push a body `radius` wide standing from `feet` to `head` out of any wall; true when it touched one.
   * `decks` also keeps it from sliding under platforms, which is what a hull needs.
   */
  pushOut(at, radius, feet, head, decks = false) {
    let touched = false;
    for (const solid of this.near(at.x, at.z)) {
      const through = solid.open && !(decks && (solid.kind === 'post' || solid.kind === 'block'));
      if (through || feet >= solid.y1 || head <= solid.y0) continue;
      const dx = at.x - solid.x;
      const dz = at.z - solid.z;
      if (solid.kind === 'post') {
        const far = Math.hypot(dx, dz);
        const gap = solid.r + radius;
        if (far >= gap || far < 0.0001) continue;
        at.x = solid.x + (dx / far) * gap;
        at.z = solid.z + (dz / far) * gap;
        touched = true;
        continue;
      }
      const lx = dx * solid.cos - dz * solid.sin;
      const lz = dx * solid.sin + dz * solid.cos;
      const nx = clamp(lx, -solid.w, solid.w);
      const nz = clamp(lz, -solid.d, solid.d);
      let ox = lx - nx;
      let oz = lz - nz;
      const far = Math.hypot(ox, oz);
      if (far >= radius) continue;
      if (far > 0.0001) {
        ox = nx + (ox / far) * radius;
        oz = nz + (oz / far) * radius;
      } else {
        const sideX = solid.w - Math.abs(lx);
        const sideZ = solid.d - Math.abs(lz);
        ox = sideX < sideZ ? Math.sign(lx || 1) * (solid.w + radius) : lx;
        oz = sideX < sideZ ? lz : Math.sign(lz || 1) * (solid.d + radius);
      }
      at.x = solid.x + ox * solid.cos + oz * solid.sin;
      at.z = solid.z - ox * solid.sin + oz * solid.cos;
      touched = true;
    }
    return touched;
  }

  /** How far along a ray from `from` toward `to` the view is clear, 0 to 1. */
  clearView(from, to) {
    const steps = 14;
    for (let i = 2; i <= steps; i += 1) {
      const t = i / steps;
      const x = from.x + (to.x - from.x) * t;
      const y = from.y + (to.y - from.y) * t;
      const z = from.z + (to.z - from.z) * t;
      if (this.field.height(x, z) > y - 0.35) return (i - 1) / steps;
      for (const solid of this.near(x, z)) {
        if (solid.open || y < solid.y0 || y > solid.y1) continue;
        const dx = x - solid.x;
        const dz = z - solid.z;
        if (solid.kind === 'post') {
          if (dx * dx + dz * dz < solid.r * solid.r) return (i - 1) / steps;
        } else if (Math.abs(dx * solid.cos - dz * solid.sin) < solid.w && Math.abs(dx * solid.sin + dz * solid.cos) < solid.d) {
          return (i - 1) / steps;
        }
      }
    }
    return 1;
  }
}
