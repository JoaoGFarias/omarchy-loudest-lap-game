import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as M_ from '../src/motor.js';
import { buildRoad, spot, onRoad } from '../src/road.js';
import { newRace, tick, gap, running, rescue, gateBefore, roadAhead, placeOf, COUNT, GRID } from '../src/race.js';
import { speedOf } from '../src/motor.js';
import { sound_ } from '../src/ghost.js';
import { drive } from '../testlib/drives.js';
import { figures } from '../testlib/figures.js';

const DT = 1 / 120;
const close = (a, b, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);
const road = buildRoad({ id: 'x', road: 's4 r s2 r s6 r s2 r s2' });
const one = race => Object.assign(race.racers[0], { race });
const started = (r = road, how = {}) => {
  const race = newRace(r, how);
  race.count = 0;
  return one(race);
};

// `race` in here is one van, with the race it is in as race.race. What happened comes without the van's number.
const go = (me, hands, seconds) => {
  const seen = [];
  const { race } = me;
  for (let t = 0; t < seconds - 1e-9; t += DT) {
    tick(race, [typeof hands === 'function' ? hands(me) : hands], DT);
    seen.push(
      ...race.events
        .splice(0)
        .map(({ who, ...e }) => e)
        .filter(e => e.what !== 'done'),
    );
  }
  return seen;
};

const what = list => list.map(e => e.what);
// Puts the van somewhere on the road, going along it.
const put = (race, s, pace, across = 0, turn = 0) => {
  const p = spot(race.road, s, across);
  Object.assign(race.van, {
    x: p.x,
    y: p.y,
    z: p.z,
    angle: p.angle + turn,
    vx: Math.cos(p.angle + turn) * pace,
    vz: Math.sin(p.angle + turn) * pace,
  });
  race.at = onRoad(race.road, p.x, p.z, p.piece.n);
  race.way = s;
  return race;
};

test('four clicks, then it runs; nobody moves before', () => {
  const race = one(newRace(road, { pulse: 0.5 }));
  const seen = go(race, { gas: 1 }, 1.99);
  assert.deepEqual(
    seen,
    [4, 3, 2, 1].map(n => ({ what: 'count', n })),
  );
  assert.equal(speedOf(race.van), 0);
  assert.equal(race.race.time, 0);
  assert.ok(!running(race.race));
  assert.deepEqual(go(race, { gas: 1 }, 0.02), [{ what: 'count', n: 0 }]);
  assert.ok(running(race.race));
  go(race, { gas: 1 }, 0.5);
  assert.ok(speedOf(race.van) > 5);
  assert.equal(COUNT, 4);
});

test("it starts behind the line, and the lap's clock starts on it", () => {
  const race = started();
  close(race.van.x, -GRID + 0, 1e-6 + 30);
  assert.equal(race.way, -GRID);
  go(race, { gas: 1 }, 0.5);
  assert.equal(race.lapTime, 0);
  assert.ok(race.race.time > 0.4);
  go(race, { gas: 1 }, 1);
  assert.ok(race.way > 0 && race.lapTime > 0.2 && race.lapTime < race.race.time - 0.5);
});

test('it knows how far it has come, also over the line, forwards and backwards', () => {
  const race = put(started(), road.length - 1, 12);
  go(race, {}, 0.3);
  assert.ok(race.way > road.length);
  const back = put(started(), 0.5, 6, 0, Math.PI);
  go(back, {}, 0.3);
  assert.ok(back.way < 0 && back.way > -3);
});

test('a lap counts once, and the first is always the best so far', () => {
  const race = put(started(), road.length - 2, 20);
  race.lapTime = 15.2;
  race.tape.next = 99;
  const seen = go(race, {}, 0.3).filter(e => e.what === 'lap');
  assert.equal(seen.length, 1);
  assert.deepEqual([seen[0].n, seen[0].best, seen[0].last], [1, true, false]);
  close(seen[0].time, 15.3, 0.05);
  assert.equal(race.best, seen[0].time);
  assert.equal(race.lap, 1);
  assert.ok(race.lapTime < 0.3);
  assert.equal(race.record.time, Math.round(seen[0].time * 1000) / 1000);
  assert.equal(race.ghost, race.record);
});

