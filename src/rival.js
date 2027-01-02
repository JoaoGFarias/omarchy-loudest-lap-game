// Drivers without hands: they drive with the same inputs as a player, in the same vans with the same charges. They are
// the rivals, they measure the tracks, and one goes round behind the title. No drawing in here.
import { lineAt, spot, onRoad, turnTo, nextTo } from './road.js';
import { avoid } from './things.js';
import { spec, speedOf } from './motor.js';
import { pointOf, VIEW } from './steer.js';
import { planOf } from './plan.js';
import { ARMS } from './arms.js';
import { dice } from './song.js';

// How they fight, each from 0 to 1. eager: how readily they shoot. aim: how exactly it has to fit first. corner: traps
// go down in bends rather than in front of whoever is close. ram: they steer into others. shy: how far they keep away.
// block: they move in front of whoever comes up. last: they save the boost for the last lap. blind: they ignore traps.
// leader, revenge: whom they shoot at first. miner: traps go on the best line whenever there is one.
const PLAIN = {
  eager: 0.5,
  aim: 0.5,
  corner: 0.3,
  ram: 0,
  shy: 0.5,
  block: 0,
  last: 0,
  blind: 0,
  leader: 0,
  revenge: 0,
  miner: 0,
  spend: 0,
};

export const DRIVERS = {
  marla: { called: 'Marla Quill', part: 'guitar', age: 41, ways: { eager: 0.95, aim: 0.25, spend: 1, shy: 0.4 } },
  dov: { called: 'Dov Haskett', part: 'bass', age: 38, ways: { eager: 0.45, aim: 0.6, corner: 1, last: 1, shy: 0.6 } },
  osk: { called: 'Osk Brandvold', part: 'drums', age: 52, ways: { eager: 0.5, aim: 0.4, ram: 1, block: 0.8, blind: 1, shy: 0 } },
  ines: { called: 'Ines Calloway', part: 'keys', age: 46, ways: { eager: 0.3, aim: 0.95, shy: 1 } },
};

// Rivals for a race of one's own: the three drivers one hasn't picked, each in a van and with things they like.
export const HABITS = {
  marla: ['nipper', 'shout', 'spill', 'overdrive'],
  dov: ['stilt', 'shout', 'spill', 'overdrive'],
  osk: ['anvil', 'blare', 'stomp', 'overdrive'],
  ines: ['longcase', 'howl', 'hum', 'overdrive'],
};

// The levels: how close to the limit they drive, how late they act, how much they miss. follow: see easeFor.
export const SKILL = {
  easy: { nerve: 0.8, late: 0.2, rough: 0.75, follow: { likes: [0], slow: 0.12, quick: 0.05, per: 0.0025, last: false } },
  normal: {
    nerve: 0.98,
    late: 0.12,
    rough: 0.45,
    follow: { likes: [30, 10, -30, -40, -50], slow: 0.5, quick: 0.1, per: 0.02, last: true },
  },
  hard: { nerve: 1.12, late: 0.05, rough: 0.2, follow: { likes: [0], slow: 0.12, quick: 0.05, per: 0.0025, last: false } },
};

export const LEVELS = Object.keys(SKILL);
export const easierThan = level => LEVELS[LEVELS.indexOf(level) - 1];
// The level to start with. A new player gets a fair fight. A tour from before that, with no level kept beside it, was
// driven on Easy, and stays there.
export const levelFor = (chosen, onTour) => (LEVELS.includes(chosen) ? chosen : onTour ? 'easy' : 'normal');

// late: seconds between seeing and doing. rough: 0 drives the line, 1 misses it by up to two metres and misjudges corners.
// keys: only full left or right, as on a keyboard. point: steers by pointing, in the eight ways that arrow keys give.
// nerve: how close to the limit; ways: see above; fights: whether it uses what it carries.
export function newDriver(
  road,
  van,
  { late = 0, rough = 0, keys = false, point = false, seed = 1, nerve = 0.97, ways = {}, fights = true } = {},
) {
  return {
    late,
    rough,
    keys,
    point,
    fights,
    ways: { ...PLAIN, ...ways },
    plan: planOf(road, spec(van), nerve),
    roll: dice(seed),
    queue: [],
    clock: 0,
    change: 0,
    miss: 0,
    judge: 1,
    side: 0,
    think: 0,
    ease: 1,
    shots: {},
  };
}

