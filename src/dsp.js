// ---- Sounds worked out as numbers: strings, drums, loudspeakers and amplifier curves. No page and no Web Audio in here. ----
// The makers are generators: each `yield` is a place to pause, so the page can spread the work over many pictures.
const TAU_ = 2 * Math.PI;
export const pitch = note => 440 * 2 ** ((note - 69) / 12);
export function hiss(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 2147483648 - 1;
  };
}

// A string as the sum of its overtones, each with its own strength and its own speed of dying away.
//   pick, pickup   where along the string it is struck and where it is heard: 0.1 is close to the bridge
//   bright         where the top end starts to go, in Hz        damp, dampHigh   how fast it dies: all of it, and the overtones more
//   stiff          how far the overtones are too high, as in a thick string        click   the touch of the pick
export function* string(
  rate,
  { note, seconds, pick = 0.12, pickup = 0.17, bright = 3500, damp = 0.6, dampHigh = 7e-7, lin = 0, stiff = 5e-5, click = 0.06, seed = 1 },
) {
  const n = Math.round(rate * seconds);
  const out = new Float32Array(n);
  const f0 = pitch(note);
  const rnd = hiss(seed * 7919 + note);
  const top = Math.min(8500, rate * 0.45);
  for (let k = 1; ; k++) {
    const f = k * f0 * Math.sqrt((1 + stiff * k * k) / (1 + stiff));
    if (f > top) break;
    const place = Math.sin(k * Math.PI * pick) * Math.sin(k * Math.PI * pickup);
    const level = (place / (1 + (f / bright) ** 2)) * (1 + 0.15 * rnd());
    const rate_ = damp + dampHigh * f * f + lin * f;
    // Every overtone swings in two planes, a hair apart in pitch: that gives the slow beating of a real string.
    for (const [share, off, slow] of [
      [0.72, 1, 1],
      [0.28, 1.00035, 0.7],
    ]) {
      const w = (TAU_ * f * off) / rate;
      const r = Math.exp((-rate_ * slow) / rate);
      const c = 2 * r * Math.cos(w);
      const rr = r * r;
      const a = level * share;
      const last = Math.min(n, Math.ceil((rate * Math.log(Math.max(1.001, Math.abs(a) / 2e-5))) / (rate_ * slow)));
      let y1 = 0;
      let y2 = (-a * Math.sin(w)) / r; // so that the first value is 0 and the string starts without a jump
      for (let i = 0; i < last; i++) {
        out[i] += y1;
        const y = c * y1 - rr * y2;
        y2 = y1;
        y1 = y;
      }
      yield;
    }
  }
  const short = Math.min(n, Math.round(rate * 0.012));
  let low = 0;
  let peak = 0;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  for (let i = 0; i < short; i++) {
    const t = i / rate;
    const h = rnd();
    low += 0.45 * (h - low);
    out[i] += (h - low) * click * peak * Math.min(1, t / 0.0008) * Math.exp(-t * 420);
  }
  return finish(out, rate, 0.9);
}

// To a given peak, with the end faded so that it never clicks.
export function finish(out, rate, peak) {
  let most = 0;
  for (const v of out) most = Math.max(most, Math.abs(v));
  const tail = Math.min(out.length, Math.round(rate * 0.01));
  for (let i = 0; i < out.length; i++) out[i] *= (peak / (most || 1)) * Math.min(1, (out.length - 1 - i) / tail);
  return out;
}

// Filters after Robert Bristow-Johnson's well-known recipes. Returns a function that filters one value at a time.
export function biquad(kind, rate, freq, q = 0.707, db = 0) {
  const w = (TAU_ * freq) / rate;
  const cos = Math.cos(w);
  const al = Math.sin(w) / (2 * q);
  const A = 10 ** (db / 40);
  const [b0, b1, b2, a0, a1, a2] = {
    low: () => [(1 - cos) / 2, 1 - cos, (1 - cos) / 2, 1 + al, -2 * cos, 1 - al],
    high: () => [(1 + cos) / 2, -1 - cos, (1 + cos) / 2, 1 + al, -2 * cos, 1 - al],
    band: () => [al, 0, -al, 1 + al, -2 * cos, 1 - al],
    peak: () => [1 + al * A, -2 * cos, 1 - al * A, 1 + al / A, -2 * cos, 1 - al / A],
  }[kind]();
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  return x => {
    const y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    return y;
  };
}

