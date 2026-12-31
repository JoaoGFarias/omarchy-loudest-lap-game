// Drives every track with drivers of every sort and prints how it went: node scripts/laps.mjs [races]
// Each sort drives twice: alone, and with the gentle help.
import { TRACKS } from '../src/tracks.js';
import { measure, SORTS } from '../testlib/drives.js';
const races = Number(process.argv[2] ?? 20);
for (const t of TRACKS)
  for (const sort of Object.keys(SORTS))
    for (const help of [false, true]) {
      const m = measure(t, sort, races, help);
      console.log(
        `${t.id.padEnd(10)} ${sort.padEnd(13)} ${help ? 'helped' : 'alone '} finished ${m.done}/${races}  first ${m.first.toFixed(1)}  laps ${m.low.toFixed(1)}-${m.mid.toFixed(1)}-${m.high.toFixed(1)}  knocks ${m.knocks.toFixed(1)}  falls ${m.fell.toFixed(2)}  rescues ${m.back.toFixed(2)}  slowest moment ${m.stuck.toFixed(1)} s  air ${(m.air * 100).toFixed(0)}%  slides ${(m.slid * 100).toFixed(0)}%  pace ${m.slowest.toFixed(0)}-${m.top.toFixed(0)}  mean ${m.mean.toFixed(1)}`,
      );
    }
