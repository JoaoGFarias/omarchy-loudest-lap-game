// What can be measured without ears: node scripts/measure.mjs [stems listen guitar cost], or nothing for all. Writes listen/ and pictures in listen/pictures/.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { render, wav, loudness } from './render.mjs';
const what = process.argv.slice(2);
const dir = new URL('../listen/', import.meta.url).pathname;
const on = name => !what.length || what.includes(name);
fs.mkdirSync(`${dir}pictures`, { recursive: true });
const GUITARS = ['wall'];
const SONG = ['exposure', 'depot'];
const jobs = [];
if (on('stems'))
  for (const song of SONG) {
    for (const part of ['bass', 'drums', 'keys'])
      jobs.push({ name: `stem ${song} ${part}`, song, only: [part], order: ['drums', 'guitar', 'bass', 'keys'], bars: 16, bare: true });
    for (const guitar of GUITARS) {
      jobs.push({
        name: `stem ${song} guitar ${guitar}`,
        song,
        guitar,
        only: ['guitar'],
        order: ['drums', 'guitar', 'bass', 'keys'],
        bars: 16,
        bare: true,
      });
      jobs.push({ name: `stem ${song} solo ${guitar}`, song, guitar, only: ['guitar solo'], skip: 16, bars: 8, bare: true });
    }
    for (const part of ['bass', 'keys', 'drums'])
      jobs.push({
        name: `stem ${song} solo ${part}`,
        song,
        only: part === 'drums' ? ['drums'] : [part],
        order: [part, ...['guitar', 'bass', 'drums', 'keys'].filter(p => p !== part)],
        skip: 16,
        bars: 8,
        bare: true,
      });
  }
// 40 bars: verse, chorus and a lead for each instrument, then the last lap.
const tour = {
  20: [['askFront', 'keys']],
  24: [['askFront', 'bass']],
  28: [['askFront', 'drums']],
  32: [
    ['askFront', 'guitar'],
    ['askLastLap', true],
  ],
};

if (on('listen'))
  for (const song of SONG) for (const guitar of GUITARS) jobs.push({ name: `listen ${song} ${guitar}`, song, guitar, bars: 40, ask: tour });
if (on('guitar'))
  for (const guitar of GUITARS)
    for (const song of SONG) jobs.push({ name: `alone ${song} ${guitar}`, song, guitar, only: ['guitar'], bars: 24 });
// What it costs: short pieces, many times, the quickest counts, since a busy computer only ever adds time.
if (on('cost'))
  for (const guitar of GUITARS)
    for (const only of [null, ['guitar'], ['drums'], ['bass'], ['keys']])
      if (only?.[0] === 'guitar' || !only || guitar === 'wall')
        jobs.push({ name: `cost ${only ?? 'all'} ${guitar}`, song: 'exposure', guitar, only, skip: 16, bars: 4, repeat: 8 });
const rows = [];
await render(jobs, {
  each(name, r) {
    if (r.error) {
      console.error(name, r.error);
      process.exitCode = 1;
      return;
    }
    const file = /^(stem|cost)/.test(name)
      ? `${dir}pictures/${name.replaceAll(' ', '-')}.wav`
      : `${dir}${name.replace('listen ', '').replaceAll(' ', '-')}.wav`;
    fs.writeFileSync(file, wav(r.data));
    let peak = 0;
    let sum = 0;
    let step = 0;
    for (let i = 0; i < r.data.length; i++) {
      const v = r.data[i];
      peak = Math.max(peak, Math.abs(v));
      sum += v * v;
      if (i > 1) step = Math.max(step, Math.abs(v - r.data[i - 2]));
    }
    const l = loudness(file);
    rows.push({
      name,
      LUFS: l.lufs,
      'true peak dB': l.truePeak,
      peak: +peak.toFixed(3),
      'crest dB': +(20 * Math.log10(peak / Math.sqrt(sum / r.data.length))).toFixed(1),
      'biggest step': +step.toFixed(3),
      'processor %': +(r.cost * 100).toFixed(2),
    });
    if (!/^(stem|cost)/.test(name))
      execFileSync('ffmpeg', [
        '-y',
        '-loglevel',
        'error',
        '-t',
        '26',
        '-i',
        file,
        '-ac',
        '1',
        '-lavfi',
        'aresample=16000,showspectrumpic=s=1400x600:legend=1:scale=log:drange=90',
        `${dir}pictures/${name.replaceAll(' ', '-')}.png`,
      ]);
    console.log(JSON.stringify(rows.at(-1)));
  },
});

console.table(rows);