test('only a quicker lap replaces the best, and with it the ghost', () => {
  const ghost = { time: 14, list: Array(5 * 200).fill(0) };
  const slow = put(started(road, { ghost }), road.length - 2, 20);
  assert.equal(slow.best, 14);
  slow.lapTime = 15;
  assert.equal(go(slow, {}, 0.3).find(e => e.what === 'lap').best, false);
  assert.equal(slow.ghost, ghost);
  assert.equal(slow.record, ghost);
  const quick = put(started(road, { ghost }), road.length - 2, 20);
  quick.lapTime = 13;
  assert.ok(go(quick, {}, 0.3).find(e => e.what === 'lap').best);
  assert.notEqual(quick.ghost, ghost);
  assert.ok(quick.best < 13.5);
});

test('the lap before the last is announced, and the last ends the race', () => {
  const race = put(started(road, { laps: 2 }), road.length - 2, 20);
  assert.ok(go(race, {}, 0.3).find(e => e.what === 'lap').last);
  put(race, road.length - 2, 20);
  race.way = road.length * 2 - 2;
  const seen = go(race, {}, 0.5);
  assert.deepEqual(what(seen), ['lap', 'over']);
  assert.equal(race.race.over.times.length, 2);
  assert.equal(race.race.over.fastest, Math.min(...race.race.over.times));
  const { time } = race.race.over;
  go(race, { gas: 1 }, 1);
  assert.equal(race.race.over.time, time);
  assert.equal(race.lap, 2);
  assert.equal(race.times.length, 2);
});

test('behind the ghost is more, ahead of it less, and without one there is nothing to say', () => {
  const list = Array.from({ length: 200 }, (_, i) => [0, 0, 0, 0, Math.round((i / 15) * 1000)]).flat();
  const race = started(road, { ghost: { time: 14, list } });
  assert.equal(gap(race), null);
  race.way = 50;
  race.lapTime = 6;
  close(gap(race), 1, 0.01);
  race.lapTime = 4;
  close(gap(race), -1, 0.01);
  race.way += road.length;
  race.lap = 1;
  close(gap(race), -1, 0.01);
  assert.equal(gap(started()), null);
});

test('hard into a rail is a knock, along it a scrape', () => {
  const knocked = go(put(started(), 20, 15, 3, 1), {}, 0.1);
  assert.ok(knocked.some(e => e.what === 'knock' && e.hard > 8 && e.side === 1));
  const scraped = go(put(started(), 14, 15, 4, 0.05), {}, 0.1);
  assert.ok(scraped.length && scraped.every(e => e.what === 'scrape'));
});

const hills = buildRoad({ id: 'x', road: 's4 r s2 r s u s d s2 r s2 r s2' });
test('over a crest it flies, and says how it landed', () => {
  const s = hills.pieces[10].s;
  const race = put(started(hills), s - 14, 22);
  const seen = go(race, { gas: 1 }, 2).filter(e => e.what === 'land');
  assert.ok(seen.length && seen[0].flew > 0.4 && seen[0].hard > 3);
});

test('up is slower than down', () => {
  const pace = n => {
    const race = put(started(hills), hills.pieces[n].s + 2, 12);
    go(race, {}, 0.4);
    return speedOf(race.van);
  };
  assert.ok(pace(9) < 11 && pace(11) > 11.7, `${pace(9)} ${pace(11)}`);
});

const gapped = buildRoad({ id: 'x', road: 's4 u j d r s2 r s7 r s2 r' });
test('too slow over a gap: it falls, and is put back where there is room to try again', () => {
  const race = put(started(gapped), gapped.pieces[5].s - 2, 9);
  const seen = go(race, { gas: 0 }, 4);
  assert.deepEqual(
    what(seen).filter(w => w !== 'knock' && w !== 'land'),
    ['fell', 'back'],
  );
  assert.ok(race.at.piece.n <= 2);
  assert.ok(race.way > 0 && race.way < gapped.pieces[5].s);
  assert.ok(!race.van.air);
  assert.equal(race.off, false);
  const fast = put(started(gapped), gapped.pieces[5].s - 2, 25);
  assert.ok(!what(go(fast, { gas: 1 }, 1.4)).includes('fell'));
});

