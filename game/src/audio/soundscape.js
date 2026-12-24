// Every sound, made here from noise and sine: surf that follows the tide, wind that follows your
// speed, the groan of the moon-rope, bells for the lamps, and a slow tune that changes with the water.

const EBB_NOTES = [220, 246.94, 293.66, 329.63, 392, 440, 587.33];
const FLOOD_NOTES = [196, 233.08, 261.63, 311.13, 349.23, 466.16, 523.25];

export class Soundscape {
  constructor() {
    this.context = null;
    this.muted = false;
    this.nextNote = 0;
    this.step = 0;
  }

  /** Browsers only allow sound after a click, so this is called from one. */
  start() {
    if (this.context) {
      this.context.resume();
      return;
    }
    const Maker = window.AudioContext ?? window.webkitAudioContext;
    if (!Maker) return;
    const context = new Maker();
    this.context = context;
    this.master = context.createGain();
    this.master.gain.value = 0.55;
    const guard = context.createDynamicsCompressor();
    this.master.connect(guard).connect(context.destination);

    const long = context.sampleRate * 3;
    this.noise = context.createBuffer(1, long, context.sampleRate);
    const samples = this.noise.getChannelData(0);
    for (let i = 0; i < long; i += 1) samples[i] = Math.random() * 2 - 1;

    this.echo = this.makeEcho();
    this.surf = this.bed('lowpass', 420, 0.5);
    this.hiss = this.bed('bandpass', 2600, 0.4);
    this.wind = this.bed('bandpass', 500, 1.1);
    this.groan = this.bed('bandpass', 96, 9);
    this.drone = context.createOscillator();
    this.drone.type = 'triangle';
    this.drone.frequency.value = 55;
    this.droneGain = context.createGain();
    this.droneGain.gain.value = 0;
    this.drone.connect(this.droneGain).connect(this.master);
    this.drone.start();
  }

  makeEcho() {
    const { context } = this;
    const send = context.createGain();
    const delay = context.createDelay(1.5);
    delay.delayTime.value = 0.42;
    const back = context.createGain();
    back.gain.value = 0.46;
    const dull = context.createBiquadFilter();
    dull.type = 'lowpass';
    dull.frequency.value = 1900;
    send.connect(delay).connect(dull).connect(back).connect(delay);
    dull.connect(this.master);
    return send;
  }

  /** A loop of filtered noise with its own volume. */
  bed(type, frequency, q) {
    const { context } = this;
    const source = context.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const gain = context.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(this.master);
    source.start(0, Math.random() * 2);
    return { filter, gain };
  }

