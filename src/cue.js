// The race conducts the band: who leads, who is silent, and what the last lap does. It only asks; song.js decides at
// the bar line. Each van carries one part. A van alone has the guitar, and its best lap plays the keys.
import { askOrder, askSection, askLastLap, wreck, mend, wanted, PARTS } from './song.js';
import { gap } from './race.js';

export const MINE = 'guitar';
export const GHOST = 'keys';
const CLEAR = 0.15;
const SETTLED = 3; // seconds that count as really ahead; bars before a new lap may change the section
export const orderFor = lead => (lead === MINE ? [MINE, 'drums', 'bass', GHOST] : [GHOST, MINE, 'drums', 'bass']);
// The parts as the vans lie; parts nobody carries come last.
export const partsOf = race => {
  const list = race.order.map(i => race.racers[i].part);
  return [...list, ...PARTS.filter(p => !list.includes(p))];
};

// Once a step, before the race's events are cleared.
export function conduct(show, race) {
  const now = wanted(show);
  const alone = race.racers.length === 1;
  let order;
  if (alone) {
    const by = gap(race.racers[0]);
    const lead = by === null || by < -CLEAR ? MINE : by > CLEAR ? GHOST : now[0];
    order = lead === now[0] ? now : orderFor(lead);
  } else order = partsOf(race);
  if (order.join() !== now.join()) askOrder(show, order);
  for (const e of race.events) {
    if (e.what === 'fell' || e.what === 'wreck') wreck(show, race.racers[e.who].part);
    if (e.what === 'back') mend(show, race.racers[e.who].part);
    if (e.what !== 'lap' || e.who !== race.order[0]) continue; // only the first over the line moves the song on
    if (e.last) askLastLap(show, true);
    if (show.since >= SETTLED) askSection(show);
  }
}

// The last bar of a race: everybody's first stroke of it, all together, and held.
export function closing(bar) {
  const first = {};
  for (const e of bar.events) first[e.part] = Math.min(first[e.part] ?? Infinity, e.step);
  return {
    ...bar,
    events: bar.events
      .filter(e => e.step === first[e.part])
      .map(e => ({ ...e, step: 0, long: bar.seconds, fall: false, takes: e.takes.map(t => ({ ...t, at: 0 })) })),
  };
}