// A loudspeaker box as its answer to one click. bands: filters in a row. echoes: [ms, share], the paths that reach the
// microphone late and carve the notches a real box has.
export function* cabinet(rate, { bands, echoes = [], seconds = 0.0213 }) {
  const n = Math.round(rate * seconds);
  const out = new Float32Array(n);
  const row = bands.map(b => biquad(b[0], rate, b[1], b[2], b[3]));
  for (let i = 0; i < n; i++) {
    let x = i === 0 ? 1 : 0;
    for (const [ms, share] of echoes) if (i === Math.round((ms * rate) / 1000)) x += share;
    for (const f of row) x = f(x);
    out[i] = x * Math.min(1, (n - 1 - i) / (n * 0.3));
  }
  yield;
  // Even out: 1 on average from 200 to 2500 Hz, so that boxes can be swapped without a jump in loudness.
  let sum = 0;
  for (let f = 200; f <= 2500; f += 50) sum += answer(out, rate, f) ** 2;
  const k = 1 / Math.sqrt(sum / 47);
  for (let i = 0; i < n; i++) out[i] *= k;
  return out;
}

export function answer(data, rate, f) {
  let re = 0;
  let im = 0;
  const w = (TAU_ * f) / rate;
  for (let i = 0; i < data.length; i++) {
    re += data[i] * Math.cos(w * i);
    im += data[i] * Math.sin(w * i);
  }
  return Math.hypot(re, im);
}

export const CABS = {
  wall: {
    bands: [
      ['high', 75, 0.9],
      ['peak', 120, 1, 7],
      ['peak', 430, 0.8, -6],
      ['peak', 1600, 1.2, 2],
      ['peak', 3000, 1.3, 2.5],
      ['low', 4700, 0.9],
      ['low', 5000, 0.7],
    ],
    echoes: [
      [0.31, 0.3],
      [0.9, -0.15],
      [2.2, 0.1],
      [4.1, -0.05],
    ],
  },
  bass: {
    bands: [
      ['high', 45, 0.8],
      ['peak', 90, 1, 3],
      ['peak', 700, 0.8, 2],
      ['low', 3600, 0.7],
      ['low', 4200, 0.7],
    ],
    echoes: [[0.6, 0.15]],
  },
};

// What an amplifier does to loud sound: it flattens the tops. lean > 0 flattens one side earlier, which adds even overtones.
export function curve(drive, lean = 0, points = 8193) {
  const out = new Float32Array(points);
  const rest = Math.tanh(lean);
  const most = Math.max(Math.tanh(drive + lean) - rest, rest - Math.tanh(lean - drive));
  for (let i = 0; i < points; i++) out[i] = (Math.tanh(((i / (points - 1)) * 2 - 1) * drive + lean) - rest) / most;
  return out;
}

// Straight up to the knee, then ever flatter, never above `top`: the last guard against clipping.
export function guard(knee = 0.8, top = 0.97, points = 8193) {
  const out = new Float32Array(points);
  for (let i = 0; i < points; i++) {
    const x = (i / (points - 1)) * 2 - 1;
    const a = Math.abs(x);
    out[i] = Math.sign(x) * (a <= knee ? a : knee + (top - knee) * Math.tanh((a - knee) / (top - knee)));
  }
  return out;
}

// ---- Drums ----
function* struck(rate, seconds, peak, make) {
  const n = Math.round(rate * seconds);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    out[i] = make(i / rate) * Math.min(1, i / (rate * 0.0004));
    if (i % 3000 === 2999) yield;
  }
  return finish(out, rate, peak);
}

