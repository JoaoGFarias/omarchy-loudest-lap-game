// A race: the countdown, laps, places, falling, wrecks and coming back, and with one van alone the ghost to beat. No
// drawing in here: tick() leaves what happened in race.events, as data; `who` is the number of the van it happened to.
// The same hands at the same steps always give the same race.
import { spot, lineAt, onRoad, turnTo, nextTo } from './road.js';
import { newVan, drive, fly, speedOf, spec, collide } from './motor.js';
import { rails } from './walls.js';
import { wheels } from './steer.js';
import { helped } from './help.js';
import { planOf } from './plan.js';
import { newTape, note, lapOf, ghostTime } from './ghost.js';
import { ready, holeAt, groundOf, meetThings, change } from './things.js';
import { SLOTS, loaded, reload, fire, shotsOn, under, cool, hurt } from './arms.js';

export const COUNT = 4;
export const GRID = 7; // stick clicks before the start; metres behind the line
const KNOCK = 3;
const LOST = 0.8;
const WRECK = 2.5;
const STUCK = 2.5;
const AGAIN = 9;
const BACKWARDS = 1.2;
const SPARED = 1.6;
const ROW = 6.5;
// Harm by a rail or another van: only what is harder than BRUISE metres a second counts.
const BRUISE = 7;
const BY_RAIL = 1.3;
const BY_VAN = 2.2;

// field: the vans, first on the grid first: { part, name, kind, tune, load, charges, human }. pulse: seconds between two
// clicks of the countdown. changed: with what the last lap changes from the start. ghost: { time, list } of the lap to beat for one van alone, or null. arms: whether they carry any.
export function newRace(
  road,
  { laps = 4, ghost = null, field = [{ human: true }], pulse = 0.8, arms = field.length > 1, changed = false } = {},
) {
  const race = {
    road,
    laps,
    pulse,
    arms,
    count: COUNT * pulse,
    clicks: null,
    time: 0,
    racers: [],
    shots: [],
    traps: [],
    over: null,
    events: [],
    things: ready(road),
    changed: false,
  };
  if (changed) {
    change(race);
    race.events = [];
  }
  field.forEach(({ part = 'guitar', name = '', kind = 'stopgap', tune, load, charges, human = false }, i) => {
    const at = spot(road, -GRID - Math.floor(i / 2) * ROW, field.length > 1 ? (i % 2 ? 1.8 : -1.8) : 0);
    const van = newVan(kind, at);
    van.tune = tune;
    van.sure = !!spec(van).sure;
    const full = spec(van).health;
    race.racers.push({
      i,
      part,
      name,
      human,
      road,
      van,
      plan: planOf(road, spec(van)),
      at: onRoad(road, at.x, at.z, at.piece.n),
      way: -GRID - Math.floor(i / 2) * ROW,
      lap: 0,
      lapTime: 0,
      times: [],
      ghost,
      best: ghost?.time ?? null,
      tape: newTape(),
      record: ghost,
      off: false,
      down: 0,
      wrecked: false,
      still: 0,
      wrong: 0,
      warned: false,
      done: null,
      health: full,
      full,
      arms: loaded(load, charges),
      boost: 0,
      slip: 0,
      safe: 0,
      struck: 0,
      money: 0,
      held: {},
      from: null,
      hits: 0,
      kills: 0,
      wrecks: 0,
      falls: 0,
    });
  });
  race.order = race.racers.map(r => r.i);
  return race;
}

export const running = race => race.count <= 0;
// The way to go from here to the racing line a little ahead: what a player who points means by "along the road".
export function roadAhead({ road, van, at }) {
  const far = at.s + 4 + speedOf(van) * 0.36;
  const goal = spot(road, far, lineAt(road, far).across);
  return Math.atan2(goal.z - van.z, goal.x - van.x);
}

// How far behind the ghost, in seconds; less than nothing is ahead of it, and null is no ghost, or no lap yet.
export const gap = racer =>
  racer.ghost && racer.way > 0 ? racer.lapTime - ghostTime(racer.ghost, racer.way - racer.lap * racer.road.length) : null;
