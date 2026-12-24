// Hauling the moon. The keeper leans on a line made fast to the moon's iron ring: pull and she comes
// down with the ebb behind her, pay out and she climbs and the sea climbs after. She is heavy: she
// takes a while to start, and longer to stop.
import { TIDE } from '../config.js';
import { clamp, ease } from '../core/noise.js';
import { air, setHour } from '../render/air.js';

export class MoonLine {
  constructor(level = TIDE.start) {
    this.level = level;
    this.rate = 0;
    this.gift = 1;
    this.strain = 0;
    this.moored = false;
    this.events = [];
    this.apply();
  }

  /** 0 at dead ebb, 1 at high flood. */
  get tide() {
    return (this.level - TIDE.ebb) / (TIDE.flood - TIDE.ebb);
  }

  /** `want` is -1 to haul the moon down, 1 to let her climb, 0 to belay the line. */
  update(dt, want) {
    const top = TIDE.speed * this.gift;
    this.rate = ease(this.rate, want * top, want ? TIDE.spinUp : TIDE.spinDown, dt);
    if (Math.abs(this.rate) < 0.004) this.rate = 0;
    // The last metre is the heaviest: she slows before either stop.
    const room = this.rate < 0 ? this.level - TIDE.ebb : TIDE.flood - this.level;
    const before = this.level;
    this.level = clamp(this.level + this.rate * dt * clamp(0.12 + room / 1.4, 0.12, 1), TIDE.ebb, TIDE.flood);
    if (this.level !== before && (this.level === TIDE.ebb || this.level === TIDE.flood)) {
      this.events.push(this.level === TIDE.ebb ? 'ebb' : 'flood');
      this.rate = 0;
    }
    this.strain = ease(this.strain, want ? 1 : 0, want ? 5 : 3, dt);
    this.apply();
  }

  apply() {
    air.uSea.value = this.level;
    air.uHaul.value = this.rate / TIDE.speed;
    setHour(this.tide);
  }
}

/** What to call the water at a level, and what it opens. */
export function tideName(tide) {
  if (tide < 0.16) return { name: 'Ebb', note: 'sand roads open' };
  if (tide < 0.38) return { name: 'Low water', note: 'sandbars showing' };
  if (tide < 0.62) return { name: 'Slack water', note: 'neither road nor deep' };
  if (tide < 0.86) return { name: 'High water', note: 'reefs covered' };
  return { name: 'Flood', note: 'sail over everything' };
}
