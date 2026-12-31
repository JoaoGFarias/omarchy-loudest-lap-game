// Whole races of four with every weapon, to the last digit: node testlib/whole.mjs writes test/whole.json anew.
// Do that only after a change that is meant to change how a race goes.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { TRACKS } from '../src/tracks.js';
import { buildRoad } from '../src/road.js';
import { VANS } from '../src/motor.js';
import { ARMS, SLOTS } from '../src/arms.js';
import { BAND, contest } from './drives.js';

const KINDS = Object.keys(VANS);
const OF = Object.fromEntries(SLOTS.map(slot => [slot, Object.keys(ARMS).filter(k => ARMS[k].slot === slot)]));
export const RACES = [
  'low_water',
  'crust',
  'rake',
  'blade',
  'long_drop',
  'sprinkler',
  'spiral',
  'woofer',
  'pane',
  'crosswind',
  'sign_off',
  'conveyor',
];
export function whole(id) {
  const n = RACES.indexOf(id);
  const road = buildRoad(TRACKS.find(t => t.id === id));
  const log = createHash('sha1');
  const put = v => log.update(JSON.stringify(v, (_, x) => (typeof x === 'number' ? Math.round(x * 1e6) / 1e6 : x)));
  const field = BAND.map((b, i) => ({
    part: b.part,
    name: b.name,
    kind: KINDS[(n + i) % KINDS.length],
    human: i === 0,
    load: Object.fromEntries(SLOTS.map(slot => [slot, OF[slot][(n + i) % OF[slot].length]])),
    how: { ways: b.ways, seed: n + i + 1 },
    aid: i === 0 ? { help: true, auto: n % 2 === 0 } : {},
  }));
  let next = 0;
  let events = 0;
  const marks = [];
  const { race } = contest(road, field, {
    laps: 2,
    limit: 60,
    changed: n % 3 === 0,
    watch: r => {
      for (const e of r.events) {
        put(e);
        events++;
      }
      if (r.time < next) return;
      next += 0.25;
      put([
        r.time,
        r.order,
        r.shots.map(s => [s.kind, s.x, s.z, s.age]),
        r.traps.map(t => [t.kind, t.x, t.z, t.age]),
        r.racers.map(q => [
          q.van.x,
          q.van.y,
          q.van.z,
          q.van.angle,
          q.van.vx,
          q.van.vz,
          q.van.spin,
          q.van.air,
          q.health,
          q.way,
          q.lap,
          q.down,
          q.wrecked,
          q.safe,
          q.boost,
          q.slip,
          q.struck,
          q.money,
          q.hits,
          q.kills,
          q.wrecks,
          q.falls,
          q.warned,
          q.arms,
        ]),
      ]);
      if (Math.round(next * 4) % 20 === 0) marks.push(log.copy().digest('hex').slice(0, 10));
    },
  });
  put([race.over, race.racers.map(r => [r.done, r.times])]);
  return { events, marks, end: log.digest('hex').slice(0, 16) };
}

if (process.argv[1]?.endsWith('whole.mjs')) {
  const all = {};
  for (const id of RACES) {
    const t = performance.now();
    all[id] = whole(id);
    console.log(id, all[id].events, all[id].marks.length, Math.round(performance.now() - t), 'ms');
  }
  fs.writeFileSync(new URL('../test/whole.json', import.meta.url), JSON.stringify(all, null, 1) + '\n');
}