export const placeOf = (race, racer) => race.order.indexOf(racer.i);

// hands: one for each van: { gas, steer, hand, point } and whether { front, rear, boost } are pressed. how: { auto, help } for each.
export function tick(race, hands, dt, how) {
  const { racers, events } = race;
  if (!running(race)) {
    race.count -= dt;
    const n = Math.max(0, Math.ceil(race.count / race.pulse - 1e-9));
    if (n !== race.clicks) {
      race.clicks = n;
      events.push({ what: 'count', n });
    }
    return;
  }
  race.time += dt;
  for (const r of racers) move(race, r, hands[r.i] ?? {}, dt, how?.[r.i] ?? {});
  for (const a of racers) for (const b of racers) if (a.i < b.i && !a.down && !b.down && !a.safe && !b.safe) meet(race, a, b);
  shotsOn(race, dt);
  if (race.laps > 1 && racers.length > 1 && racers.some(r => r.lap >= race.laps - 1)) change(race);
  for (const r of racers)
    if (r.health <= 0 && !r.down) {
      r.down = dt;
      r.wrecked = true;
    }
  race.order = [...racers].sort((a, b) => (a.done ?? Infinity) - (b.done ?? Infinity) || b.way - a.way).map(r => r.i);
  if (!race.over && racers.every(r => r.done !== null || (!r.human && racers.some(q => q.human)))) {
    const [first] = race.order.map(i => racers[i]);
    race.over = { time: first.done ?? race.time, order: [...race.order], times: racers[0].times, fastest: Math.min(...racers[0].times) };
    events.push({ what: 'over' });
  }
}

function meet(race, a, b) {
  const hard = collide(a.van, b.van);
  if (!hard) return;
  race.events.push({ what: 'bump', who: a.i, with: b.i, hard, x: (a.van.x + b.van.x) / 2, z: (a.van.z + b.van.z) / 2 });
  if (!race.arms) return;
  const ma = spec(a.van).heavy;
  const mb = spec(b.van).heavy;
  const harm = (hard - BRUISE) * BY_VAN;
  hurt(race, a, (harm * mb) / (ma + mb), b.i);
  hurt(race, b, (harm * ma) / (ma + mb), a.i);
}

function move(race, racer, hands, dt, how) {
  const { road, van } = racer;
  const tell = (what, more) => race.events.push({ what, who: racer.i, ...more });
  if (racer.down) {
    racer.down += dt;
    if (!racer.wrecked) {
      fly(van, null, dt);
      van.x += van.vx * dt;
      van.z += van.vz * dt;
    }
    if (racer.down > (racer.wrecked ? WRECK : LOST)) rescue(race, racer);
    clock(race, racer, dt);
    return;
  }
  cool(racer, dt);
  if (race.arms)
    for (const slot of SLOTS) {
      if (hands[slot] && !racer.held[slot]) fire(race, racer, slot);
      racer.held[slot] = !!hands[slot];
    }
  const was = racer.at;
  const wish = wheels(van, hands, roadAhead(racer), how);
  const { gas, steer, hand } = how.help ? helped(van, was, road, wish, racer.plan) : wish;
  drive(van, { gas, steer, hand }, dt, under(race, racer, groundOf(race, was)), was.slope * Math.cos(van.angle - was.angle));
  if (!racer.off) {
    const hit = rails(road, van, was.piece.n);
    if (hit) {
      tell(hit.hard > KNOCK ? 'knock' : 'scrape', hit);
      if (race.arms) hurt(race, racer, (hit.hard - BRUISE) * BY_RAIL);
    }
  }
  const at = (racer.at = onRoad(road, van.x, van.z, was.piece.n));
  // Over the rail and outside, or into a gap: nothing carries it any more.
  if (Math.abs(at.across) > at.piece.half + 0.5 || van.y < at.y - 1) racer.off = true;
  const hole = !racer.off && holeAt(race, at);
  const flew = van.high;
  const hard = fly(
    van,
    racer.off || hole ? null : { y: at.y, climb: at.slope * (van.vx * Math.cos(at.angle) + van.vz * Math.sin(at.angle)) },
    dt,
  );
  if (!racer.off) {
    const harm = meetThings(race, racer, was, dt, tell);
    if (race.arms) hurt(race, racer, harm);
  }
  if (hard) tell('land', { hard, flew });
  if (van.y < at.y - 3) {
    racer.down = dt;
    racer.falls++;
    tell('fell');
  }
  const step = (turnTo(((at.s - was.s) / road.length) * Math.PI * 2) / (Math.PI * 2)) * road.length; // over the line, the distance starts again
  racer.way += step;
  clock(race, racer, dt);
  // Standing still with a foot down means stuck; going back for a while means lost.
  racer.still = gas && speedOf(van) < 1.5 ? racer.still + dt : 0;
  if (racer.still > STUCK) rescue(race, racer);
  racer.wrong = step < -0.01 ? racer.wrong + dt : 0;
  if (!racer.wrong) racer.warned = false;
  if (racer.wrong > BACKWARDS && !racer.warned) {
    racer.warned = true;
    tell('wrong');
  }
}

