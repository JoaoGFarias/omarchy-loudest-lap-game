// Races of four bots: node scripts/contest.mjs [races] [nerve]. Who wins, from which place on the grid, how many shots and wrecks.
import { TRACKS } from '../src/tracks.js';
import { buildRoad } from '../src/road.js';
import { contest, BAND } from '../testlib/drives.js';
const races = Number(process.argv[2] ?? 40);
const nerve = Number(process.argv[3] ?? 1.1);
const only = process.argv[4];
const all = { wins: {}, grid: [0, 0, 0, 0], n: 0 };
for (const t of TRACKS)
  if (!only || t.id === only) {
    const road = buildRoad(t);
    const wins = {};
    const grid = [0, 0, 0, 0];
    let done = 0;
    let stuck = 0;
    let wrecks = 0;
    let falls = 0;
    let fired = {};
    let struck = {};
    let spread = 0;
    let time = 0;
    let changes = 0;
    for (let k = 0; k < races; k++) {
      const field = BAND.map((_, i) => BAND[(i + k) % 4]).map((d, i) => ({
        name: d.name,
        part: d.part,
        how: { nerve, rough: 0.3, late: 0.08, seed: k * 4 + i + 1, ways: d.ways },
      }));
      let lead = null;
      const { race, ...o } = contest(road, field, {
        watch: r => {
          if (r.order[0] !== lead) {
            lead = r.order[0];
            changes++;
          }
        },
      });
      if (!race.over) continue;
      done++;
      const first = race.racers[race.over.order[0]];
      wins[first.name] = (wins[first.name] ?? 0) + 1;
      grid[first.i]++;
      stuck = Math.max(stuck, o.stuck);
      wrecks += race.racers.reduce((s, r) => s + r.wrecks, 0);
      falls += race.racers.reduce((s, r) => s + r.falls, 0);
      time += race.over.time;
      spread += Math.max(...race.racers.map(r => r.done)) - race.over.time;
      for (const [from, to] of [
        [o.fired, fired],
        [o.struck, struck],
      ])
        for (const k in from) to[k] = (to[k] ?? 0) + from[k];
    }
    for (const n in wins) all.wins[n] = (all.wins[n] ?? 0) + wins[n];
    grid.forEach((g, i) => {
      all.grid[i] += g;
    });
    all.n += done;
    const per = o =>
      Object.entries(o)
        .map(([k, v]) => `${k} ${(v / done).toFixed(1)}`)
        .join(' ');
    console.log(
      `${t.id.padEnd(11)} done ${done}/${races} time ${(time / done).toFixed(0)} spread ${(spread / done).toFixed(1)} leads ${(changes / done).toFixed(1)} stuck ${stuck.toFixed(1)} wrecks ${(wrecks / done).toFixed(1)} falls ${(falls / done).toFixed(2)} | wins ${per(wins)} | grid ${grid.map(g => (g / done).toFixed(2)).join(' ')} | fired ${per(fired)} | hit ${per(struck)}`,
    );
  }
console.log(
  'all',
  Object.entries(all.wins)
    .map(([k, v]) => `${k} ${((100 * v) / all.n).toFixed(0)}%`)
    .join(' '),
  'grid',
  all.grid.map(g => `${((100 * g) / all.n).toFixed(0)}%`).join(' '),
);