// A tone that falls from high to low: its phase, worked out exactly.
const fall_ = (t, high, low, speed) => Math.sin(TAU_ * (low * t + ((high - low) / speed) * (1 - Math.exp(-speed * t))));
const CYMBAL = [1, 1.342, 1.523, 1.807, 2.137, 2.411, 2.739, 3.163, 3.571, 4.129, 4.673, 5.311]; // no simple ratios: metal
export const DRUMS = {
  kick: (rate, v) => {
    const h = hiss(11 + v);
    const lp = biquad('low', rate, 5200);
    const f = 47 + v * 0.8;
    return struck(
      rate,
      0.42,
      0.95,
      t =>
        fall_(t, 210, f, 62) * Math.exp(-t * 9.5) * (1 - 0.35 * Math.exp(-t * 60)) +
        lp(h()) * 0.75 * Math.exp(-t * 330) +
        Math.sin(TAU_ * 2900 * t) * 0.22 * Math.exp(-t * 260),
    );
  },
  snare: (rate, v) => {
    const h = hiss(23 + v);
    const hp = biquad('high', rate, 1300);
    const pk = biquad('peak', rate, 4200, 0.8, 5);
    const lp = biquad('low', rate, 9500);
    const f = 186 + v * 3;
    return struck(rate, 0.32, 0.95, t => {
      const x = h();
      return (
        fall_(t, f * 1.5, f, 70) * 0.85 * Math.exp(-t * 21) +
        Math.sin(TAU_ * f * 1.78 * t) * 0.35 * Math.exp(-t * 34) +
        lp(pk(hp(x))) * (0.8 * Math.exp(-t * 90) + 0.34 * Math.exp(-t * 15))
      );
    });
  },
  hat: (rate, v) => metal(rate, v, 0.09, 415, 62, 6800),
  open: (rate, v) => metal(rate, v, 0.55, 415, 8, 6200),
  ride: (rate, v) => {
    const h = hiss(41 + v);
    const hp = biquad('high', rate, 4200);
    return struck(rate, 0.9, 0.8, t => {
      let m = 0;
      for (let i = 3; i < 12; i++) m += Math.sin(TAU_ * 612 * CYMBAL[i] * t + i * i) * Math.exp(-t * (4 + i * 0.5));
      return hp(m * 0.22 + h() * 0.35 * Math.exp(-t * 6)) + Math.sin(TAU_ * 3150 * t) * 0.22 * Math.exp(-t * 30);
    });
  },
  crash: (rate, v) => metal(rate, v, 1.9, 290, 2.3, 2600, 0.8),
  high: (rate, v) => tom(rate, v, 168),
  mid: (rate, v) => tom(rate, v, 122),
  floor: (rate, v) => tom(rate, v, 82),
  stick: (rate, v) => {
    const h = hiss(71 + v);
    return struck(
      rate,
      0.06,
      0.7,
      t =>
        Math.sin(TAU_ * 2450 * t) * Math.exp(-t * 120) +
        Math.sin(TAU_ * 3900 * t) * 0.5 * Math.exp(-t * 150) +
        h() * 0.5 * Math.exp(-t * 600),
    );
  },
};

function metal(rate, v, seconds, base, speed, cut, rough = 0.5) {
  const h = hiss(31 + v + base);
  const hp = biquad('high', rate, cut, 0.8);
  const hp2 = biquad('high', rate, cut * 0.8);
  const lp = biquad('low', rate, 12500);
  const b = base * (1 + v * 0.013);
  // Square waves against each other, as in the old drum machines, and hiss: metal has no pitch of its own.
  return struck(rate, seconds, 0.8, t => {
    let m = 0;
    for (let i = 0; i < 6; i++) m += Math.sin(TAU_ * b * CYMBAL[i * 2] * t) > 0 ? 1 : -1;
    return lp(hp2(hp(m * 0.16 + h() * rough))) * (0.75 * Math.exp(-t * speed) + 0.25 * Math.exp(-t * speed * 3));
  });
}