test('over the rail and outside nothing carries it, and time runs on while it falls', () => {
  const race = put(started(), 20, 0, 4.6, Math.PI / 2);
  race.van.y = 3;
  race.van.vz = 12;
  race.lapTime = 1;
  const seen = go(race, {}, 1.4);
  assert.deepEqual(what(seen), ['fell']);
  assert.ok(race.off);
  close(race.lapTime, 2.4, 0.02);
  go(race, {}, 1);
  assert.ok(!race.off && race.down === 0);
  assert.equal(race.van.y, 0);
});

test('it never comes back on a slope, nor just before a gap', () => {
  assert.equal(gateBefore(gapped, 5).n, 1);
  assert.equal(gateBefore(gapped, 4).n, 1);
  assert.equal(gateBefore(gapped, 3).n, 1);
  assert.equal(gateBefore(gapped, 7).n, 7);
  assert.equal(gateBefore(gapped, 6).kind, 's');
  assert.equal(gateBefore(hills, 9).n, 8);
  assert.equal(gateBefore(hills, 11).n, 10);
});

test("put back over the line, it hasn't won or lost a lap", () => {
  const race = put(started(), road.length + 2, 5);
  race.lap = 1;
  race.at = onRoad(road, spot(road, 2).x, spot(road, 2).z, 0);
  rescue(race.race, race);
  assert.ok(Math.abs(race.way - road.length) < 2);
  close(speedOf(race.van), 9);
});

test('stuck with a foot down, it is put back; standing still on purpose, it is left alone', () => {
  const held = started();
  held.van.tune = { long: 4.4, wide: 2, push: 0, top: 26, grip: 6, turn: 3, heavy: 1 };
  assert.ok(!what(go(held, { gas: 1 }, 2.4)).includes('back'));
  assert.deepEqual(what(go(held, { gas: 1 }, 0.2)), ['back']);
  const calm = started();
  assert.deepEqual(go(calm, {}, 5), []);
});

test('going the wrong way is said once, until it goes right again', () => {
  const race = put(started(), 40, 8, 0, Math.PI);
  const seen = go(race, { gas: 1 }, 2.6);
  assert.equal(what(seen).filter(w => w === 'wrong').length, 1);
  put(race, 40, 8);
  go(race, { gas: 1 }, 0.2);
  assert.equal(race.warned, false);
});

test('soft ground slows, and pointing works as well as turning', () => {
  const soft = buildRoad({ id: 'x', road: 's4 r s2 r s6 r s2 r s2', things: [0, 1, 2].map(at => ({ at, side: 0, what: 'soft' })) });
  const pace = r => {
    const race = put(started(r), 2, 22);
    go(race, { gas: 1 }, 1.2);
    return speedOf(race.van);
  };
  assert.ok(pace(soft) < pace(road) - 3);
  const race = put(started(), 20, 14);
  const to = roadAhead(race);
  go(race, { point: to + 0.4 }, 0.5);
  const left = put(started(), 20, 14);
  go(left, { point: to - 0.4 }, 0.5);
  assert.ok(race.at.across > left.at.across + 0.5);
  assert.ok(speedOf(race.van) > 14);
  go(race, { steer: 0 }, 0.01);
  const auto = started();
  for (let k = 0; k < 60; k++) tick(auto.race, [{}], DT, [{ auto: true }]);
  assert.ok(speedOf(auto.van) > 4);
});