// The lap's clock runs from line to line, so that a standing start costs nothing in it.
function clock(race, racer, dt) {
  const { road, van } = racer;
  const end = (racer.lap + 1) * road.length;
  if (racer.way < 0 || racer.done !== null) return;
  if (racer.way >= end) {
    const time = racer.lapTime;
    const lap = lapOf(racer.tape, time);
    const best = racer.best === null || time < racer.best;
    racer.times.push(time);
    racer.lap++;
    if (best) {
      racer.best = time;
      racer.record = lap;
      if (race.racers.length === 1) racer.ghost = lap;
    }
    racer.tape = newTape();
    racer.lapTime = 0;
    reload(racer);
    race.events.push({ what: 'lap', who: racer.i, n: racer.lap, time, best, last: racer.lap === race.laps - 1 });
    if (racer.lap === race.laps) {
      racer.done = race.time;
      race.events.push({ what: 'done', who: racer.i });
      return;
    }
  }
  if (racer.human) note(racer.tape, racer.lapTime, van, racer.way - racer.lap * road.length);
  racer.lapTime += dt;
}

// Back on the road, at the last tile with room to get going: never on a slope or a gap, nor just before one.
export function gateBefore(road, n) {
  const bad = p => 'jud'.includes(p.kind) || p.open || p.things.some(t => ['hole', 'crust', 'rake', 'blade', 'pane'].includes(t.what));
  while (
    bad(nextTo(road, n)) ||
    [1, 2, 3].some(k => nextTo(road, n + k).kind === 'j' || (k < 3 && nextTo(road, n + k).things.some(t => t.what === 'hole')))
  )
    n--;
  return nextTo(road, n);
}

export function rescue(race, racer) {
  const { road, van } = racer;
  const gate = gateBefore(road, racer.at.piece.n);
  const at = spot(road, gate.s + 1);
  const back = (turnTo(((at.piece.s + 1 - racer.at.s) / road.length) * Math.PI * 2) / (Math.PI * 2)) * road.length;
  Object.assign(van, {
    x: at.x,
    y: at.y,
    z: at.z,
    angle: at.angle,
    vx: Math.cos(at.angle) * AGAIN,
    vz: Math.sin(at.angle) * AGAIN,
    vy: 0,
    spin: 0,
    air: false,
    high: 0,
    loose: 0,
  });
  if (racer.wrecked) racer.health = racer.full;
  racer.way += back;
  Object.assign(racer, {
    at: onRoad(road, at.x, at.z, gate.n),
    off: false,
    down: 0,
    wrecked: false,
    still: 0,
    wrong: 0,
    slip: 0,
    boost: 0,
    safe: SPARED,
  });
  race.events.push({ what: 'back', who: racer.i });
}
