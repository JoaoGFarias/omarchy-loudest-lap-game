import { pitch, curve, guard, larder } from './dsp.js';
import { PLACE_DB, PARTS } from './song.js';
import { soundFor, notesOf } from './pantry.js';
// ---- The band: Web Audio. It gets bars from song.js and makes them sound. No sample files: larder() works every sound out. ----
const db = v => 10 ** (v / 20);

// Works the sounds out bit by bit: call step(ms) once per picture until it returns true. want(sort) puts what is left
// into another order; stock(map) takes in sounds that were kept; ready(name, samples) hears of each new one.
export function kitchen(rate = 48000, ready = () => {}) {
  const jobs = new Map(larder(rate));
  const pantry = new Map();
  const all = jobs.size;
  let list = [...jobs.keys()];
  let now = null;
  let name = '';
  const put = (key, samples) => {
    const buffer = new AudioBuffer({ length: samples.length, numberOfChannels: 1, sampleRate: rate });
    buffer.copyToChannel(samples, 0);
    pantry.set(key, buffer);
  };
  return {
    pantry,
    rate,
    get done() {
      return pantry.size / all;
    },
    want(sort) {
      list = sort(list);
    },
    stock(kept) {
      for (const [key, samples] of kept) if (jobs.has(key) && !pantry.has(key) && samples instanceof Float32Array) put(key, samples);
    },
    step(ms) {
      const until = performance.now() + ms;
      while (performance.now() < until) {
        if (!now) {
          name = list.shift();
          if (!name) return true;
          if (pantry.has(name)) continue;
          now = jobs.get(name)();
        }
        const r = now.next();
        if (!r.done) continue;
        now = null;
        if (!pantry.has(name)) {
          put(name, r.value);
          ready(name, r.value);
        }
      }
      return pantry.size === all;
    },
  };
}

// Loudness of each instrument before the mix, set by measuring: see scripts/measure.mjs.
const LEVEL = { wall: 0.107, solo: 0.1, bass: 0.7, keys: 0.32, drums: 1 };
const KIT = {
  kick: [1, 0],
  snare: [0.8, 0.05],
  hat: [0.5, -0.35],
  open: [0.5, -0.35],
  ride: [0.46, 0.4],
  crash: [0.6, 0.3],
  high: [0.75, -0.25],
  mid: [0.75, 0.1],
  floor: [0.85, 0.35],
  stick: [0.5, 0],
};