test('the same hands give the same race, and its best lap can be saved', () => {
  const how = { keys: true, late: 0.15, rough: 0.5, seed: 4 };
  const [a, b] = [drive(road, how), drive(road, how)];
  assert.ok(a.race.over);
  assert.deepEqual(a.race.over, b.race.over);
  assert.deepEqual(a.me.record, b.me.record);
  assert.ok(sound_(JSON.parse(JSON.stringify(a.me.record))));
  assert.equal(a.me.record.time, Math.round(a.race.over.fastest * 1000) / 1000);
});

test("exact figures: a race on hills, with a gap, soft ground and a driver who isn't perfect", () => {
  const r = buildRoad({ id: 'x', road: 's4 r s2 r s u s d s2 r s2 r s2', things: [{ at: 1, side: 1, what: 'soft' }] });
  for (const [name, how, more] of [
    ['race by turning', { keys: true, late: 0.2, rough: 1, seed: 2 }, {}],
    ['race with help', { keys: true, late: 0.2, rough: 1, seed: 2 }, { help: true }],
    ['race by pointing', { point: true, late: 0.1, seed: 5 }, {}],
  ]) {
    const seen = [];
    let next = 0;
    const out = drive(r, how, {
      laps: 2,
      ...more,
      watch: (race, me) => {
        if (race.time >= next) {
          next += 0.5;
          const { x, y, z, angle, vx, vz } = me.van;
          seen.push([me.way, me.lapTime, x, y, z, angle, vx, vz]);
        }
      },
    });
    figures(name, { seen, over: [out.race.over.time, ...out.race.over.times], knocks: out.knocks });
  }
});

test('on the line itself there is no gap yet, and the clicks begin with the first', () => {
  const list = [0, 0, 0, 0, 0, 0, 0, 0, 0, 100];
  const race = started(road, { ghost: { time: 14, list } });
  race.way = 0;
  assert.equal(gap(race), null);
  race.way = 0.01;
  assert.notEqual(gap(race), null);
  assert.deepEqual(go(one(newRace(road)), {}, DT), [{ what: 'count', n: 4 }]);
});

test('what falls, falls: on along its way, faster and faster', () => {
  const race = put(started(), 20, 0);
  race.down = 0.1;
  Object.assign(race.van, { vx: 3, vz: 2, y: 5 });
  const { x, z } = race.van;
  go(race, {}, 0.5);
  close(race.van.x, x + 1.5);
  close(race.van.z, z + 1);
  close(race.van.vy, -6.5);
  close(race.van.y, 5 - 13 * 0.125, 0.03);
});

test('a wheel over the rail is still on the road, half a metre more is not; nor is a van below a lip', () => {
  const at_ = (across, y) => {
    const race = put(started(), 20, 0, across);
    race.van.y = y;
    race.van.air = true;
    tick(race.race, [{}], DT);
    return race.off;
  };
  assert.equal(at_(5.4, 3), false);
  assert.equal(at_(5.6, 3), true);
  assert.equal(at_(4, 3), false);
  assert.equal(at_(3, -0.9), false);
  assert.equal(at_(3, -1.1), true);
});

test('it climbs the same whichever way the road looks', () => {
  const pace = text => {
    const r = buildRoad({ id: 'x', road: text });
    const n = r.pieces.findIndex(p => p.kind === 'u');
    const race = put(started(r), r.pieces[n].s + 3, 15);
    go(race, { gas: 1 }, 0.3);
    return [speedOf(race.van), race.van.y - r.pieces[n].level * 3, race.van.air];
  };
  const east = pace('s2 u s4');
  for (const text of ['s2 r u s4', 's2 r2 u s4', 's2 l u s4']) {
    const other = pace(text);
    close(other[0], east[0], 1e-6);
    close(other[1], east[1], 1e-6);
    assert.equal(other[2], east[2]);
  }
});

test("each lap's tape begins at nothing", () => {
  const race = put(started(), road.length - 1, 20);
  go(race, {}, 0.5);
  assert.equal(race.lap, 1);
  assert.ok(race.tape.list[4] >= 0 && race.tape.list[4] < 60, `${race.tape.list[4]}`);
});

