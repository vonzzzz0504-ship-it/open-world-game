// The chart table: the whole sea on one sheet, with places, lamps, both routes to where you are going
// and the tide beside it. Click a place to set out for it; haul the moon and watch the roads appear.
import { WORLD } from '../config.js';
import { BLOWHOLES, PLACES, ROADS } from '../world/atlas.js';
import { drawGlyph, sharpCanvas } from './glyphs.js';

const INK = '#22264a';
const PAPER = '#fbeed2';
const EBB = '#e2622f';
const FLOOD = '#1f5fa8';
const LABELS = { home: [0, 44], candle: [-14, 36], ribs: [0, 42], vesper: [0, 42], eye: [0, 42], organ: [0, 40], lantern: [0, 44], hand: [0, 38] };

export const clockText = (seconds) => {
  const s = Math.max(1, Math.round(seconds / 5) * 5);
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')}`;
};

/** Trace a route's points through `map`, a function from metres to pixels. */
export function traceRoute(ctx, route, map, { width = 4, dash = [10, 8] } = {}) {
  if (!route) return;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const path = () => {
    ctx.beginPath();
    route.points.forEach((p, i) => {
      const [x, y] = map(p.x, p.z);
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    });
  };
  path();
  ctx.strokeStyle = 'rgba(255, 246, 222, .92)';
  ctx.lineWidth = width + 4;
  ctx.stroke();
  path();
  ctx.setLineDash(dash);
  ctx.strokeStyle = route.kind === 'ebb' ? EBB : FLOOD;
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.restore();
}

export class ChartTable {
  constructor(image, { choose, close }) {
    this.image = image;
    this.root = document.getElementById('chart');
    this.canvas = document.getElementById('chart-sheet');
    this.list = document.getElementById('chart-list');
    this.note = document.getElementById('chart-note');
    this.choose = choose;
    this.open = false;
    this.size = 0;
    this.canvas.addEventListener('click', (event) => {
      const box = this.canvas.getBoundingClientRect();
      const x = ((event.clientX - box.left) / box.width) * WORLD.half * 2 - WORLD.half;
      const z = ((event.clientY - box.top) / box.height) * WORLD.half * 2 - WORLD.half;
      const place = PLACES.map((p) => [Math.hypot(p.x - x, p.z - z), p]).sort((a, b) => a[0] - b[0])[0];
      if (place[0] < Math.max(place[1].r, 110)) choose(place[1].id);
    });
    document.getElementById('chart-close').addEventListener('click', close);
  }

  show(on) {
    this.open = on;
    this.root.hidden = !on;
  }

  /** Rebuild the list of places beside the sheet. */
  fillList(state) {
    const rows = PLACES.filter((place) => place.lamp || place.id === 'hand').map((place) => {
      const lamp = state.lamps.find(place.id);
      const row = document.createElement('button');
      row.type = 'button';
      row.className = `stop${place.id === state.target ? ' chosen' : ''}${lamp?.lit ? ' lit' : ''}`;
      const icon = document.createElement('canvas');
      drawGlyph(sharpCanvas(icon, 38, 38), place.id, 19, 19, 32, { fill: lamp?.lit ? '#ffcf6b' : PAPER });
      const words = document.createElement('span');
      const name = document.createElement('strong');
      name.textContent = place.name;
      const note = document.createElement('small');
      note.textContent = lamp ? (lamp.lit ? 'Lit' : { any: 'Any tide', ebb: 'Best at ebb', flood: 'Best at flood' }[place.lamp.tide]) : 'The last rope';
      words.append(name, note);
      row.append(icon, words);
      row.addEventListener('click', () => this.choose(place.id));
      return row;
    });
    this.list.replaceChildren(...rows);
  }

