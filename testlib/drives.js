// Whole races by drivers without hands, and what can be measured in them.
import { buildRoad } from '../src/road.js';
import { newRace, tick } from '../src/race.js';
import { newDriver, think, DRIVERS } from '../src/rival.js';
import { speedOf, slide } from '../src/motor.js';

export const DT = 1 / 120;
export const SORTS = {
  good: {},
  good_keys: { keys: true, late: 0.05 },
  good_point: { point: true, late: 0.05 },
  middling: { keys: true, late: 0.15, rough: 0.5 },
  clumsy: { keys: true, late: 0.25, rough: 1 },
  clumsy_point: { point: true, late: 0.25, rough: 1 },
};

export function drive(road, how, { laps = 4, limit = 240, help = false, watch = () => {}, van = {} } = {}) {
  const race = newRace(road, { laps, field: [{ human: true, ...van }] });
  const [me] = race.racers;
  const driver = newDriver(road, me.van, how);
  const out = { race, me, knocks: 0, fell: 0, back: 0, stuck: 0, air: 0, slid: 0, top: 0, slowest: 99, steps: 0 };
  let slow = 0;
  race.count = 0;
  while (!race.over && race.time < limit) {
    tick(race, [think(driver, me, DT, race)], DT, [{ help }]);
    out.steps++;
    const pace = speedOf(me.van);
    if (me.van.air) out.air++;
    if (Math.abs(slide(me.van)) > 2.6) out.slid++;
    if (me.lap) out.slowest = Math.min(out.slowest, pace);
    out.top = Math.max(out.top, pace);
    slow = pace < 1.5 ? slow + DT : 0;
    out.stuck = Math.max(out.stuck, race.time > 2 ? slow : 0);
    watch(race, me);
    for (const e of race.events.splice(0)) {
      if (e.what === 'knock') out.knocks++;
      if (e.what === 'fell') out.fell++;
      if (e.what === 'back') out.back++;
    }
  }
  return out;
}

export function measure(track, sort, races, help = false) {
  const road = buildRoad(track);
  const all = Array.from({ length: races }, (_, i) => drive(road, { ...SORTS[sort], seed: i + 1 }, { help }));
  const done = all.filter(r => r.race.over);
  const laps = done.flatMap(r => r.me.times.slice(1)).sort((a, b) => a - b);
  const mean = f => all.reduce((sum, r) => sum + f(r), 0) / races;
  return {
    done: done.length,
    first: mean(r => r.me.times[0] ?? 0),
    low: laps[0] ?? 0,
    mid: laps[laps.length >> 1] ?? 0,
    high: laps.at(-1) ?? 0,
    knocks: mean(r => r.knocks),
    fell: mean(r => r.fell),
    back: mean(r => r.back),
    stuck: Math.max(...all.map(r => r.stuck)),
    air: mean(r => r.air / r.steps),
    slid: mean(r => r.slid / r.steps),
    slowest: mean(r => r.slowest),
    top: Math.max(...all.map(r => r.top)),
    mean: road.length / (laps[laps.length >> 1] ?? 1),
  };
}

// A race of several vans, all driven by bots. field: one entry each with `how` for its driver besides what newRace takes.
export function contest(road, field, { laps = 4, limit = 300, arms = true, watch = () => {}, ...more } = {}) {
  const race = newRace(road, { laps, field, arms, ...more });
  const drivers = race.racers.map((r, i) => newDriver(road, r.van, field[i].how));
  const slow = field.map(() => 0);
  const out = { race, stuck: 0, knocks: field.map(() => 0), fired: {}, struck: {} };
  race.count = 0;
  while (!race.over && race.time < limit) {
    tick(
      race,
      race.racers.map((r, i) => think(drivers[i], r, DT, race)),
      DT,
      field.map(f => f.aid ?? {}),
    );
    watch(race);
    race.racers.forEach((r, i) => {
      slow[i] = !r.down && speedOf(r.van) < 1.5 ? slow[i] + DT : 0;
      if (race.time > 2) out.stuck = Math.max(out.stuck, slow[i]);
    });
    for (const e of race.events.splice(0)) {
      if (e.what === 'knock') out.knocks[e.who]++;
      if (e.what === 'fire') out.fired[e.kind] = (out.fired[e.kind] ?? 0) + 1;
      if (e.what === 'hit') out.struck[e.kind] = (out.struck[e.kind] ?? 0) + 1;
    }
  }
  return out;
}

export const BAND = Object.entries(DRIVERS).map(([name, d]) => ({ name, part: d.part, ways: d.ways }));