test('put back, it goes along its road, a metre into the tile, with nothing left over', () => {
  const n = road.pieces.findIndex(p => p.n > 4 && p.kind === 's');
  const race = put(started(), road.pieces[n].s + 7, 5, 1);
  Object.assign(race.van, { air: true, vy: 3, spin: 1, loose: 1, high: 1 });
  const { way } = race;
  rescue(race.race, race);
  const { x, z, angle, vx, vz, vy, spin, air, high, loose } = race.van;
  const to = spot(road, road.pieces[n].s + 1);
  close(x, to.x);
  close(z, to.z);
  close(vx, Math.cos(to.angle) * 9);
  close(vz, Math.sin(to.angle) * 9);
  assert.deepEqual({ vy, spin, air, high, loose }, { vy: 0, spin: 0, air: false, high: 0, loose: 0 });
  close(angle, to.angle);
  close(race.way, way - 6);
});

test('over a crest it flies as far whichever way the road looks', () => {
  const fly = text => {
    const r = buildRoad({ id: 'x', road: text });
    const n = r.pieces.findIndex(p => p.kind === 'u');
    const race = put(started(r), r.pieces[n].s + 6, 20);
    return go(race, { gas: 1 }, 1.5).find(e => e.what === 'land');
  };
  const east = fly('s3 u s6');
  assert.ok(east.flew > 0.5);
  for (const text of ['s2 r u s6', 's2 r2 u s6', 's2 l u s6']) {
    const other = fly(text);
    close(other.flew, east.flew, 0.01);
    close(other.hard, east.hard, 0.05);
  }
});

test('a lap as quick as the best is not a new best', () => {
  const race = put(started(), road.length - 0.01, 20);
  race.lapTime = 14;
  race.best = 14;
  const lap = go(race, {}, DT).find(e => e.what === 'lap');
  assert.equal(lap.time, 14);
  assert.equal(lap.best, false);
});

// ---- Several vans
const many = (n, more = {}) => {
  const race = newRace(road, { field: Array.from({ length: n }, (_, i) => ({ human: !i })), ...more });
  race.count = 0;
  return race;
};

test('two by two on the grid, and nobody touches', () => {
  const race = many(4);
  assert.deepEqual(
    race.racers.map(r => Math.round(r.way * 10) / 10),
    [-7, -7, -13.5, -13.5],
  );
  assert.ok(race.racers[0].at.across < 0 && race.racers[1].at.across > 0);
  tick(race, [], DT);
  assert.deepEqual(race.events, []);
  assert.ok(race.arms);
  assert.ok(!many(1).arms);
});

test('the order is by the way driven, and by the time for whoever is through', () => {
  const race = many(3);
  race.racers[1].way = 60;
  race.racers[2].way = 90;
  tick(race, [], DT);
  assert.deepEqual(race.order, [2, 1, 0]);
  assert.equal(placeOf(race, race.racers[0]), 2);
  race.racers[0].done = 5;
  race.racers[1].done = 4;
  tick(race, [], DT);
  assert.deepEqual(race.order, [1, 0, 2]);
});

test('it is over when every player is through, or everybody where nobody plays', () => {
  const race = many(3);
  race.racers[0].done = 5;
  race.racers[0].times = [5];
  tick(race, [], DT);
  assert.deepEqual(race.over, { time: 5, order: [0, 1, 2], times: [5], fastest: 5 });
  const bots = newRace(road, { field: [{}, {}] });
  bots.count = 0;
  bots.racers[0].done = 5;
  tick(bots, [], DT);
  assert.equal(bots.over, null);
  bots.racers[1].done = 6;
  bots.racers[0].times = [5];
  tick(bots, [], DT);
  assert.ok(bots.over);
});