  draw(state) {
    const size = Math.floor(Math.min(window.innerHeight - 96, window.innerWidth - 470));
    const ctx = sharpCanvas(this.canvas, size, size);
    const k = size / (WORLD.half * 2);
    const map = (x, z) => [(x + WORLD.half) * k, (z + WORLD.half) * k];
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(this.image.canvas, 0, 0, size, size);

    // Rhumb lines from the rose, faint, as on any honest chart.
    ctx.strokeStyle = 'rgba(34, 38, 74, .1)';
    ctx.lineWidth = 1;
    const [rx, ry] = [size * 0.105, size * 0.885];
    for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx + Math.cos(a) * size * 1.5, ry + Math.sin(a) * size * 1.5);
      ctx.stroke();
    }
    this.drawRose(ctx, rx, ry, size * 0.062);

    // Drowned roads stay dotted, so the ebb can be planned at flood.
    ctx.setLineDash([2, 6]);
    ctx.lineCap = 'round';
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = 'rgba(120, 66, 40, .55)';
    ROADS.forEach((road) => {
      if (state.sea < road.top) return;
      ctx.beginPath();
      road.line.forEach(([x, z], i) => (i ? ctx.lineTo(...map(x, z)) : ctx.moveTo(...map(x, z))));
      ctx.stroke();
    });
    ctx.setLineDash([]);

    traceRoute(ctx, state.routes.flood, map, { width: 4 });
    traceRoute(ctx, state.routes.ebb, map, { width: 4 });
    BLOWHOLES.forEach((h) => drawGlyph(ctx, 'plume', ...map(h.x, h.z), 17, { width: 2.6, ink: '#1f5fa8' }));
    state.glass.spots.forEach((spot) => {
      if (state.glass.seen.has(spot.id) && !state.glass.found.has(spot.id)) drawGlyph(ctx, 'glass', ...map(spot.x, spot.z), 16, { fill: '#7fe6d2' });
    });

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    PLACES.forEach((place) => {
      const [x, y] = map(place.x, place.z);
      const lamp = state.lamps.find(place.id);
      const major = Boolean(LABELS[place.id]);
      const [dx, dy] = LABELS[place.id] ?? (place.id === 'crumbs' ? [-14, -21] : [0, 22]);
      if (lamp?.lit) {
        const glow = ctx.createRadialGradient(x, y, 3, x, y, 40);
        glow.addColorStop(0, 'rgba(255, 196, 84, .95)');
        glow.addColorStop(1, 'rgba(255, 196, 84, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(x - 40, y - 40, 80, 80);
      }
      if (major) drawGlyph(ctx, place.id, x, y, 38, { fill: lamp?.lit ? '#ffcf6b' : place.id === 'hand' ? '#dfe5f2' : PAPER });
      ctx.font = major ? `${Math.max(18, size * 0.029)}px "Young Serif", Georgia, serif` : '700 15px "Alegreya Sans", sans-serif';
      ctx.lineWidth = 5;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(255, 246, 222, .95)';
      ctx.strokeText(place.name, x + dx, y + dy);
      ctx.fillStyle = INK;
      ctx.fillText(place.name, x + dx, y + dy);
    });

    const goal = PLACES.find((place) => place.id === state.target);
    if (goal) {
      const [x, y] = map(goal.x, goal.z);
      ctx.strokeStyle = '#e0452f';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.arc(x, y, 27 + Math.sin(state.clock * 4) * 2, 0, 7);
      ctx.stroke();
    }
    drawGlyph(ctx, 'boat', ...map(state.boat.x, state.boat.z), 27, { fill: '#ff8a68' });
    drawGlyph(ctx, 'you', ...map(state.at.x, state.at.z), 27, { fill: '#ff5a3c', turn: state.heading, ink: '#fff6de', width: 2.4 });
    this.note.replaceChildren(...this.legend(state));
  }

  legend(state) {
    const goal = PLACES.find((place) => place.id === state.target);
    const title = document.createElement('p');
    title.textContent = goal ? `Two ways to ${goal.name}` : 'Click a place to set out for it.';
    if (!goal) return [title];
    return [title, ...['ebb', 'flood'].map((kind) => {
      const row = document.createElement('p');
      row.className = `way ${kind}`;
      const route = state.routes[kind];
      row.textContent = `${kind === 'ebb' ? 'At ebb, on foot' : 'At flood, under sail'}: ${route ? clockText(route.seconds) : 'reading the chart'}`;
      return row;
    })];
  }

  drawRose(ctx, x, y, r) {
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
      const long = i % 2 ? r * 0.62 : r;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(a) * long, y + Math.sin(a) * long);
        ctx.lineTo(x + Math.cos(a + side * 0.39) * r * 0.27, y + Math.sin(a + side * 0.39) * r * 0.27);
        ctx.closePath();
        ctx.fillStyle = side < 0 ? PAPER : INK;
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    }
    ctx.fillStyle = INK;
    ctx.font = '20px "Young Serif", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', x, y - r - 12);
  }
}