export function think(driver, racer, dt, race = null) {
  const { road, van, at } = racer;
  const { plan, rough, roll } = driver;
  const pace = speedOf(van);
  driver.clock += dt;
  if (driver.clock >= driver.change) {
    driver.change += 0.7;
    driver.miss = (roll() * 2 - 1) * 2 * rough;
    driver.judge = 1 + (roll() * 2 - 0.8) * 0.16 * rough;
  }
  if (race) {
    driver.think -= dt;
    if (driver.think <= 0) {
      driver.think = 0.1;
      survey(driver, racer, race);
    }
  }
  const far = at.s + 4 + pace * 0.36;
  const room = at.piece.half - 1.4;
  const aim = spot(road, far, Math.max(-room, Math.min(room, lineAt(road, far).across + driver.miss + driver.side)));
  const way = Math.atan2(aim.z - van.z, aim.x - van.x);
  const off = turnTo(way - van.angle);
  const wish = plan[Math.floor((((at.s + pace * 0.06) / road.length) % 1) * plan.length)] * driver.judge * driver.ease;
  const gas = pace < wish ? 1 : pace > wish + 1.5 ? -1 : 0;
  let hands;
  if (driver.point) {
    const eighth = (Math.round((way + VIEW) / (Math.PI / 4)) * Math.PI) / 4;
    hands = { gas, point: pointOf(Math.cos(eighth), Math.sin(eighth)) };
  } else hands = { gas, steer: driver.keys ? (Math.abs(off) > 0.09 ? Math.sign(off) : 0) : Math.max(-1, Math.min(1, off * 3)) };
  Object.assign(hands, driver.shots);
  driver.queue.push({ at: driver.clock + driver.late, hands });
  let now = { gas: 0, steer: 0 };
  while (driver.queue.length && driver.queue[0].at <= driver.clock + 1e-9) now = driver.last = driver.queue.shift().hands;
  return driver.last ?? now;
}

// Ten times a second: who and what is near, which side to take, and whether to fire.
function survey(driver, racer, race) {
  const { road, van, at } = racer;
  const { ways } = driver;
  const pace = speedOf(van);
  const line = lineAt(road, at.s + pace * 0.5).across;
  const half = at.piece.half - 1.5;
  const others = race.racers
    .filter(r => !r.down && Math.abs(r.van.y - van.y) < 3)
    .map(r => ({ r, far: apart(road, r.at.s, at.s), across: r.at.across - at.across }));
  let side = 0;
  const next = others.filter(o => o.far > 0 && o.far < 16).sort((a, b) => a.far - b.far)[0];
  const behind = others.filter(o => o.far < 0 && o.far > -14).sort((a, b) => b.far - a.far)[0];
  // Round whoever is slower and in the way, on the side with more room; or right into them.
  if (next) {
    const rush = pace - speedOf(next.r.van);
    if (ways.ram > 0.5 && next.far < 9) side = next.r.at.across - line;
    else if (rush > -1 && Math.abs(next.across) < 2.6)
      side = (next.r.at.across > 0 ? -1 : 1) * (1.6 + ways.shy) + (next.r.at.across - line);
  } else if (behind && ways.block > 0.5 && behind.far > -9) side = (behind.r.at.across - line) * 0.7;
  // Traps ahead: whoever looks goes round them.
  if (ways.blind < 0.5)
    for (const t of race.traps)
      if (t.kind !== 'hum') {
        const lies = onRoad(road, t.x, t.z, t.n);
        const d = apart(road, lies.s, at.s);
        if (d > 0 && d < 9 + pace * 0.6 && Math.abs(t.y - van.y) < 3) {
          const mine = lineAt(road, lies.s).across + side;
          if (Math.abs(mine - lies.across) < 3) side += (lies.across > 0 ? lies.across - 3.2 : lies.across + 3.2) - mine;
        }
      }
  // Things on the road ahead, where they will be when it gets there.
  for (let k = 0; k < 4; k++) {
    const p = nextTo(road, at.piece.n + k);
    const d = apart(road, p.s + p.long / 2, at.s);
    if (d < -4 || d > 8 + pace * 1.1) continue;
    const mine = lineAt(road, p.s + p.long / 2).across + side;
    for (const { across, wide } of avoid(race, p, race.time + Math.max(0, d) / Math.max(8, pace)))
      if (Math.abs(mine - across) < wide + 1.3) side += (across > 0 ? across - wide - 1.4 : across + wide + 1.4) - mine;
  }
  driver.side = Math.max(-half - line, Math.min(half - line, side));
  driver.shots = driver.fights && race.arms ? shoot(driver, racer, race, others, behind) : {};
}