const tom = (rate, v, f) => {
  const h = hiss(53 + v + f);
  const lp = biquad('low', rate, 3800);
  return struck(
    rate,
    0.5,
    0.95,
    t =>
      fall_(t, f * 1.55, f, 28) * Math.exp(-t * 8.5) +
      Math.sin(TAU_ * f * 1.59 * t) * 0.25 * Math.exp(-t * 18) +
      lp(h()) * 0.5 * Math.exp(-t * 110),
  );
};

// A small wooden room, left or right.
export function* room(rate, side) {
  const n = Math.round(rate * 0.42);
  const out = new Float32Array(n);
  const h = hiss(97 + side * 13);
  const lp = biquad('low', rate, 5200);
  const hp = biquad('high', rate, 180);
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    out[i] = hp(lp(h())) * Math.exp(-t * 14) * Math.min(1, t / 0.004);
    if (i % 3000 === 2999) yield;
  }
  for (const [ms, share] of [
    [7 + side * 2, 3],
    [13 - side, 2.2],
    [19 + side * 3, 1.6],
  ])
    out[Math.round((ms * rate) / 1000)] += share;
  let sum = 0;
  for (const v of out) sum += v * v;
  const k = 1 / Math.sqrt(sum);
  for (let i = 0; i < n; i++) out[i] *= k;
  return out;
}

// Everything the band needs, as [name, maker]. Strings are made every second semitone; in between they are played a little faster.
export function larder(rate) {
  const all = [];
  for (let v = 0; v < 2; v++)
    for (let note = 40; note <= 68; note += 2)
      all.push([
        `ring${note}.${v}`,
        () =>
          string(rate, {
            note,
            seconds: note < 56 ? 2.2 : 1.8,
            pick: 0.11 + v * 0.035,
            damp: 0.4,
            dampHigh: 4e-7,
            bright: 4200,
            seed: v + 1,
          }),
      ]);
  for (let v = 0; v < 2; v++)
    for (let note = 40; note <= 64; note += 2)
      all.push([
        `mute${note}.${v}`,
        () =>
          string(rate, {
            note,
            seconds: 0.4,
            pick: 0.09 + v * 0.03,
            damp: 10,
            dampHigh: 0,
            lin: 0.017,
            click: 0.12,
            bright: 3000,
            seed: v + 5,
          }),
      ]);
  for (let note = 62; note <= 90; note += 2)
    all.push([
      `lead${note}.0`,
      () => string(rate, { note, seconds: 1.8, pick: 0.13, pickup: 0.4, bright: 3000, damp: 0.5, dampHigh: 2.5e-7, seed: 3 }),
    ]);
  for (let note = 26; note <= 58; note += 2)
    all.push([
      `bass${note}.0`,
      () =>
        string(rate, {
          note,
          seconds: 1.8,
          pick: 0.14,
          pickup: 0.2,
          bright: 2200,
          damp: 0.9,
          dampHigh: 2.2e-6,
          stiff: 9e-5,
          click: 0.09,
          seed: 4,
        }),
    ]);
  for (let v = 0; v < 2; v++)
    all.push([
      `dead.${v}`,
      () => string(rate, { note: 45 + v * 2, seconds: 0.09, damp: 55, dampHigh: 0, lin: 0.03, click: 0.7, seed: 9 + v }),
    ]);
  for (const [name, make] of Object.entries(DRUMS))
    for (let v = 0; v < (['crash', 'open', 'ride', 'stick'].includes(name) ? 1 : 3); v++) all.push([`${name}.${v}`, () => make(rate, v)]);
  for (const name of Object.keys(CABS)) all.push([`cab ${name}`, () => cabinet(rate, CABS[name])]);
  for (const side of [0, 1]) all.push([`room.${side}`, () => room(rate, side)]);
  return all;
}