test('vans that meet hard harm each other, the lighter one more; a soft touch does nothing', () => {
  const meet = (pace, more = {}) => {
    const race = many(2, more);
    const [a, b] = race.racers;
    Object.assign(a.van, {
      x: b.van.x - 4.2 * Math.cos(b.van.angle),
      z: b.van.z - 4.2 * Math.sin(b.van.angle),
      vx: Math.cos(b.van.angle) * pace,
      vz: Math.sin(b.van.angle) * pace,
    });
    tick(race, [], DT);
    return race;
  };
  const hard = meet(20);
  assert.ok(hard.racers[0].health < 95);
  assert.equal(hard.racers[0].health, hard.racers[1].health);
  assert.equal(hard.events.find(e => e.what === 'bump').with, 1);
  const soft = meet(4);
  assert.equal(soft.racers[0].health, 100);
  assert.ok(soft.events.some(e => e.what === 'bump'));
  assert.equal(meet(20, { arms: false }).racers[0].health, 100);
  const heavy = meet(20, { field: [{ kind: 'stopgap' }, { kind: 'anvil' }] });
  assert.ok(100 - heavy.racers[0].health > 160 - heavy.racers[1].health);
});

test('a hard rail costs health, where there are weapons', () => {
  const hit = arms => {
    const race = many(2, { arms });
    const [a] = race.racers;
    a.van.angle += Math.PI / 2;
    a.van.vx = Math.cos(a.van.angle) * 20;
    a.van.vz = Math.sin(a.van.angle) * 20;
    for (let k = 0; k < 60; k++) tick(race, [], DT);
    return a.health;
  };
  assert.ok(hit(true) < 95);
  assert.equal(hit(false), 100);
});

test('charges are full again at the line', () => {
  const race = many(2);
  const [a] = race.racers;
  a.arms.front.left = 0;
  a.way = road.length - 0.01;
  a.at = onRoad(road, a.van.x, a.van.z, a.at.piece.n);
  a.van.vx = 20 * Math.cos(a.van.angle);
  a.van.vz = 20 * Math.sin(a.van.angle);
  for (let k = 0; k < 5; k++) tick(race, [], DT);
  assert.equal(a.lap, 1);
  assert.equal(a.arms.front.left, 3);
});

test("changed parts stand in for the van's kind", () => {
  const tune = { ...M_.VANS.stopgap, health: 140, sure: true };
  const race = many(1, { field: [{ tune }] });
  assert.equal(race.racers[0].health, 140);
  assert.ok(race.racers[0].van.sure);
});

test('a field as it stands before the start', () => {
  const race = newRace(road, { field: [{}, { human: true, part: 'bass', name: 'dov' }, {}] });
  assert.equal(race.changed, false);
  assert.deepEqual(race.order, [0, 1, 2]);
  assert.deepEqual(
    race.racers.map(r => [r.part, r.name, r.human]),
    [
      ['guitar', '', false],
      ['bass', 'dov', true],
      ['guitar', '', false],
    ],
  );
  assert.equal(newRace(road).racers[0].human, true);
});

test('a click comes exactly on the beat', () => {
  const race = newRace(road, { pulse: 0.5 });
  const seen = [];
  for (let k = 0; k < 4 * COUNT + 1; k++) {
    tick(race, [], 0.125);
    seen.push(...race.events.splice(0).map(e => [k, e.n]));
  }
  assert.deepEqual(
    seen.slice(1),
    Array.from({ length: COUNT }, (_, i) => [4 * i + 3, COUNT - 1 - i]),
  );
});

test('only a race of several laps and several vans changes on its last lap', () => {
  const after = (laps, n, lap) => {
    const race = newRace(road, { laps, field: Array.from({ length: n }, () => ({ human: true })) });
    race.count = 0;
    race.racers[0].lap = lap;
    tick(race, [], DT);
    return race.changed;
  };
  assert.equal(after(1, 2, 0), false);
  assert.equal(after(4, 1, 3), false);
  assert.equal(after(4, 2, 3), true);
  assert.equal(after(4, 2, 2), false);
});

