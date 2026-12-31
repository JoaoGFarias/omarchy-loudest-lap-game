// Whole races by drivers without hands, and what can be measured in them.
import { buildRoad } from '../src/road.js';
import { newRace, tick } from '../src/race.js';
import { newDriver, think } from '../src/rival.js';
import { speedOf, slide } from '../src/motor.js';

const DT = 1 / 120;
export const SORTS = {
  good: {}, good_keys: { keys: true, late: 0.05 }, good_point: { point: true, late: 0.05 },
  middling: { keys: true, late: 0.15, rough: 0.5 }, clumsy: { keys: true, late: 0.25, rough: 1 }, clumsy_point: { point: true, late: 0.25, rough: 1 },
};
export function drive(road, how, { laps = 4, limit = 240, help = false, watch = () => {} } = {}) {
  const race = newRace(road, { laps }), driver = newDriver(road, race.van, how), out = { race, knocks: 0, fell: 0, back: 0, stuck: 0, air: 0, slid: 0, top: 0, slowest: 99, steps: 0 }; let slow = 0; race.count = 0;
  while (!race.over && race.time < limit) {
    tick(race, think(driver, race, DT), DT, { help }); out.steps++; const pace = speedOf(race.van); if (race.van.air) out.air++; if (Math.abs(slide(race.van)) > 2.6) out.slid++; if (race.lap) out.slowest = Math.min(out.slowest, pace); out.top = Math.max(out.top, pace);
    slow = pace < 1.5 ? slow + DT : 0; out.stuck = Math.max(out.stuck, race.time > 2 ? slow : 0); watch(race);
    for (const e of race.events.splice(0)) { if (e.what === 'knock') out.knocks++; if (e.what === 'fell') out.fell++; if (e.what === 'back') out.back++; }
  }
  return out;
}
export function measure(track, sort, races, help = false) {
  const road = buildRoad(track), all = Array.from({ length: races }, (_, i) => drive(road, { ...SORTS[sort], seed: i + 1 }, { help })), done = all.filter(r => r.race.over), laps = done.flatMap(r => r.race.times.slice(1)).sort((a, b) => a - b), mean = f => all.reduce((sum, r) => sum + f(r), 0) / races;
  return { done: done.length, first: mean(r => r.race.times[0] ?? 0), low: laps[0] ?? 0, mid: laps[laps.length >> 1] ?? 0, high: laps.at(-1) ?? 0, knocks: mean(r => r.knocks), fell: mean(r => r.fell), back: mean(r => r.back), stuck: Math.max(...all.map(r => r.stuck)), air: mean(r => r.air / r.steps), slid: mean(r => r.slid / r.steps), slowest: mean(r => r.slowest), top: Math.max(...all.map(r => r.top)), mean: road.length / (laps[laps.length >> 1] ?? 1) };
}
