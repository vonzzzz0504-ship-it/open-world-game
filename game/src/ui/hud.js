// Everything drawn over the game while you play: the task slip, the compass, the tide gauge, the small
// chart, prompts, speech and news. Canvas parts are drawn here; words live in index.html's elements.
import { GIFTS, WORLD } from '../config.js';
import { clamp, turnTo } from '../core/noise.js';
import { tideName } from '../tide/moonLine.js';
import { PLACES, placeById } from '../world/atlas.js';
import { clockText, traceRoute } from './chartTable.js';
import { drawGlyph, sharpCanvas } from './glyphs.js';

const INK = '#22264a';
const PAPER = '#fbeed2';
const MAP_SIZE = 208;
const MAP_REACH = 330;
const LAMP_IDS = PLACES.filter((place) => place.lamp).map((place) => place.id);

const byId = (id) => document.getElementById(id);

/** Change an element's words only when they differ, so the page is not laid out every frame. */
function say(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

export class Hud {
  constructor(image) {
    this.image = image;
    this.root = byId('hud');
    this.compass = byId('compass');
    this.gauge = byId('gauge');
    this.map = byId('minimap');
    this.newsClock = 0;
    this.queue = [];
    this.speechClock = 0;
    this.frame = 0;
  }

  show(on) {
    this.root.hidden = !on;
  }

  /** Queue a piece of news: a headline and a line under it. */
  news(title, text = '') {
    this.queue.push({ title, text });
  }

  speech(name, line, more) {
    say(byId('speech-name'), name);
    say(byId('speech-line'), line);
    byId('speech-more').hidden = !more;
    byId('speech').hidden = false;
    this.speechClock = 4 + line.length * 0.055;
  }

  hush() {
    byId('speech').hidden = true;
    this.speechClock = 0;
  }

  update(dt, state) {
    this.frame += 1;
    this.updateNews(dt);
    if (this.speechClock > 0) {
      this.speechClock -= dt;
      if (this.speechClock <= 0) this.hush();
    }
    this.updateTask(state);
    this.updatePrompt(state);
    this.drawCompass(state);
    this.drawGauge(state);
    if (this.frame % 2 === 0 || state.still) this.drawMap(state);
    const found = state.glass.found.size;
    say(byId('glass-count'), `${found} of ${state.glass.spots.length}`);
    const next = GIFTS.find((gift) => gift.at > found);
    say(byId('glass-next'), next ? `${next.name} at ${next.at}` : 'Every gift is yours');
  }

  updateNews(dt) {
    const slip = byId('news');
    this.newsClock -= dt;
    if (this.newsClock > 0) return;
    const item = this.queue.shift();
    slip.classList.toggle('shown', Boolean(item));
    if (!item) return;
    say(byId('news-title'), item.title);
    say(byId('news-text'), item.text);
    this.newsClock = 4.6;
  }

  updateTask(state) {
    const lit = state.lamps.litCount;
    const goal = state.target ? placeById(state.target) : null;
    say(byId('task-title'), state.moored ? 'The moon is moored' : lit === 6 ? 'Moor the moon' : `Light the six lamps: ${lit} of 6`);
    say(byId('task-place'), goal ? goal.name : 'Open the chart (M)');
    const hint = state.coach ?? (goal?.id === 'hand' ? (lit === 6 ? 'Climb the wrist and tie the last rope.' : 'Not yet: all six lamps come first.') : goal?.lamp?.hint ?? goal?.blurb ?? 'Pick somewhere to go.');
    say(byId('task-hint'), hint);
    for (const kind of ['ebb', 'flood']) {
      const row = byId(`way-${kind}`);
      const route = goal && state.routes[kind];
      row.hidden = !route;
      if (route) say(row.lastElementChild, clockText(route.seconds));
      row.classList.toggle('now', state.routeKind === kind);
    }
    const key = `${LAMP_IDS.map((id) => (state.lamps.find(id).lit ? 1 : 0)).join('')}${state.target}`;
    if (key === this.lampKey) return;
    this.lampKey = key;
    const ctx = sharpCanvas(byId('task-lamps'), 300, 46);
    ctx.clearRect(0, 0, 300, 46);
    LAMP_IDS.forEach((id, i) => {
      const x = 25 + i * 50;
      const on = state.lamps.find(id).lit;
      ctx.beginPath();
      ctx.arc(x, 23, 20, 0, 7);
      ctx.fillStyle = on ? '#ffc65a' : 'rgba(34, 38, 74, .1)';
      ctx.fill();
      if (id === state.target) {
        ctx.strokeStyle = '#e0452f';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      drawGlyph(ctx, id, x, 23, 27, { fill: on ? '#fff6de' : PAPER });
    });
  }

  updatePrompt(state) {
    const slip = byId('prompt');
    slip.hidden = !state.prompt || this.speechClock > 0;
    if (state.prompt) {
      say(byId('prompt-key'), state.prompt.key);
      say(byId('prompt-text'), state.prompt.text);
      byId('prompt-fill').style.width = `${Math.round((state.prompt.held ?? 0) * 100)}%`;
    }
    const keys = byId('keys');
    const list = state.keys.map(([key, text]) => `${key}\t${text}`).join('\n');
    if (list === this.keyList) return;
    this.keyList = list;
    keys.replaceChildren(...state.keys.map(([key, text]) => {
      const row = document.createElement('p');
      const cap = document.createElement('kbd');
      cap.textContent = key;
      row.append(cap, text);
      return row;
    }));
  }

  drawCompass(state) {
    const width = 560;
    const ctx = sharpCanvas(this.compass, width, 74);
    ctx.clearRect(0, 0, width, 74);
    const spread = 1.15;
    const place = (bearing) => width / 2 + (turnTo(state.view, bearing) / spread) * (width / 2);
    const fade = (x) => clamp((width / 2 - Math.abs(x - width / 2)) / 70, 0, 1);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < 48; i += 1) {
      const x = place((i / 48) * Math.PI * 2);
      if (x < 0 || x > width) continue;
      ctx.globalAlpha = fade(x) * 0.8;
      ctx.fillStyle = PAPER;
      ctx.fillRect(x - 1, 10, 2, i % 6 === 0 ? 12 : 6);
    }
    ['N', 'E', 'S', 'W'].forEach((name, i) => {
      const x = place((i / 4) * Math.PI * 2);
      if (x < 0 || x > width) return;
      ctx.globalAlpha = fade(x);
      ctx.font = '22px "Young Serif", Georgia, serif';
      ctx.lineWidth = 4;
      ctx.strokeStyle = INK;
      ctx.lineJoin = 'round';
      ctx.strokeText(name, x, 34);
      ctx.fillStyle = PAPER;
      ctx.fillText(name, x, 34);
    });
    const marks = PLACES.filter((p) => p.lamp || p.id === 'hand' || p.id === 'home')
      .map((p) => ({ p, far: Math.hypot(p.x - state.at.x, p.z - state.at.z) }))
      .sort((a, b) => b.far - a.far);
    marks.sort((a, b) => (a.p.id === state.target) - (b.p.id === state.target));
    for (const { p, far } of marks) {
      if (far < 30) continue;
      const x = place(Math.atan2(p.x - state.at.x, state.at.z - p.z));
      if (x < 12 || x > width - 12) continue;
      const chosen = p.id === state.target;
      const lit = state.lamps.find(p.id)?.lit;
      ctx.globalAlpha = fade(x) * (chosen ? 1 : 0.85);
      ctx.beginPath();
      ctx.arc(x, 36, chosen ? 19 : 14, 0, 7);
      ctx.fillStyle = lit ? '#ffc65a' : PAPER;
      ctx.fill();
      ctx.lineWidth = chosen ? 3.5 : 2;
      ctx.strokeStyle = chosen ? '#e0452f' : INK;
      ctx.stroke();
      drawGlyph(ctx, p.id, x, 36, chosen ? 26 : 19, { fill: '#fff' });
      if (chosen) {
        ctx.font = '700 18px "Alegreya Sans", sans-serif';
        ctx.lineWidth = 4;
        ctx.strokeStyle = INK;
        const text = far > 950 ? `${(far / 1000).toFixed(1)} km` : `${Math.round(far / 10) * 10} m`;
        ctx.strokeText(text, x, 65);
        ctx.fillStyle = '#fff6de';
        ctx.fillText(text, x, 65);
      }
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ff7a55';
    ctx.beginPath();
    ctx.moveTo(width / 2 - 7, 1);
    ctx.lineTo(width / 2 + 7, 1);
    ctx.lineTo(width / 2, 11);
    ctx.fill();
  }

  /** A tall glass: the sea stands in it at its true height and the moon rides the line above. */
  drawGauge(state) {
    const [width, height] = [150, 306];
    const ctx = sharpCanvas(this.gauge, width, height);
    ctx.clearRect(0, 0, width, height);
    const [left, wide, top, bottom] = [88, 44, 46, 276];
    const y = (t) => bottom - t * (bottom - top);
    const level = y(state.tide);
    ctx.beginPath();
    ctx.roundRect(left, top - 24, wide, bottom - top + 44, 22);
    ctx.fillStyle = 'rgba(251, 238, 210, .94)';
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = state.tide < 0.5 ? '#2f7f95' : '#2a5c96';
    ctx.beginPath();
    ctx.moveTo(left - 4, height);
    for (let x = left - 4; x <= left + wide + 4; x += 4) ctx.lineTo(x, level + Math.sin(x * 0.22 + state.clock * 3) * 2.2);
    ctx.lineTo(left + wide + 4, height);
    ctx.fill();
    ctx.restore();
    ctx.beginPath();
    ctx.roundRect(left, top - 24, wide, bottom - top + 44, 22);
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.font = '700 18px "Alegreya Sans", sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (const [t, name] of [[1, 'Flood'], [0.5, 'Slack'], [0, 'Ebb']]) {
      ctx.fillStyle = INK;
      ctx.fillRect(left - 7, y(t) - 1.5, 10, 3);
      ctx.lineWidth = 4.5;
      ctx.strokeText(name, left - 13, y(t));
      ctx.fillStyle = PAPER;
      ctx.fillText(name, left - 13, y(t));
    }
    // The moon sits at the waterline, because that is the whole idea.
    const mx = left + wide / 2;
    ctx.beginPath();
    ctx.arc(mx, level - 1, 17, 0, 7);
    ctx.fillStyle = state.tide < 0.5 ? '#ffe0a6' : '#f3f7ff';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(mx, level + 11, 4.5, 0, 7);
    ctx.stroke();
    if (Math.abs(state.rate) > 0.05) {
      const way = Math.sign(state.rate);
      ctx.fillStyle = '#e0452f';
      for (let i = 0; i < 2; i += 1) {
        const ay = level - way * (30 + i * 11 + ((state.clock * 14) % 8));
        ctx.beginPath();
        ctx.moveTo(mx - 9, ay);
        ctx.lineTo(mx + 9, ay);
        ctx.lineTo(mx, ay - way * 9);
        ctx.fill();
      }
    }
    const { name, note } = tideName(state.tide);
    const metres = state.sea.toFixed(1).replace('-', '\u2212');
    say(byId('tide-name'), `${name}, ${metres} m`);
    say(byId('tide-note'), note);
  }

  drawMap(state) {
    const ctx = sharpCanvas(this.map, MAP_SIZE, MAP_SIZE);
    const middle = MAP_SIZE / 2;
    const k = middle / MAP_REACH;
    const map = (x, z) => [middle + (x - state.at.x) * k, middle + (z - state.at.z) * k];
    ctx.clearRect(0, 0, MAP_SIZE, MAP_SIZE);
    ctx.save();
    ctx.beginPath();
    ctx.arc(middle, middle, middle - 3, 0, 7);
    ctx.fillStyle = '#2e688a';
    ctx.fill();
    ctx.clip();
    const [x0, z0] = map(-WORLD.half, -WORLD.half);
    const size = WORLD.half * 2 * k;
    ctx.drawImage(this.image.canvas, x0, z0, size, size);
    traceRoute(ctx, state.routes[state.routeKind], map, { width: 4, dash: [8, 7] });
    state.glass.spots.forEach((spot) => {
      if (state.glass.seen.has(spot.id) && !state.glass.found.has(spot.id)) drawGlyph(ctx, 'glass', ...map(spot.x, spot.z), 17, { fill: '#7fe6d2' });
    });
    PLACES.forEach((place) => {
      const lamp = state.lamps.find(place.id);
      if (lamp || place.id === 'hand') drawGlyph(ctx, place.id, ...map(place.x, place.z), 28, { fill: lamp?.lit ? '#ffc65a' : PAPER });
    });
    drawGlyph(ctx, 'boat', ...map(state.boat.x, state.boat.z), 24, { fill: '#ff8a68' });
    ctx.restore();
    const goal = state.target && placeById(state.target);
    if (goal) {
      const [gx, gy] = map(goal.x, goal.z);
      const far = Math.hypot(gx - middle, gy - middle);
      if (far > middle - 16) {
        const a = Math.atan2(gy - middle, gx - middle);
        drawGlyph(ctx, 'you', middle + Math.cos(a) * (middle - 13), middle + Math.sin(a) * (middle - 13), 18, { fill: '#e0452f', ink: '#fff6de', turn: a + Math.PI / 2 });
      }
    }
    drawGlyph(ctx, 'you', middle, middle, 25, { fill: '#ff5a3c', ink: '#fff6de', turn: state.heading, width: 2.6 });
    ctx.beginPath();
    ctx.arc(middle, middle, middle - 3, 0, 7);
    ctx.lineWidth = 5;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = PAPER;
    ctx.stroke();
  }
}