// How far one place on the track is ahead of another, the shorter way round.
const apart = (road, to, from) => {
  const laps = (to - from) / road.length;
  return (laps - Math.round(laps)) * road.length;
};

function shoot(driver, racer, race, others, behind) {
  const { ways, roll } = driver;
  const { van, at, arms, held } = racer;
  const out = {};
  const place = race.order.indexOf(racer.i);
  const lastLap = racer.lap >= race.laps - 1;
  const ready = slot => arms[slot].left > 0 && arms[slot].wait <= 0 && !held[slot];
  const careless = ways.spend && place > 1 ? 0.5 : 0;
  if (ready('front')) {
    const a = ARMS[arms.front.kind];
    const reach = a.reach ?? (a.turn ? 32 : 26);
    const want = others.filter(o => o.far > 1 && o.far < reach && o.r.done === null);
    for (const { r, far } of want) {
      const dx = r.van.x - van.x;
      const dz = r.van.z - van.z;
      const off = Math.abs(turnTo(Math.atan2(dz, dx) - van.angle));
      const wide = a.reach ? a.wide * 0.9 : a.turn ? 0.7 : Math.atan2(1.6 + (1 - ways.aim) * 2.2 + careless * 4, far);
      const fits = off < wide && Math.hypot(dx, dz) < reach;
      const keen =
        ways.eager +
        careless +
        (lastLap ? 0.25 : 0) +
        (ways.leader && race.order[0] === r.i ? 0.5 : 0) +
        (ways.revenge && racer.from === r.i ? 0.6 : 0) +
        (arms.front.left > arms.front.of * (1 - racer.at.s / racer.road.length) ? 0.2 : 0);
      if (fits && roll() < keen * 0.35) out.front = true;
    }
  }
  if (ready('rear')) {
    const bend = !!at.piece.turn;
    const close = !!behind;
    if (
      ((close || (ways.corner > 0.5 && bend && place < 3)) && roll() < (ways.corner && !bend ? 0.05 : 0.22) * (0.4 + ways.eager)) ||
      (ways.miner && Math.abs(at.across - lineAt(racer.road, at.s).across) < 0.8 && roll() < 0.05)
    )
      out.rear = true;
  }
  if (ready('boost')) {
    const straight = Math.abs(lineAt(racer.road, at.s + 8).bend) < 0.012 && Math.abs(lineAt(racer.road, at.s + 24).bend) < 0.02;
    if (arms.boost.kind === 'hop') {
      if (
        race.traps.some(
          t =>
            t.kind !== 'hum' &&
            Math.hypot(t.x - van.x, t.z - van.z) < 7 &&
            Math.abs(turnTo(Math.atan2(t.z - van.z, t.x - van.x) - van.angle)) < 0.4,
        ) ||
        race.shots.some(
          s =>
            s.by !== racer.i &&
            Math.hypot(s.x - van.x, s.z - van.z) < 9 &&
            Math.abs(turnTo(Math.atan2(van.z - s.z, van.x - s.x) - s.angle)) < 0.3,
        )
      )
        out.boost = roll() < 0.5;
    } else if (straight && racer.boost <= 0 && !van.air && (ways.last < 0.5 || lastLap || arms.boost.left > 1) && roll() < 0.3)
      out.boost = true;
  }
  return out;
}

// Close racing: each rival likes to be so many metres ahead of the first player (likes; below 0: behind), slows down when it is
// further ahead than that and hurries when it is further behind. slow and quick: by how much at most; per: how much for a metre,
// from the twelfth on; last: on the last lap too. What its van can do and what it carries stay the same. turn: a number for the
// race. Each race takes as many of the distances as it has rivals, in a row, so some races are easier to win than others.
export function easeFor(race, racer, follow, turn) {
  const mine = race.racers.filter(r => r.human && r.done === null);
  if (!mine.length || (!follow.last && racer.lap >= race.laps - 1)) return 1;
  const { likes, slow, quick, per } = follow;
  const seat = race.racers.filter(r => !r.human).indexOf(racer) + turn;
  const by = racer.way - Math.max(...mine.map(r => r.way)) - likes[seat % likes.length];
  return 1 - Math.max(-quick, Math.min(slow, (Math.abs(by) < 12 ? 0 : by - Math.sign(by) * 12) * per));
}
