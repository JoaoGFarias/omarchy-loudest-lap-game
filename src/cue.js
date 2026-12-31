// The race conducts the band: who leads, who is silent, and what the last lap does. It only asks; song.js decides at
// the bar line. Later each van carries one part. With one van, the guitar is yours and your best lap plays the keys.
import { askOrder, askSection, askLastLap, wreck, mend, wanted } from './song.js';
import { gap } from './race.js';

export const MINE = 'guitar', GHOST = 'keys';
const CLEAR = 0.15, SETTLED = 3;                                     // seconds that count as really ahead; bars before a new lap may change the section
export const orderFor = lead => lead === MINE ? [MINE, 'drums', 'bass', GHOST] : [GHOST, MINE, 'drums', 'bass'];

// Once a step, before the race's events are cleared.
export function conduct(show, race) {
  const by = gap(race), first = wanted(show)[0], lead = by === null ? MINE : by > CLEAR ? GHOST : by < -CLEAR ? MINE : first;
  if (lead !== first) askOrder(show, orderFor(lead));
  for (const e of race.events) {
    if (e.what === 'fell') wreck(show, MINE);
    if (e.what === 'back') mend(show, MINE);
    if (e.what === 'lap' && e.last) askLastLap(show, true);
    if (e.what === 'lap' && show.since >= SETTLED) askSection(show);
  }
}
// The last bar of a race: everybody's first stroke of it, all together, and held.
export function closing(bar) {
  const first = {}; for (const e of bar.events) first[e.part] = Math.min(first[e.part] ?? Infinity, e.step);
  return { ...bar, events: bar.events.filter(e => e.step === first[e.part]).map(e => ({ ...e, step: 0, long: bar.seconds, fall: false, takes: e.takes.map(t => ({ ...t, at: 0 })) })) };
}