  toggle() {
    this.muted = !this.muted;
    if (this.context) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.55, this.context.currentTime, 0.05);
    return this.muted;
  }

  /** A struck or plucked note. */
  note(frequency, { level = 0.2, long = 1.6, type = 'sine', echo = 0.5, attack = 0.006, slide = 1, when = 0 } = {}) {
    if (!this.context) return;
    const { context } = this;
    const at = context.currentTime + when;
    const voice = context.createOscillator();
    voice.type = type;
    voice.frequency.setValueAtTime(frequency, at);
    if (slide !== 1) voice.frequency.exponentialRampToValueAtTime(frequency * slide, at + long * 0.8);
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(level, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + long);
    voice.connect(gain);
    gain.connect(this.master);
    if (echo) {
      const send = context.createGain();
      send.gain.value = echo;
      gain.connect(send).connect(this.echo);
    }
    voice.start(at);
    voice.stop(at + long + 0.05);
  }

  /** A short breath of noise: steps, splashes, cloth. */
  puff(frequency, { level = 0.2, long = 0.16, q = 0.9, slide = 0.6, type = 'bandpass' } = {}) {
    if (!this.context) return;
    const { context } = this;
    const at = context.currentTime;
    const source = context.createBufferSource();
    source.buffer = this.noise;
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(frequency, at);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, frequency * slide), at + long);
    const gain = context.createGain();
    gain.gain.setValueAtTime(level, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + long);
    source.connect(filter).connect(gain).connect(this.master);
    source.start(at, Math.random() * 2, long + 0.05);
  }

  bell(root = 392, level = 0.22) {
    [1, 2.01, 2.74, 4.07, 5.4].forEach((ratio, i) => this.note(root * ratio, { level: level / (i + 1), long: 4.2 / (1 + i * 0.6), echo: 0.7 }));
  }

  /** Sounds by name, for events the game reports. */
  play(name) {
    const sounds = {
      step: () => this.puff(700 + Math.random() * 300, { level: 0.05, long: 0.07 }),
      sand: () => this.puff(1500 + Math.random() * 500, { level: 0.045, long: 0.1, q: 0.5 }),
      wade: () => this.puff(900 + Math.random() * 500, { level: 0.09, long: 0.2, slide: 1.8 }),
      jump: () => this.puff(500, { level: 0.08, long: 0.14, slide: 2 }),
      land: () => this.puff(260, { level: 0.16, long: 0.12 }),
      'land-hard': () => this.puff(150, { level: 0.42, long: 0.24 }),
      climb: () => this.puff(420, { level: 0.1, long: 0.2, slide: 1.5 }),
      kite: () => { this.puff(900, { level: 0.2, long: 0.34, slide: 0.4 }); this.puff(260, { level: 0.24, long: 0.2 }); },
      fold: () => this.puff(700, { level: 0.1, long: 0.2, slide: 0.5 }),
      splash: () => { this.puff(1200, { level: 0.34, long: 0.6, slide: 0.35, q: 0.4 }); this.puff(260, { level: 0.24, long: 0.3 }); },
      plume: () => this.puff(420, { level: 0.42, long: 1.4, slide: 3.4, q: 0.4 }),
      ground: () => this.puff(240, { level: 0.34, long: 0.6, q: 0.5 }),
      bump: () => { this.puff(170, { level: 0.42, long: 0.2 }); this.note(92, { level: 0.2, long: 0.3, type: 'triangle', echo: 0.2 }); },
      board: () => this.note(150, { level: 0.2, long: 0.25, type: 'triangle', slide: 0.8, echo: 0.2 }),
      whistle: () => { this.note(880, { level: 0.12, long: 0.28, slide: 1.5, echo: 0.8 }); this.note(1320, { level: 0.12, long: 0.5, slide: 0.74, when: 0.24, echo: 0.8 }); },
      glass: () => [784, 1174.7, 1568].forEach((f, i) => this.note(f, { level: 0.12, long: 1.2, when: i * 0.07, echo: 0.7 })),
      gift: () => [392, 493.9, 587.3, 784].forEach((f, i) => this.note(f, { level: 0.16, long: 1.8, when: i * 0.12, type: 'triangle' })),
      lamp: () => { this.bell(293.66, 0.3); [440, 587.3, 880].forEach((f, i) => this.note(f, { level: 0.13, long: 2.6, when: 0.4 + i * 0.22 })); },
      stop: () => { this.note(65, { level: 0.4, long: 1.4, slide: 0.7, echo: 0.5 }); this.bell(196, 0.12); },
      moor: () => { this.bell(146.8, 0.4); [293.7, 370, 440, 587.3, 740, 880].forEach((f, i) => this.note(f, { level: 0.15, long: 4, when: 0.5 + i * 0.3 })); },
      talk: () => this.note(330 + Math.random() * 90, { level: 0.08, long: 0.18, type: 'triangle', echo: 0.2 }),
      paper: () => this.puff(2400, { level: 0.09, long: 0.16, slide: 0.5, q: 0.4 }),
    };
    sounds[name]?.();
  }

  /** Follow the world: `tide` 0..1, `speed` in m/s, `strain` on the rope, `shore` 0..1 near water. */
  update(dt, { tide, speed, strain, rate, shore, clock }) {
    if (!this.context) return;
    const now = this.context.currentTime;
    const set = (param, value, slow = 0.3) => param.setTargetAtTime(value, now, slow);
    const swell = 0.5 + 0.5 * Math.sin(clock * 0.55);
    set(this.surf.gain.gain, shore * (0.1 + 0.13 * swell) + Math.abs(rate) * 0.09);
    set(this.surf.filter.frequency, 320 + tide * 260 + Math.abs(rate) * 260);
    set(this.hiss.gain.gain, shore * (0.012 + 0.026 * swell * swell));
    set(this.wind.gain.gain, Math.min(0.24, 0.012 + speed * speed * 0.00042));
    set(this.wind.filter.frequency, 360 + speed * 26);
    set(this.groan.gain.gain, strain * (0.7 + 0.5 * Math.sin(clock * 5.2)), 0.08);
    set(this.groan.filter.frequency, 84 + Math.abs(rate) * 26 + 10 * Math.sin(clock * 2.3), 0.1);
    set(this.droneGain.gain, strain * 0.085, 0.4);
    set(this.drone.frequency, 73.4 - rate * 9, 0.4);

    this.nextNote -= dt;
    if (this.nextNote > 0) return;
    const scale = tide < 0.5 ? EBB_NOTES : FLOOD_NOTES;
    this.step += 1;
    const pick = scale[(this.step * 3 + Math.floor(Math.random() * 3)) % scale.length];
    this.note(pick, { level: 0.052, long: 2.8, type: 'triangle', echo: 0.8, attack: 0.02 });
    if (this.step % 4 === 0) this.note(scale[0] / 2, { level: 0.06, long: 5, echo: 0.4, attack: 0.4 });
    if (this.step % 7 === 0) this.note(pick * 1.5, { level: 0.03, long: 2.4, when: 0.4, echo: 0.9 });
    this.nextNote = [0.75, 1.5, 0.75, 2.25, 1.5, 3][this.step % 6];
  }
}
