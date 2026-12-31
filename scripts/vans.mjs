// Each van alone with good drivers: node scripts/vans.mjs [races]. Middle lap of each on every track, and how far the best is from the worst.
import { TRACKS } from '../src/tracks.js';
import { buildRoad } from '../src/road.js';
import { VANS } from '../src/motor.js';
import { drive } from '../testlib/drives.js';
const races = Number(process.argv[2] ?? 6);
const only = process.argv[3]?.split(',');
for (const t of TRACKS)
  if (!only || only.includes(t.id)) {
    const road = buildRoad(t);
    const row = Object.keys(VANS).map(kind => {
      const laps = [];
      let stuck = 0;
      let back = 0;
      for (let k = 0; k < races; k++) {
        const o = drive(road, { nerve: 1.1, rough: 0.2, seed: k + 1 }, { van: { kind } });
        laps.push(...o.me.times.slice(1));
        stuck = Math.max(stuck, o.stuck);
        back += o.back;
      }
      laps.sort((a, b) => a - b);
      return { kind, lap: laps[laps.length >> 1] ?? 99, back, stuck };
    });
    const best = Math.min(...row.map(r => r.lap));
    const worst = Math.max(...row.map(r => r.lap));
    console.log(
      t.id.padEnd(11),
      row.map(r => `${r.kind} ${r.lap.toFixed(2)}${r.lap === best ? '*' : ' '}${r.back ? `(${r.back} back)` : ''}`).join('  '),
      `apart ${(100 * (worst / best - 1)).toFixed(1)}%`,
    );
  }