export function createBand(ctx, pantry, { out = ctx.destination, bare = false } = {}) {
  const node = (kind, set = {}, ...to) => {
    const n = ctx[`create${kind}`]();
    for (const [k, v] of Object.entries(set)) {
      if (n[k] instanceof AudioParam) n[k].value = v;
      else n[k] = v;
    }
    for (const t of to) n.connect(t);
    return n;
  };
  const chain = (...nodes) => {
    nodes.reduce((a, b) => (a.connect(b), b));
    return nodes[0];
  };
  const eq = (type, frequency, Q = 0.707, gain = 0) => node('BiquadFilter', { type, frequency, Q, gain });
  const amp = gain => node('Gain', { gain });
  let hands = []; // what is being held down, as [gain, when it ends]
  const curves = {};
  const shaper = (drive, lean = 0, oversample = '4x') =>
    node('WaveShaper', { curve: (curves[`${drive} ${lean}`] ??= curve(drive, lean)), oversample });
  const box = name => {
    const c = ctx.createConvolver();
    c.normalize = false;
    c.buffer = pantry.get(`cab ${name}`);
    return c;
  };
  const pan = v => node('StereoPanner', { pan: v });

  // The mix: a gentle compressor that glues, then a guard that nothing gets past.
  const volume = amp(1);
  const bus = amp(1);
  const roomIn = amp(1);
  if (bare) bus.connect(out);
  else
    chain(
      bus,
      node('DynamicsCompressor', { threshold: -16, knee: 10, ratio: 2.5, attack: 0.012, release: 0.16 }),
      amp(0.9),
      node('WaveShaper', { curve: guard() }),
      volume,
      out,
    );
  {
    const c = ctx.createConvolver();
    const two = new AudioBuffer({ length: pantry.get('room.0').length, numberOfChannels: 2, sampleRate: pantry.get('room.0').sampleRate });
    for (const s of [0, 1]) two.copyToChannel(pantry.get(`room.${s}`).getChannelData(0), s);
    c.normalize = false;
    c.buffer = two;
    chain(roomIn, c, bus);
  }
  const part = {};
  for (const [name, wet] of [
    ['guitar', 0.07],
    ['bass', 0],
    ['drums', 0.2],
    ['keys', 0.12],
  ]) {
    const cut = amp(1);
    const place = amp(1);
    const input = amp(1);
    chain(input, cut, place, bus);
    if (wet) chain(place, amp(wet), roomIn);
    part[name] = { input, cut, place };
  }

  // ---- Guitars: left, right and solo. Strings into two stages of heavy gain, with the low end cut before and put back after, and the middle scooped out.
  const soloBus = amp(1);
  const echo = node('Delay', { delayTime: 0.3 });
  const again = amp(0.3);
  const echoOut = amp(0.2);
  chain(soloBus, part.guitar.input);
  chain(soloBus, echo, eq('lowpass', 2600), echoOut, part.guitar.input);
  chain(echo, again, echo);
  const wall = (level, to, drive = 32) =>
    chain(
      amp(0.75),
      eq('highpass', 160, 0.8),
      eq('peaking', 1100, 0.6, 6),
      shaper(drive, 0.2),
      eq('highpass', 120),
      eq('lowpass', 5200),
      amp(0.8),
      shaper(6, 0, '2x'),
      eq('peaking', 650, 0.7, -5),
      box('wall'),
      amp(level),
      to,
    );
  const rig = {
    left: wall(LEVEL.wall, chain(pan(-1), part.guitar.input)),
    right: wall(LEVEL.wall, chain(pan(1), part.guitar.input)),
    solo: wall(LEVEL.solo, soloBus, 34),
  };

  // Bend, slide, vibrato and the small sharpness of a hard stroke, all on the pitch in cents.
  function movePitch(param, base, event, t, long, wobble) {
    const sharp = event.kind === 'ring' ? 7 * (event.hard ? 1.5 : 1) : 0;
    if (event.slide) {
      param.setValueAtTime(base - 200, t);
      param.linearRampToValueAtTime(base - 200, t + 0.02);
      param.linearRampToValueAtTime(base, t + 0.09);
    } else if (event.bend) {
      const by = Math.min(0.17, long * 0.5);
      param.setValueAtTime(base, t);
      param.setValueAtTime(base, t + 0.03);
      param.linearRampToValueAtTime(base + event.bend * 60, t + 0.03 + by * 0.5);
      param.linearRampToValueAtTime(base + event.bend * 100, t + 0.03 + by);
    } else {
      param.setValueAtTime(base + sharp, t);
      param.setTargetAtTime(base, t, 0.06);
    }
    if (event.fall && long > 0.2) {
      param.setValueAtTime(base + event.bend * 100, t + long - 0.14);
      param.linearRampToValueAtTime(base + event.bend * 100 - 500, t + long);
    }
    if (wobble) wobble.connect(param);
  }
  function vibrato(event, t, long, depth, speed) {
    if (!event.vibrato || long < 0.35) return null;
    const o = node('Oscillator', { frequency: speed });
    const g = amp(0);
    g.gain.setValueAtTime(0, t + 0.2);
    g.gain.linearRampToValueAtTime(depth, t + 0.45);
    chain(o, g);
    o.start(t);
    o.stop(t + long + 0.1);
    return g;
  }
  // One stroke on the strings. They sound a few milliseconds apart, as a pick crosses them, and are damped at the end.
  function strum(input, event, t, force, take, solo) {
    const long = event.long;
    const wob = vibrato(event, t, long, solo ? 28 : 9, solo ? 5.6 : 5);
    const off = solo ? 0 : take ? 5 : -5;
    const hand = amp(0);
    hand.gain.setValueAtTime(1, t);
    hand.gain.setValueAtTime(1, Math.max(t, t + long - 0.012));
    hand.gain.setTargetAtTime(0, t + long - 0.012, 0.007);
    hand.connect(input);
    hands.push([hand, t + long]);
    notesOf(event).forEach((note, i) => {
      const at = t + i * (event.kind === 'mute' ? 0.002 : 0.0045);
      const src = ctx.createBufferSource();
      const sound = soundFor(event, note, take);
      const base = off + sound.off * 100;
      src.buffer = pantry.get(sound.name) ?? pantry.get(soundFor(event, note).name);
      movePitch(src.detune, base, event, at, long, wob);
      chain(src, amp(force * (solo ? 0.8 : i ? 0.42 : 0.5)), hand);
      src.start(at);
      src.stop(t + long + 0.06);
    });
  }

  // ---- Bass: the low end clean, the top end dirty.
  const bassIn = amp(0.8);
  const bassSum = amp(LEVEL.bass);
  chain(bassIn, eq('lowpass', 260), shaper(1.6, 0, 'none'), bassSum);
  chain(bassIn, eq('highpass', 420), amp(1.2), shaper(6, 0.3, '2x'), box('bass'), amp(0.4), bassSum);
  bassSum.connect(part.bass.input);
  function pluckBass(event, t, force) {
    const wob = vibrato(event, t, event.long, 18, 5);
    const hand = amp(1);
    hand.gain.setValueAtTime(1, Math.max(t, t + event.long - 0.02));
    hand.gain.setTargetAtTime(0, t + event.long - 0.02, 0.01);
    hand.connect(bassIn);
    hands.push([hand, t + event.long]);
    for (const note of event.notes) {
      const sound = soundFor(event, note);
      const src = ctx.createBufferSource();
      src.buffer = pantry.get(sound.name);
      movePitch(src.detune, sound.off * 100, event, t, event.long, wob);
      chain(src, amp(force * 0.8), hand);
      src.start(t);
      src.stop(t + event.long + 0.08);
    }
  }

  // ---- Keys: an organ of sine waves through a turning loudspeaker, a little overdriven.
  const pipes = (...draw) => {
    const re = new Float32Array(17);
    const im = new Float32Array(17);
    [1, 2, 3, 4, 6, 8, 10, 12, 16].forEach((h, i) => {
      im[h] = (draw[i] ?? 0) / 8;
    });
    return ctx.createPeriodicWave(re, im, { disableNormalization: true });
  };
  const comp = pipes(6, 8, 6, 4, 2, 2);
  const tune = pipes(7, 8, 8, 6, 3, 5, 1, 1, 4);
  const keysIn = amp(0.3);
  const keysOut = amp(LEVEL.keys);
  const hot = shaper(2.6, 0.2, '2x');
  {
    const hp = eq('highpass', 90);
    const lp = eq('lowpass', 5200);
    chain(keysIn, hp, hot, lp);
    for (const side of [-1, 1]) {
      const d = node('Delay', { delayTime: 0.003, maxDelayTime: 0.02 });
      const g = amp(0.85);
      const swing = amp(0.00028 * side);
      const beat_ = amp(0.16 * side);
      const o = node('Oscillator', { frequency: 6.3 });
      chain(o, swing);
      swing.connect(d.delayTime);
      chain(o, beat_);
      beat_.connect(g.gain);
      o.start();
      chain(lp, d, g, pan(side * 0.6), keysOut);
    }
  }
  keysOut.connect(part.keys.input);
  function press(event, t, force, solo) {
    const wide = Math.sqrt(3 / (event.notes.length + 1));
    const hand = amp(0);
    hand.gain.setValueAtTime(0, t);
    hand.gain.linearRampToValueAtTime(force * (solo ? 0.58 : 0.42) * wide, t + 0.005);
    hand.gain.setValueAtTime(force * (solo ? 0.58 : 0.42) * wide, Math.max(t + 0.006, t + event.long - 0.02));
    hand.gain.setTargetAtTime(0, Math.max(t + 0.006, t + event.long - 0.02), 0.009);
    hand.connect(keysIn);
    hands.push([hand, t + event.long]);
    const wob = vibrato(event, t, event.long, 8, 6.3);
    for (const note of event.notes) {
      const o = ctx.createOscillator();
      o.setPeriodicWave(solo ? tune : comp);
      o.frequency.value = pitch(note) / 2;
      if (event.bend || event.slide || event.fall) movePitch(o.detune, 0, { ...event, kind: '' }, t, event.long, null);
      wob?.connect(o.detune);
      o.connect(hand);
      o.start(t);
      o.stop(t + event.long + 0.08);
    }
  }

  // ---- Drums
  const kitBus = amp(LEVEL.drums);
  kitBus.connect(part.drums.input);
  const drum = {};
  const turn = {};
  let ringing = null;
  for (const [name, [level, side]] of Object.entries(KIT)) {
    drum[name] = amp(level);
    chain(drum[name], pan(side), kitBus);
  }
  function hit(name, t, force) {
    const many = pantry.has(`${name}.2`) ? 3 : 1;
    const v = (turn[name] = ((turn[name] ?? -1) + 1) % many);
    const src = ctx.createBufferSource();
    const g = amp(force * force);
    src.buffer = pantry.get(`${name}.${v}`);
    src.detune.value = (force - 0.85) * 60;
    if (name === 'hat' && ringing) {
      ringing.gain.setTargetAtTime(0, t, 0.012);
      ringing = null;
    }
    if (name === 'open') ringing = g;
    chain(src, g, drum[name]);
    src.start(t);
  }

  // ---- What the page calls
  let queue = [];
  return {
    part,
    volume,
    bus,
    // Hand over a bar that starts at t. Its notes wait here until pump() sends them, just before they sound.
    play(bar, t) {
      for (const e of bar.events) e.takes.forEach((take, k) => queue.push({ e, k, t: t + take.at, force: take.force }));
      queue.sort((a, b) => a.t - b.t);
      bar.order.forEach((name, i) => part[name].place.gain.setTargetAtTime(db(PLACE_DB[i]), Math.max(ctx.currentTime, t - 0.01), 0.02));
      for (const name of PARTS) if (!bar.out.includes(name)) this.hush(name, false, t);
      echo.delayTime.setTargetAtTime((bar.seconds * 3) / 16, t, 0.05);
    },
    pump(until) {
      let late = 0;
      hands = hands.filter(h => h[1] > ctx.currentTime);
      while (queue.length && queue[0].t < until) {
        const { e, k, t, force } = queue.shift();
        if (t < ctx.currentTime - 0.03) {
          late++;
          continue;
        }
        const at = Math.max(t, ctx.currentTime);
        if (e.part === 'drums') hit(e.voice, at, force);
        else if (e.part === 'bass') pluckBass(e, at, e.voice === 'solo' ? force * 1.2 : force);
        else if (e.part === 'keys') press(e, at, force, e.voice === 'solo');
        else strum(e.voice === 'solo' ? rig.solo : k ? rig.right : rig.left, e, at, force, k, e.voice === 'solo');
      }
      return late;
    },
    // A wrecked van's part is gone at once, and with it what it still had to play.
    hush(name, quiet, t = ctx.currentTime) {
      const g = part[name].cut.gain;
      if (quiet) g.cancelScheduledValues(t);
      g.setTargetAtTime(quiet ? 0 : 1, t, 0.012);
      if (quiet) queue = queue.filter(q => q.e.part !== name);
    },
    // Everybody takes their hands off: nothing rings on after a pause.
    stop() {
      queue = [];
      const t = ctx.currentTime;
      for (const [hand] of hands) {
        hand.gain.cancelScheduledValues(t);
        hand.gain.setTargetAtTime(0, t, 0.01);
      }
      hands = [];
    },
  };
}
