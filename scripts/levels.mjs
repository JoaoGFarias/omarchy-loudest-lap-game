// How each level does over a whole tour: node scripts/levels.mjs [tours] [a level to try, as JSON, on top of Normal] [races at most]. Three players of the
// game's own, from a beginner to somebody good, drive the tour: races in order, again where the next stop stays shut, paid for each, with parts bought as they can afford them.
import { TRACKS, STOPS } from '../src/tracks.js';
import { buildRoad } from '../src/road.js';
import { newRace, tick, placeOf } from '../src/race.js';
import { newDriver, think, easeFor, DRIVERS, HABITS, SKILL } from '../src/rival.js';
import { newSeason, raceAt, rivalParts, settleRace, priceOf, buy, tuned, isWon, nextRace, RIVALS, UPGRADES } from '../src/season.js';
import { LOAD, SLOTS, CHARGES } from '../src/arms.js';

const PLAYERS = {
  beginner: { keys: true, late: 0.25, rough: 1, nerve: 0.85 },
  middling: { keys: true, late: 0.15, rough: 0.5 },
  good: { keys: true, late: 0.05 },
};

const DT = 1 / 120;
const tours = Number(process.argv[2] ?? 2);
const levels = process.argv[3] ? { tried: { ...SKILL.normal, ...JSON.parse(process.argv[3]) } } : SKILL;
const MOST = Number(process.argv[4] ?? 75); // races in a tour at most: three times as many as there are
const roads = new Map(TRACKS.map(t => [t.id, buildRoad(t)]));

function drive(tour, stop, n, how, skill, seed) {
  const { track, changed, guest } = raceAt(stop, n);
  const parts = rivalParts(stop);
  const charges = k => Object.fromEntries(SLOTS.map(s => [s, k]));
  const field = Object.keys(DRIVERS)
    .filter(name => name !== 'marla')
    .map(name => {
      const [kind, front, rear, boost] = HABITS[name];
      const out = guest && (guest.instead === 'marla' ? 'dov' : guest.instead) === name;
      const van = out ? guest.kind : kind;
      const ways = out ? guest.ways : DRIVERS[name].ways;
      return {
        name,
        kind: van,
        load: { front, rear, boost },
        tune: tuned(van, parts),
        charges: charges(CHARGES + RIVALS[stop]),
        how: { nerve: skill.nerve, late: skill.late, rough: skill.rough, ways },
      };
    });
  field.push({ name: 'marla', human: true, kind: tour.van, load: LOAD, tune: tuned(tour.van, tour.parts), charges: tour.charges, how });
  const race = newRace(roads.get(track), { laps: 4, field, arms: true, changed });
  const drivers = race.racers.map((r, i) => newDriver(race.road, r.van, { ...field[i].how, seed: seed * 4 + i }));
  const me = race.racers[3];
  race.count = 0;
  while (me.done === null && !race.over && race.time < 300) {
    for (const r of race.racers) if (!r.human) drivers[r.i].ease = easeFor(race, r, skill.follow, seed);
    tick(
      race,
      race.racers.map((r, i) => think(drivers[i], r, DT, race)),
      DT,
      race.racers.map(r => (r.human ? { help: true } : {})),
    );
    race.events.length = 0;
  }
  // How far apart they are when the player is through, in seconds: the winner and the one behind, or the player and the one ahead.
  const place = placeOf(race, me);
  const other = race.racers[race.order[place ? place - 1 : 1]];
  return { place, racer: me, apart: (Math.abs(me.way - other.way) / (race.road.length * 4)) * race.time };
}

for (const [level, skill] of Object.entries(levels))
  for (const [name, how] of Object.entries(PLAYERS)) {
    const places = [0, 0, 0, 0];
    let all = 0;
    let close = 0;
    let gaps = 0;
    let won = 0;
    for (let k = 1; k <= tours; k++) {
      const tour = newSeason();
      for (let n = 0; n < MOST && !isWon(tour); n++) {
        const leg = nextRace(tour);
        const { place, racer, apart } = drive(tour, leg.stop, leg.n, how, skill, k * 100 + n);
        places[place]++;
        all++;
        if (apart < 3) close++;
        gaps += apart;
        settleRace(tour, leg.stop, leg.n, place, { found: racer.money, kills: racer.kills });
        for (;;) {
          const part = Object.keys(UPGRADES)
            .filter(p => priceOf(tour, { part: p }) !== null)
            .sort((a, b) => priceOf(tour, { part: a }) - priceOf(tour, { part: b }))[0];
          if (!part || !buy(tour, { part })) break;
        }
      }
      if (isWon(tour)) won++;
    }
    console.log(
      `${level.padEnd(7)} ${name.padEnd(9)} places ${places.map(p => `${Math.round((100 * p) / all)}%`).join(' ')} | under 3 s apart ${Math.round((100 * close) / all)}%, mean ${(gaps / all).toFixed(1)} s | tours won ${won} of ${tours}, in ${(all / tours).toFixed(0)} races each`,
    );
  }
