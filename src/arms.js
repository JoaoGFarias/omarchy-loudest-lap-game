// What the vans carry: one thing for the front, one for the rear, one boost, each with a few charges that are full
// again at the line. Sound is the weapon here: nobody gets hurt, only paint. No drawing in here.
import { onRoad, turnTo, spot, nextTo } from './road.js';
import { FALL } from './motor.js';
import { shotMeets } from './things.js';

export const SLOTS = ['front', 'rear', 'boost'];
export const CHARGES = 3;
export const ARMS = {
  shout: { slot: 'front', pace: 60, harm: 22, life: 1.4, size: 1.9 },
  howl: { slot: 'front', pace: 36, harm: 30, life: 3.2, size: 1.7, turn: 2.6 },
  blare: { slot: 'front', reach: 12, wide: 0.62, harm: 14, push: 9 },
  spill: { slot: 'rear', life: 20, size: 2.6, slip: 1 },
  stomp: { slot: 'rear', life: 30, size: 1.7, harm: 30, up: 6.5 },
  hum: { slot: 'rear', life: 5, slow: 0.75 },
  overdrive: { slot: 'boost', time: 1.2, push: 1.45, top: 1.25 },
  hop: { slot: 'boost', up: FALL * 0.4 },
};

export const LOAD = { front: 'shout', rear: 'spill', boost: 'overdrive' };
export const WAIT = { front: 0.5, rear: 0.5, boost: 1.3 };
export const KINDS = Object.fromEntries(SLOTS.map(slot => [slot, Object.keys(ARMS).filter(k => ARMS[k].slot === slot)]));
// What a van starts with: { front, rear, boost } as kinds, and how many charges of each.
export const loaded = (load = LOAD, charges = {}) =>
  Object.fromEntries(
    SLOTS.map(slot => {
      const of = charges[slot] ?? CHARGES;
      return [slot, { kind: load[slot] ?? LOAD[slot], left: of, of, wait: 0 }];
    }),
  );
export const reload = racer => {
  for (const slot of SLOTS) racer.arms[slot].left = racer.arms[slot].of;
};

// Harm from outside. by: who did it, or null for a rail. A van just put back on the road is spared for a moment.
export function hurt(race, racer, harm, by = null) {
  if (racer.safe > 0 || racer.down || racer.done !== null || harm <= 0) return false;
  racer.health -= harm;
  if (by !== null && by !== racer.i) {
    racer.from = by;
    race.racers[by].hits++;
  }
  race.events.push({ what: 'hurt', who: racer.i, by, harm });
  if (racer.health > 0) return true;
  racer.health = 0;
  racer.wrecks++;
  if (by !== null && by !== racer.i) {
    race.racers[by].kills++;
  }
  race.events.push({ what: 'wreck', who: racer.i, by });
  return true;
}

const near = (van, x, y, z, far) => Math.hypot(van.x - x, van.z - z) < far && Math.abs(van.y - y) < 2;

// Fires what is in a slot. Returns whether something came out.
export function fire(race, racer, slot) {
  const arm = racer.arms[slot];
  const a = ARMS[arm.kind];
  const { van, at, i } = racer;
  if (!arm.left || arm.wait > 0 || racer.down || (arm.kind === 'hop' && van.air)) return false;
  arm.left--;
  arm.wait = WAIT[slot];
  race.events.push({ what: 'fire', who: i, kind: arm.kind, x: van.x, y: van.y, z: van.z, angle: van.angle });
  const cos = Math.cos(van.angle);
  const sin = Math.sin(van.angle);
  if (a.pace)
    race.shots.push({
      kind: arm.kind,
      by: i,
      x: van.x + cos * 2.4,
      y: van.y,
      z: van.z + sin * 2.4,
      angle: van.angle,
      n: at.piece.n,
      age: 0,
    });
  else if (arm.kind === 'blare') {
    for (const other of race.racers)
      if (other !== racer && !other.down) {
        const dx = other.van.x - van.x;
        const dz = other.van.z - van.z;
        const far = Math.hypot(dx, dz) || 1;
        const off = Math.abs(turnTo(Math.atan2(dz, dx) - van.angle));
        if (far > a.reach || off > a.wide || Math.abs(other.van.y - van.y) > 2 || !hurt(race, other, a.harm, i)) continue;
        other.van.vx += (dx / far) * a.push;
        other.van.vz += (dz / far) * a.push;
      }
  } else if (a.slot === 'rear')
    race.traps.push({ kind: arm.kind, by: i, x: van.x - cos * 3, y: at.y, z: van.z - sin * 3, n: at.piece.n, age: 0 });
  else if (arm.kind === 'hop') {
    van.vy = a.up;
    van.y += 0.06;
    van.air = true;
  } else racer.boost = a.time;
  return true;
}

