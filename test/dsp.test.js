import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../src/dsp.js';
const RATE = 48000;
const cook = g => {
  let r;
  do r = g.next();
  while (!r.done);
  return r.value;
};

const level = (d, f, from = 0, n = d.length - from) => D.answer(d.subarray(from, from + n), RATE, f) / n;
// The pitch of the strongest tone near a frequency, by trying: good to about a tenth of a cent.
export function tuned(d, f, from, n) {
  const w = d.slice(from, from + n).map((v, i) => v * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n)));
  let best = 0;
  let at = 0;
  for (let step = 8, mid = 0; step > 0.05; step /= 4) {
    for (let c = mid - 5 * step; c <= mid + 5 * step; c += step) {
      const a = D.answer(w, RATE, f * 2 ** (c / 1200));
      if (a > best) {
        best = a;
        at = c;
      }
    }
    mid = at;
  }
  return at;
}

test('strings are in tune, to a cent', () => {
  for (const note of [28, 40, 47, 52, 64, 76, 88]) {
    const s = cook(D.string(RATE, { note, seconds: 1 }));
    const c = tuned(s, D.pitch(note), 2400, 24000);
    assert.ok(Math.abs(c) < 1, `${note}: ${c} cents`);
  }
});

test('strings start and end without a jump, and fade', () => {
  for (const seconds of [0.005, 0.4, 1]) {
    const s = cook(D.string(RATE, { note: 45, seconds }));
    assert.equal(s.length, seconds * RATE);
    assert.ok(Math.abs(s[0]) < 0.02);
    assert.ok(Math.abs(s.at(-1)) < 1e-6);
    assert.ok(Math.max(...s.map(Math.abs)) <= 0.9001);
  }
  const s = cook(D.string(RATE, { note: 45, seconds: 1 }));
  const sum = (a, b) => s.subarray(a, b).reduce((t, v) => t + v * v, 0);
  assert.ok(sum(0, 9600) > 1.5 * sum(33600, 43200));
});

test('a muted string is darker and shorter than a ringing one', () => {
  const ring = cook(D.string(RATE, { note: 40, seconds: 0.4 }));
  const mute = cook(D.string(RATE, { note: 40, seconds: 0.4, damp: 13, dampHigh: 0, lin: 0.024 }));
  const f = D.pitch(40) * 12;
  assert.ok(level(mute, f, 4800, 4800) < level(ring, f, 4800, 4800) / 10);
  assert.ok(level(mute, D.pitch(40), 14400, 4000) < level(ring, D.pitch(40), 14400, 4000) / 5);
});

test('filters', () => {
  const through = (kind, f, ...set) => {
    const b = D.biquad(kind, RATE, 1000, ...set);
    const out = new Float32Array(4800);
    for (let i = 0; i < 4800; i++) out[i] = b(i ? 0 : 1);
    return 20 * Math.log10(D.answer(out, RATE, f));
  };
  const near = (a, b, e = 0.2) => assert.ok(Math.abs(a - b) < e, `${a} ${b}`);
  near(through('low', 1000), -3);
  near(through('low', 100), 0);
  assert.ok(through('low', 8000) < -35);
  near(through('high', 1000), -3);
  assert.ok(through('high', 100) < -38);
  near(through('peak', 1000, 1, 6), 6);
  near(through('peak', 100, 1, 6), 0);
  near(through('band', 1000, 2), 0);
});

test('the speaker boxes fall off steeply above 5 kHz, as real ones do', () => {
  for (const [name, set] of Object.entries(D.CABS)) {
    const box = cook(D.cabinet(RATE, set));
    const at = f => 20 * Math.log10(D.answer(box, RATE, f));
    assert.ok(at(10000) < -20, `${name} ${at(10000)}`);
    assert.ok(at(30) < at(120) - 8, name);
    assert.ok(
      Math.abs(20 * Math.log10(Math.sqrt([200, 500, 1000, 2000, 2500].reduce((s, f) => s + D.answer(box, RATE, f) ** 2, 0) / 5))) < 4,
    );
  }
  assert.equal(cook(D.cabinet(RATE, { bands: [], seconds: 0.01 })).length, 480);
});

test('amplifier curves go through nothing, rise all the way and stay inside', () => {
  for (const c of [D.curve(8), D.curve(20, 0.35)]) {
    assert.ok(Math.abs(c[4096]) < 1e-7);
    for (let i = 1; i < c.length; i++) assert.ok(c[i] >= c[i - 1]);
    assert.ok(Math.max(...c.map(Math.abs)) <= 1.00001);
  }
  const c = D.curve(3, 0.5);
  assert.ok(Math.abs(c[0] + c.at(-1)) > 0.05); // lopsided: even overtones
  const g = D.guard();
  assert.ok(Math.abs(g[6144] - 0.5) < 1e-3);
  assert.ok(g.at(-1) < 0.97 && g.at(-1) > 0.9);
  assert.ok(Math.abs(g[0] + g.at(-1)) < 1e-7);
});

test('noise repeats for a seed', () => {
  const a = D.hiss(3);
  const b = D.hiss(3);
  const c = D.hiss(0);
  assert.deepEqual([a(), a()], [b(), b()]);
  assert.ok(Math.abs(c()) <= 1);
});

test('silence stays silence', () => assert.deepEqual([...D.finish(new Float32Array(3), RATE, 1)], [0, 0, 0]));
test('everything in the larder is a proper sound', () => {
  const all = D.larder(RATE);
  const names = all.map(j => j[0]);
  assert.equal(new Set(names).size, names.length);
  for (const n of ['ring40.0', 'mute64.1', 'lead90.0', 'bass26.0', 'dead.1', 'kick.2', 'crash.0', 'cab wall', 'room.1'])
    assert.ok(names.includes(n), n);
  for (const [name, make] of all) {
    const d = cook(make());
    assert.ok(d.length > 100, name);
    assert.ok(d.every(Number.isFinite), name);
    assert.ok(
      d.some(v => Math.abs(v) > 0.01),
      name,
    );
    if (!/cab|room/.test(name)) assert.ok(Math.abs(d[0]) < 0.06 && Math.abs(d.at(-1)) < 1e-3, `${name} jumps: ${d[0]} ${d.at(-1)}`);
  }
});
