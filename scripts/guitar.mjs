// Looks closely at single guitar notes in each version: node scripts/guitar.mjs. What to compare with is in the last column.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { render, wav } from './render.mjs';
const RATE = 48000, GUITARS = ['crunch', 'wall', 'saw'], dir = new URL('../listen/pictures/', import.meta.url).pathname; fs.mkdirSync(dir, { recursive: true });
const note = set => ({ at: 0, step: 0, long: 1.5, kind: 'ring', hard: false, vibrato: false, slide: false, fall: false, bend: 0, part: 'guitar', voice: 'rhythm', takes: [{ at: 0, force: 0.9 }, { at: 0.012, force: 0.87 }], ...set }), one = [{ at: 0, force: 0.9 }];
const NOTES = { chord: note({ notes: [40, 47, 52] }), mute: note({ notes: [40], kind: 'mute', long: 0.4 }), high: note({ notes: [81], voice: 'solo', takes: one }), bend: note({ notes: [74], voice: 'solo', bend: 2, vibrato: true, takes: one }), slide: note({ notes: [50, 57, 62], slide: true }) };
const jobs = GUITARS.flatMap(guitar => Object.entries(NOTES).map(([name, n]) => ({ name: `${guitar} ${name}`, song: 'exposure', guitar, only: ['guitar'], bars: 1, bare: true, events: [[n]] })));
const got = await render(jobs), start = Math.round(0.05 * RATE);
const mono = d => Float32Array.from({ length: d.length / 2 }, (_, i) => (d[2 * i] + d[2 * i + 1]) / 2), left = d => Float32Array.from({ length: d.length / 2 }, (_, i) => d[2 * i]);
const decibel = v => +(10 * Math.log10(v + 1e-20)).toFixed(1);
function fft(re, im) { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } } for (let l = 2; l <= n; l <<= 1) { const w = -2 * Math.PI / l; for (let i = 0; i < n; i += l) for (let k = 0; k < l / 2; k++) { const c = Math.cos(w * k), s = Math.sin(w * k), a = i + k, b = a + l / 2, x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } } }
function power(d, from, n = 32768) { const re = new Float64Array(n), im = new Float64Array(n); for (let i = 0; i < n; i++) re[i] = (d[from + i] ?? 0) * (0.42 - 0.5 * Math.cos(2 * Math.PI * i / n) + 0.08 * Math.cos(4 * Math.PI * i / n)); fft(re, im); return { hz: RATE / n, p: re.slice(0, n / 2).map((v, i) => v * v + im[i] ** 2) }; }
const band = ({ hz, p }, a, b) => p.slice(Math.round(a / hz), Math.round(b / hz)).reduce((x, y) => x + y, 0);
function peakNear({ hz, p }, f) { let k = Math.round(f / hz); for (let i = Math.round(f * 0.97 / hz); i <= f * 1.03 / hz; i++) if (p[i] > p[k]) k = i; const [a, b, c] = [p[k - 1], p[k], p[k + 1]].map(Math.log); return (k + (a - c) / (2 * (a - 2 * b + c))) * hz; }
const envelope = (d, ms = 4) => { const n = Math.round(ms * RATE / 1000), out = []; for (let i = start - n; i + n < d.length; i += n / 4) { let s = 0; for (let k = 0; k < n; k++) s += d[i + k] ** 2; out.push([(i + n / 2 - start) / RATE * 1000, Math.sqrt(s / n)]); } return out; };
const rows = {}; const put = (what, guitar, v, real) => { (rows[what] ??= { real })[guitar] = v; };
for (const g of GUITARS) {
  for (const n of Object.keys(NOTES)) if (got[`${g} ${n}`].error) throw Error(got[`${g} ${n}`].error);
  const chord = got[`${g} chord`].data, l = left(chord), s = power(l, start + 4800), all = band(s, 40, 20000);
  for (const [a, b, real] of [[40, 75, 'a little: difference tone'], [75, 250, ''], [250, 800, ''], [800, 2500, ''], [2500, 5000, 'strong'], [5000, 8000, '-15 to -30'], [8000, 16000, 'under -35']]) put(`chord ${a}-${b} Hz, dB of all`, g, decibel(band(s, a, b) / all), real);
  put('chord: E2 off by cents', g, +(1200 * Math.log2(peakNear(s, 82.41) / 82.41)).toFixed(1), 'takes are set 5 apart');
  const e = envelope(l), top = Math.max(...e.map(x => x[1])), t = k => e.find(x => x[1] >= top * k)[0]; put('chord: 10 to 70% in ms', g, +(t(0.7) - t(0.1)).toFixed(1), '5 to 20');
  const at = ms => 20 * Math.log10(e.find(x => x[0] >= ms)[1]); put('chord: lost from 0.1 to 1.2 s, dB', g, +(at(100) - at(1200)).toFixed(1), '3 to 8 with much gain');
  let xy = 0, xx = 0, yy = 0; for (let i = 0; i < chord.length; i += 2) { xy += chord[i] * chord[i + 1]; xx += chord[i] ** 2; yy += chord[i + 1] ** 2; } put('left and right alike, 0 to 1', g, +(xy / Math.sqrt(xx * yy)).toFixed(2), 'two takes: under 0.3');
  let pk = 0, sq = 0, cnt = 0; for (let i = start; i < start + RATE; i++) { pk = Math.max(pk, Math.abs(l[i])); sq += l[i] ** 2; cnt++; } put('chord: peak over average, dB', g, +(20 * Math.log10(pk / Math.sqrt(sq / cnt))).toFixed(1), '8 to 13');
  const m = envelope(left(got[`${g} mute`].data)), mt = Math.max(...m.map(x => x[1])), after = m.findIndex(x => x[1] === mt); put('mute: ms to fall 20 dB', g, +(m.slice(after).find(x => x[1] < mt / 10)?.[0] ?? NaN).toFixed(0), '80 to 200');
  const ms = power(left(got[`${g} mute`].data), start, 8192), ma = band(ms, 40, 20000); put('mute 75-250 Hz, dB of all', g, decibel(band(ms, 75, 250) / ma), 'most of it'); put('mute 2500-5000 Hz, dB of all', g, decibel(band(ms, 2500, 5000) / ma), 'darker than the chord');
  const h = power(mono(got[`${g} high`].data), start + 9600), f = peakNear(h, 880); let on = 0, off = 0; h.p.forEach((v, i) => { const x = i * h.hz; if (x < 200 || x > 16000) return; const k = Math.round(x / 880); if (k && Math.abs(x - k * 880) < 12 + k * 4) on += v; else off += v; });
  put('high A: false tones, dB', g, decibel(off / on), 'under -40'); put('high A off by cents', g, +(1200 * Math.log2(f / 880)).toFixed(1), '0');
  const b = mono(got[`${g} bend`].data), end = power(b, start + 9600, 8192); put('bend: arrives at E5 off by cents', g, +(1200 * Math.log2(peakNear(end, 659.26) / 659.26)).toFixed(1), '0, give or take 10');
  for (const n of Object.keys(NOTES)) { fs.writeFileSync(`${dir}note-${g}-${n}.wav`, wav(got[`${g} ${n}`].data)); }
}
console.table(Object.fromEntries(Object.entries(rows).map(([k, v]) => [k, { crunch: v.crunch, wall: v.wall, saw: v.saw, 'real guitar (from general knowledge)': v.real }])));