// Shots fly on along the ground, traps lie and wait. Whatever is spent disappears.
export function shotsOn(race, dt) {
  const { road, racers } = race;
  race.shots = race.shots.filter(s => {
    const a = ARMS[s.kind];
    s.age += dt;
    if (s.age > a.life) return false;
    if (a.turn) {
      // it goes for the nearest van ahead of it, along the road until it is close
      const at = onRoad(road, s.x, s.z, s.n);
      let goal = null;
      let best = 40;
      for (const { van, i, down } of racers) {
        const far = Math.hypot(van.x - s.x, van.z - s.z);
        if (
          i !== s.by &&
          !down &&
          far < best &&
          Math.abs(van.y - s.y) < 3 &&
          Math.abs(turnTo(Math.atan2(van.z - s.z, van.x - s.x) - s.angle)) < 1.3
        ) {
          best = far;
          goal = van;
        }
      }
      if (best > 13) goal = spot(road, at.s + 9, at.across * 0.7);
      const off = turnTo(Math.atan2(goal.z - s.z, goal.x - s.x) - s.angle);
      s.angle += Math.max(-a.turn * dt, Math.min(a.turn * dt, off));
    }
    s.x += Math.cos(s.angle) * a.pace * dt;
    s.z += Math.sin(s.angle) * a.pace * dt;
    const at = onRoad(road, s.x, s.z, s.n);
    s.n = at.piece.n;
    s.y = at.y;
    shotMeets(race, at);
    if (at.past > 0.4) {
      race.events.push({ what: 'miss', x: s.x, y: s.y, z: s.z, kind: s.kind });
      return false;
    }
    const hit = racers.find(r => r.i !== s.by && !r.down && near(r.van, s.x, s.y, s.z, a.size));
    if (!hit) return true;
    race.events.push({ what: 'hit', who: hit.i, by: s.by, kind: s.kind, x: s.x, y: s.y, z: s.z });
    if (hurt(race, hit, a.harm, s.by)) {
      hit.van.vx += Math.cos(s.angle) * 2.5;
      hit.van.vz += Math.sin(s.angle) * 2.5;
      hit.van.spin += s.kind === 'howl' ? 1.2 : 0.5;
    }
    return false;
  });
  race.traps = race.traps.filter(t => {
    const a = ARMS[t.kind];
    t.age += dt;
    if (t.age > a.life) return false;
    for (const r of racers) {
      if (r.down || r.van.air || (r.i === t.by && t.age < 1.5) || !near(r.van, t.x, t.y, t.z, a.size)) continue;
      if (t.kind === 'spill') {
        if (!r.van.sure) {
          if (!(r.slip > 0)) race.events.push({ what: 'slip', who: r.i, by: t.by });
          r.slip = a.slip;
          r.from = t.by;
        }
        continue;
      }
      race.events.push({ what: 'hit', who: r.i, by: t.by, kind: t.kind, x: t.x, y: t.y, z: t.z });
      if (hurt(race, r, a.harm, t.by)) {
        r.van.vy = a.up;
        r.van.y += 0.06;
        r.van.air = true;
      }
      return false;
    }
    return true;
  });
}

// How the ground and what a van runs on just now change its drive: a slick under it, a hum around it, a boost.
export function under(race, racer, ground) {
  let { grip, drag } = ground;
  let push = 1;
  let top = 1;
  if (racer.van.sure) {
    grip = 1;
    drag = 0;
  }
  if (racer.slip > 0) grip = Math.min(grip, 0.2);
  if (
    race.traps.some(
      t =>
        t.kind === 'hum' &&
        !(t.by === racer.i && t.age < 1) &&
        Math.abs(t.y - racer.at.y) < 2 &&
        [0, -1].some(k => nextTo(race.road, t.n + k) === racer.at.piece),
    )
  )
    top = ARMS.hum.slow;
  if (racer.boost > 0) {
    push *= ARMS.overdrive.push;
    top *= ARMS.overdrive.top;
  }
  return { grip, drag, push, top };
}

export const cool = (racer, dt) => {
  for (const slot of SLOTS) racer.arms[slot].wait = Math.max(0, racer.arms[slot].wait - dt);
  for (const k of ['boost', 'slip', 'safe', 'struck']) racer[k] = Math.max(0, racer[k] - dt);
};