test('without arms nothing is fired and nothing hurts', () => {
  const at = arms => {
    const race = newRace(road, { field: [{ human: true }, { human: true }], arms });
    race.count = 0;
    const [r] = race.racers;
    const p = spot(road, 14, 2.5);
    Object.assign(r.van, { x: p.x, y: p.y, z: p.z, angle: p.angle + Math.PI / 2, vx: -Math.sin(p.angle) * 24, vz: Math.cos(p.angle) * 24 });
    r.at = onRoad(road, p.x, p.z, p.piece.n);
    r.way = 14;
    const seen = [];
    for (let k = 0; k < 40; k++) {
      tick(race, [{ front: true }], DT);
      seen.push(...race.events.splice(0).map(e => e.what));
    }
    return [seen.includes('fire'), seen.includes('knock'), r.health < r.full];
  };
  assert.deepEqual(at(true), [true, true, true]);
  assert.deepEqual(at(false), [false, true, false]);
});

test('whoever has finished drives on, and no more laps are counted', () => {
  const me = started(road, { laps: 1 });
  put(me, road.length - 0.1, 20);
  me.way = road.length - 0.1;
  me.lapTime = 9;
  go(me, { gas: 1 }, 0.1);
  assert.equal(me.times.length, 1);
  const { done } = me;
  assert.ok(done !== null);
  me.way = road.length * 2 + 1;
  go(me, { gas: 1 }, 0.1);
  assert.equal(me.times.length, 1);
  assert.equal(me.done, done);
});

test('a ghost is for one van alone, and only people are recorded', () => {
  const lap = n => {
    const race = newRace(road, { field: Array.from({ length: n }, (_, i) => ({ human: !i })) });
    race.count = 0;
    for (const r of race.racers) {
      r.way = road.length - 0.01;
      r.at = onRoad(road, ...(({ x, z, piece }) => [x, z, piece.n])(spot(road, 3 + r.i * 8)));
      const p = spot(road, 3 + r.i * 8);
      Object.assign(r.van, { x: p.x, y: p.y, z: p.z, angle: p.angle, vx: Math.cos(p.angle) * 10, vz: Math.sin(p.angle) * 10 });
    }
    for (let k = 0; k < 30; k++) tick(race, [], DT);
    return race.racers;
  };
  const [alone] = lap(1);
  const [first, second] = lap(2);
  assert.equal(alone.times.length, 1);
  assert.ok(alone.ghost);
  assert.equal(first.times.length, 1);
  assert.equal(first.ghost, null);
  assert.ok(first.tape.list.length > 0);
  assert.equal(second.tape.list.length, 0);
});

test('nobody comes back on a tile where something stands or gapes', () => {
  for (const what of ['hole', 'crust', 'rake', 'blade', 'pane'])
    assert.equal(
      gateBefore(buildRoad({ id: 'x', road: 's9 r s2 r s9 r s2 r', things: [{ at: 5, side: 1, what, beats: 8 }] }), 5).n < 5,
      true,
      what,
    );
});

test('who is off the road picks nothing up, and without weapons nothing hurts', () => {
  const run = (thing, off, arms) => {
    const r = buildRoad({ id: 'x', road: 's9 r s2 r s9 r s2 r', things: [{ at: 5, ...thing }] });
    const race = newRace(r, { arms });
    const [me] = race.racers;
    const p = spot(r, r.pieces[5].s + 5.5, 0);
    race.count = 0;
    Object.assign(me.van, { x: p.x, y: p.y, z: p.z, angle: p.angle, vx: Math.cos(p.angle) * 10, vz: Math.sin(p.angle) * 10 });
    me.at = onRoad(r, p.x, p.z, p.piece.n);
    me.off = off;
    me.safe = 0;
    const had = { money: me.money, health: me.health };
    for (let i = 0; i < 20; i++) tick(race, [{}], DT);
    return { money: me.money - had.money, harm: had.health - me.health, struck: race.events.some(e => e.what === 'glass') };
  };
  assert.ok(run({ what: 'cash', side: 0 }, false, true).money > 0);
  assert.equal(run({ what: 'cash', side: 0 }, true, true).money, 0);
  const pane = arms => run({ what: 'pane', side: 0 }, false, arms);
  assert.ok(pane(true).harm > 0);
  assert.deepEqual([pane(false).struck, pane(false).harm], [true, 0]);
});
