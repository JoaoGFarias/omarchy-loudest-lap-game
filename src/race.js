// A race: the countdown, laps, falling and coming back, and the ghost to beat. No drawing in here: tick() leaves
// what happened in race.events, as data. The same hands at the same steps always give the same race.
import { spot, lineAt, onRoad, groundAt, turnTo, nextTo } from './road.js';
import { newVan, drive, fly, speedOf, spec } from './motor.js';
import { rails, RAIL } from './walls.js';
import { wheels } from './steer.js';
import { helped } from './help.js';
import { planOf } from './plan.js';
import { newTape, note, lapOf, ghostTime } from './ghost.js';

export const COUNT = 4, GRID = 7;                                    // stick clicks before the start; metres behind the line
const KNOCK = 3, LOST = 0.8, STUCK = 2.5, AGAIN = 9, BACKWARDS = 1.2;
// ghost: { time, list } of the lap to beat, or null. pulse: seconds between two clicks of the countdown.
export function newRace(road, { laps = 4, ghost = null, kind = 'stopgap', pulse = 0.8 } = {}) {
  const at = spot(road, -GRID);
  const van = newVan(kind, at);
  return { plan: planOf(road, spec(van)), road, laps, ghost, pulse, van, at: onRoad(road, at.x, at.z, at.piece.n), way: -GRID, count: COUNT * pulse, clicks: COUNT + 1, time: 0, lap: 0, lapTime: 0, times: [],
    best: ghost?.time ?? null, tape: newTape(), record: ghost, off: false, down: 0, still: 0, wrong: 0, warned: false, over: null, events: [] };
}
export const running = race => race.count <= 0;
// The way to go from here to the racing line a little ahead: what a player who points means by "along the road".
export function roadAhead({ road, van, at }) {
  const far = at.s + 4 + speedOf(van) * 0.36, goal = spot(road, far, lineAt(road, far).across);
  return Math.atan2(goal.z - van.z, goal.x - van.x);
}
// How far behind the ghost, in seconds; less than nothing is ahead of it, and null is no ghost, or no lap yet.
export const gap = race => race.ghost && race.way > 0 ? race.lapTime - ghostTime(race.ghost, race.way - race.lap * race.road.length) : null;

export function tick(race, hands, dt, how = {}) {
  const { road, van, events } = race;
  if (!running(race)) {
    race.count -= dt; const n = Math.max(0, Math.ceil(race.count / race.pulse - 1e-9));
    if (n !== race.clicks) { race.clicks = n; events.push({ what: 'count', n }); }
    return;
  }
  race.time += dt;
  if (race.down) { race.down += dt; van.vy -= 13 * dt; van.y += van.vy * dt; van.x += van.vx * dt; van.z += van.vz * dt; if (race.down > LOST) rescue(race); clock(race, dt); return; }
  const was = race.at, wish = wheels(van, hands, roadAhead(race), how), { gas, steer, hand } = how.help ? helped(van, was, road, wish, race.plan) : wish;
  drive(van, { gas, steer, hand }, dt, van.air ? undefined : groundAt(was), was.slope * Math.cos(van.angle - was.angle));
  if (!race.off) { const hit = rails(road, van, was.piece.n); if (hit) events.push({ what: hit.hard > KNOCK ? 'knock' : 'scrape', ...hit }); }
  const at = race.at = onRoad(road, van.x, van.z, was.piece.n);
  // Over the rail and outside, or into a gap: nothing carries it any more.
  if (Math.abs(at.across) > at.piece.half + 0.5 || van.y < at.y - 1) race.off = true;
  const flew = van.high, hard = fly(van, race.off || at.hole ? null : { y: at.y, climb: at.slope * (van.vx * Math.cos(at.angle) + van.vz * Math.sin(at.angle)) }, dt);
  if (hard) events.push({ what: 'land', hard, flew });
  if (van.y < at.y - 3) { race.down = dt; events.push({ what: 'fell' }); }
  const step = turnTo((at.s - was.s) / road.length * Math.PI * 2) / (Math.PI * 2) * road.length;       // over the line, the distance starts again
  race.way += step; clock(race, dt);
  // Standing still with a foot down means stuck; going back for a while means lost.
  race.still = gas && speedOf(van) < 1.5 ? race.still + dt : 0; if (race.still > STUCK) rescue(race);
  race.wrong = step < -0.01 ? race.wrong + dt : 0; if (!race.wrong) race.warned = false;
  if (race.wrong > BACKWARDS && !race.warned) { race.warned = true; events.push({ what: 'wrong' }); }
}

// The lap's clock runs from line to line, so that a standing start costs nothing in it.
function clock(race, dt) {
  const { road, van } = race, end = (race.lap + 1) * road.length;
  if (race.way < 0 || race.over) return;
  if (race.way >= end) {
    const time = race.lapTime, lap = lapOf(race.tape, time), best = race.best === null || time < race.best;
    race.times.push(time); race.lap++; if (best) { race.best = time; race.record = race.ghost = lap; }
    race.tape = newTape(); race.lapTime = 0;
    race.events.push({ what: 'lap', n: race.lap, time, best, last: race.lap === race.laps - 1 });
    if (race.lap === race.laps) { race.over = { time: race.time, times: race.times, fastest: Math.min(...race.times) }; race.events.push({ what: 'over' }); return; }
  }
  note(race.tape, race.lapTime, van, race.way - race.lap * road.length); race.lapTime += dt;
}

// Back on the road, at the last tile with room to get going: never on a slope or a gap, nor just before one.
export function gateBefore(road, n) {
  while ('jud'.includes(nextTo(road, n).kind) || [1, 2, 3].some(k => nextTo(road, n + k).kind === 'j')) n--;
  return nextTo(road, n);
}
export function rescue(race) {
  const { road, van } = race, p = gateBefore(road, race.at.piece.n), at = spot(road, p.s + 1), back = turnTo((at.piece.s + 1 - race.at.s) / road.length * Math.PI * 2) / (Math.PI * 2) * road.length;
  Object.assign(van, { x: at.x, y: at.y, z: at.z, angle: at.angle, vx: Math.cos(at.angle) * AGAIN, vz: Math.sin(at.angle) * AGAIN, vy: 0, spin: 0, air: false, high: 0, loose: 0 });
  race.way += back; Object.assign(race, { at: onRoad(road, at.x, at.z, p.n), off: false, down: 0, still: 0, wrong: 0 });
  race.events.push({ what: 'back' });
}
