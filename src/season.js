// The season: 25 races at five stops, what they pay, the garage, and what is kept of it. No drawing in here.
// Nothing is ever lost: a race can be driven again for half the money, and the best place counts.
import { STOPS } from './tracks.js';
import { VANS } from './motor.js';
import { SLOTS, CHARGES } from './arms.js';

export const PRIZES = [5000, 3500, 2500, 1500];
export const POINTS = [5, 3, 1, 0];
export const ENOUGH = 9;
export const RACES = 5;
export const START = 4000;
export const EXTRA = 500;
export const UPGRADES = { engine: { push: 0.05, top: 0.03 }, tyres: { grip: 0.06 }, springs: { land: -0.3 }, body: { health: 20 } };
export const PRICES = { part: [3000, 6000, 10000], charge: [2500, 4000, 6000] };
// A musician who plays the fifth race at a stop in a rival's place: whose, and how they drive.
export const GUESTS = {
  drain: { called: 'Bram Okoro', instead: 'osk', kind: 'anvil', ways: { eager: 0.4, aim: 0.5, block: 1, shy: 0.2 } },
  pans: { called: 'Tamsin Ruck', instead: 'marla', kind: 'nipper', ways: { eager: 0.6, aim: 0.5, shy: 0.8 } },
  ridge: { called: 'Gus Ferrow', instead: 'dov', kind: 'longcase', ways: { eager: 0.7, aim: 0.6, leader: 1, shy: 0.4 } },
  glass: { called: 'Pilar Dusk', instead: 'ines', kind: 'stilt', ways: { eager: 0.5, aim: 0.5, miner: 1, shy: 0.7 } },
  mast: { called: 'Edda Lund', instead: 'marla', kind: 'stopgap', ways: { eager: 0.7, aim: 0.8, revenge: 1, shy: 0.4 } },
};

// Easier rivals are offered after two last places in a row, on any level but the easiest. lasts: how many it has been, or
// REFUSED, which stays for the rest of the tour.
export const REFUSED = -1;
export const lastsAfter = (lasts, last, level) => (lasts === REFUSED ? REFUSED : last && level !== 'easy' ? lasts + 1 : 0);
export const offersEasier = lasts => lasts >= 2;

const NONE = () => Object.fromEntries(Object.keys(UPGRADES).map(k => [k, 0]));
const whole = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
export const newSeason = () => ({
  v: 1,
  money: START,
  van: 'stopgap',
  owned: ['stopgap'],
  parts: NONE(),
  charges: Object.fromEntries(SLOTS.map(s => [s, CHARGES])),
  places: STOPS.map(() => Array(RACES).fill(null)),
  told: 0,
  lasts: 0,
});

// What was kept, if it is whole; or else null.
export function seasonFrom(data) {
  if (
    data?.v !== 1 ||
    !whole(data.money, 0, 1e9) ||
    !whole(data.told, 0, STOPS.length + 1) ||
    !whole(data.lasts ?? 0, REFUSED, 1e9) ||
    !Array.isArray(data.owned) ||
    !data.owned.every(k => k in VANS) ||
    !data.owned.includes(data.van)
  )
    return null;
  if (!Object.keys(UPGRADES).every(k => whole(data.parts?.[k], 0, 3)) || !SLOTS.every(s => whole(data.charges?.[s], CHARGES, CHARGES + 3)))
    return null;
  return Array.isArray(data.places) &&
    data.places.length === STOPS.length &&
    data.places.every(l => Array.isArray(l) && l.length === RACES && l.every(p => p === null || whole(p, 0, 3)))
    ? data
    : null;
}

export const pointsAt = (season, stop) => season.places[stop].reduce((sum, p) => sum + (p === null ? 0 : POINTS[p]), 0);
export const isOpen = (season, stop) => STOPS.slice(0, stop).every((_, i) => pointsAt(season, i) >= ENOUGH);
export const isWon = season => isOpen(season, STOPS.length);
// The race to drive next: the first one not driven yet at the last open stop, or where the most is still to be gained.
export function nextRace(season) {
  let stop = STOPS.length - 1;
  while (!isOpen(season, stop)) stop--;
  const list = season.places[stop];
  const fresh = list.indexOf(null);
  return { stop, n: fresh >= 0 ? fresh : list.indexOf(Math.max(...list)) };
}

// The fifth race is the fourth track again, with what the last lap changes from the start, and with a guest.
export const raceAt = (stop, n) => ({
  track: STOPS[stop].tracks[Math.min(n, 3)],
  changed: n === 4,
  guest: n === 4 ? GUESTS[STOPS[stop].id] : null,
});

// What a place pays at a stop: a quarter more at each. found: money from the road; kills: vans stopped.
export const payFor = (season, stop, n, place, found, kills) => {
  const half = season.places[stop][n] === null ? 1 : 0.5;
  return Math.round((PRIZES[place] * (1 + stop * 0.25) + found + kills * EXTRA) * half);
};

export function settleRace(season, stop, n, place, { found = 0, kills = 0 } = {}) {
  const pay = payFor(season, stop, n, place, found, kills);
  const was = season.places[stop][n];
  const before = isOpen(season, stop + 1);
  season.money += pay;
  season.places[stop][n] = was === null ? place : Math.min(was, place);
  return { pay, opened: !before && isOpen(season, stop + 1) };
}

// The garage. item: { van }, { part } or { charge }. Null: there is no more of it.
export function priceOf(season, { van, part, charge }) {
  if (van) return season.owned.includes(van) ? null : VANS[van].price;
  return (part ? PRICES.part[season.parts[part]] : PRICES.charge[season.charges[charge] - CHARGES]) ?? null;
}

export function buy(season, item) {
  const price = priceOf(season, item);
  if (price === null || price > season.money) return false;
  season.money -= price;
  if (item.van) {
    season.owned.push(item.van);
    season.van = item.van;
  } else if (item.part) season.parts[item.part]++;
  else season.charges[item.charge]++;
  return true;
}

// A kind of van with parts in it. They fit every van.
export function tuned(kind, parts) {
  const van = { ...VANS[kind], land: VANS[kind].land ?? 1 };
  for (const [part, steps] of Object.entries(parts))
    for (const [key, k] of Object.entries(UPGRADES[part]))
      van[key] = key === 'health' ? van.health + k * steps : van[key] * (1 + k * steps);
  return van;
}

// The rivals buy parts too, a step at a time, and never more than one can have bought by then.
export const RIVALS = [0, 0, 1, 1, 2];
export const rivalParts = stop => ({ engine: RIVALS[stop], tyres: RIVALS[stop], springs: RIVALS[stop], body: RIVALS[stop] });
