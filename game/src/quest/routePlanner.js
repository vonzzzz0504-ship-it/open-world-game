// Finds the way. The same sea chart gives two different answers: at ebb you walk the sand roads, at
// flood you sail over them. Both are searched on a grid of the real ground, so a route never lies.
import { BOAT, FOOT, TIDE, WORLD } from '../config.js';

const SIDE = 256;
const CELL = (WORLD.half * 2) / SIDE;
const STEPS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];

/** A binary heap of cell numbers ordered by the cost beside them. */
class Queue {
  constructor() {
    this.cells = [];
    this.costs = [];
  }

  push(cell, cost) {
    const { cells, costs } = this;
    let i = cells.length;
    cells.push(cell);
    costs.push(cost);
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (costs[up] <= cost) break;
      cells[i] = cells[up];
      costs[i] = costs[up];
      i = up;
    }
    cells[i] = cell;
    costs[i] = cost;
  }

  pop() {
    const { cells, costs } = this;
    const first = cells[0];
    const cell = cells.pop();
    const cost = costs.pop();
    const n = cells.length;
    let i = 0;
    while (n > 0) {
      let k = i * 2 + 1;
      if (k >= n) break;
      if (k + 1 < n && costs[k + 1] < costs[k]) k += 1;
      if (costs[k] >= cost) break;
      cells[i] = cells[k];
      costs[i] = costs[k];
      i = k;
    }
    if (n > 0) {
      cells[i] = cell;
      costs[i] = cost;
    }
    return first;
  }
}

export class RoutePlanner {
  constructor(field) {
    this.field = field;
    this.ground = new Float32Array(SIDE * SIDE);
    this.slope = new Float32Array(SIDE * SIDE);
    for (let j = 0; j < SIDE; j += 1) {
      for (let i = 0; i < SIDE; i += 1) {
        const x = (i + 0.5) * CELL - WORLD.half;
        const z = (j + 0.5) * CELL - WORLD.half;
        this.ground[j * SIDE + i] = field.height(x, z);
        this.slope[j * SIDE + i] = field.steepness(x, z);
      }
    }
    // Seconds it takes to cross a metre of each cell, by foot at ebb and by hull at flood.
    this.pace = { ebb: this.paces(TIDE.ebb, false), flood: this.paces(TIDE.flood, true) };
  }

  paces(sea, sailing) {
    const pace = new Float32Array(SIDE * SIDE);
    for (let i = 0; i < pace.length; i += 1) {
      const depth = sea - this.ground[i];
      const steep = this.slope[i];
      if (depth > (sailing ? 2 : FOOT.swimDepth)) pace[i] = sailing ? 1 / (BOAT.speed * 0.8) : 1 / (FOOT.swim * 0.8);
      else pace[i] = (1 / (FOOT.run * 0.92)) * (steep > FOOT.maxClimb ? 9 : 1 + steep * 0.8) * (sailing ? 1.7 : 1);
    }
    return pace;
  }

  cellAt(x, z) {
    const i = Math.max(0, Math.min(SIDE - 1, Math.floor((x + WORLD.half) / CELL)));
    const j = Math.max(0, Math.min(SIDE - 1, Math.floor((z + WORLD.half) / CELL)));
    return j * SIDE + i;
  }

  /** The quickest line between two points at 'ebb' or 'flood': { kind, points, seconds, metres }. */
  find(kind, from, to) {
    const pace = this.pace[kind];
    const best = 1 / (kind === 'flood' ? BOAT.speed * 0.8 : FOOT.run * 0.92);
    const start = this.cellAt(from.x, from.z);
    const goal = this.cellAt(to.x, to.z);
    const [gi, gj] = [goal % SIDE, Math.floor(goal / SIDE)];
    const cost = new Float32Array(SIDE * SIDE).fill(Infinity);
    const came = new Int32Array(SIDE * SIDE).fill(-1);
    const queue = new Queue();
    cost[start] = 0;
    queue.push(start, 0);
    while (queue.cells.length) {
      const cell = queue.pop();
      if (cell === goal) break;
      const i = cell % SIDE;
      const j = Math.floor(cell / SIDE);
      const here = cost[cell];
      for (const [di, dj, long] of STEPS) {
        const ni = i + di;
        const nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= SIDE || nj >= SIDE) continue;
        const next = nj * SIDE + ni;
        const total = here + (pace[cell] + pace[next]) * 0.5 * long * CELL;
        if (total >= cost[next] - 1e-4) continue;
        cost[next] = total;
        came[next] = cell;
        queue.push(next, total + Math.hypot(ni - gi, nj - gj) * CELL * best);
      }
    }
    const cells = [];
    for (let cell = goal; cell !== -1; cell = came[cell]) cells.push(cell);
    cells.reverse();
    const raw = cells.map((cell) => ({ x: ((cell % SIDE) + 0.5) * CELL - WORLD.half, z: (Math.floor(cell / SIDE) + 0.5) * CELL - WORLD.half }));
    raw[0] = { x: from.x, z: from.z };
    raw[raw.length - 1] = { x: to.x, z: to.z };
    const points = soften(raw);
    let metres = 0;
    for (let i = 1; i < points.length; i += 1) metres += Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
    return { kind, points, metres, seconds: cost[goal] };
  }
}

/** Round the grid's corners off a path. */
function soften(points) {
  let line = points;
  for (let k = 0; k < 6; k += 1) {
    line = line.map((p, i) => (i === 0 || i === line.length - 1 ? p : { x: (line[i - 1].x + p.x * 2 + line[i + 1].x) / 4, z: (line[i - 1].z + p.z * 2 + line[i + 1].z) / 4 }));
  }
  return line;
}
