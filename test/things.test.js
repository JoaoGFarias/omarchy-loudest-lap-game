import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../src/things.js';
import { newRace, tick, gateBefore } from '../src/race.js';
import { buildRoad, spot, onRoad, GROUND } from '../src/road.js';
import { speedOf } from '../src/motor.js';

const DT = 1 / 120;
const close = (a, b, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);
// A straight with one thing on tile 5, a van before it; pulse 1: two beats a second.
const at5 = (things, { across = 0, pace = 20, s = 55, n = 1, ...more } = {}) => {
  const road = buildRoad({ id: 'x', road: 's9 r s2 r s9 r s2 r', things: things.map(t => ({ at: 5, side: 1, ...t })) });
  const race = newRace(road, { pulse: 1, field: Array.from({ length: n }, (_, i) => ({ human: !i })), arms: true, ...more });
  race.count = 0;
  put(race, 0, s, across, pace);
  for (let i = 1; i < n; i++) put(race, i, 200 + i * 10, 0, 0);
  return race;
};

const put = (race, i, s, across, pace) => {
  const r = race.racers[i];
  const p = spot(race.road, s, across);
  Object.assign(r.van, {
    x: p.x,
    y: p.y,
    z: p.z,
    angle: p.angle,
    vx: Math.cos(p.angle) * pace,
    vz: Math.sin(p.angle) * pace,
    vy: 0,
    air: false,
    spin: 0,
  });
  Object.assign(r, { at: onRoad(race.road, p.x, p.z, p.piece.n), way: s, struck: 0, off: false, down: 0 });
  return r;
};

const run = (race, seconds, hands = {}) => {
  const seen = [];
  for (let t = 0; t < seconds - 1e-9; t += DT) {
    tick(race, [hands], DT);
    seen.push(...race.events.splice(0));
  }
  return seen;
};

const whats = seen => seen.map(e => e.what);

test('time turns with the beats of the song', () => {
  const race = { time: 1, pulse: 1 };
  close(T.phase(race, { beats: 8 }), 0.25);
  close(T.phase(race, { beats: 8, from: 0.9 }), 0.15);
  close(T.phase(race, { beats: 4 }, 3), 0.5);
  close(T.sweep(race, { beats: 8 }, 5, 0), 3.7);
  close(T.sweep(race, { beats: 8 }, 5, 2), -3.7);
  assert.equal(T.wetSide(race, { beats: 8, side: 1 }), 1);
  assert.equal(T.wetSide(race, { beats: 8, side: 1 }, 2), -1);
  assert.ok(T.barred(race, { what: 'blade', beats: 4 }, 0.5) && !T.barred(race, { what: 'blade', beats: 4 }, 1.5));
  assert.ok(T.barred(race, { what: 'pane' }) && !T.barred(race, { what: 'pane', open: true }) && !T.barred(race, { what: 'soft' }));
});

test('ground: soft and slick on their side, wet where the water falls just now', () => {
  const race = at5([{ what: 'soft' }]);
  const at = across => ({ ...spot(race.road, 66, across), across });
  assert.equal(T.groundOf(race, at(2)), GROUND.soft);
  assert.equal(T.groundOf(race, at(-2)), GROUND.road);
  const wet = at5([{ what: 'sprinkler', beats: 8 }]);
  assert.equal(T.groundOf(wet, at(2)), GROUND.wet);
  assert.equal(T.groundOf(wet, at(-2)), GROUND.road);
  wet.time = 2.5;
  assert.equal(T.groundOf(wet, at(-2)), GROUND.wet);
});

test("a hole on one side: who drives into it falls and comes back, who drives beside it doesn't notice", () => {
  const over = across => whats(run(at5([{ what: 'hole' }, { at: 6, what: 'hole' }], { across, pace: 14 }), 2));
  assert.deepEqual(over(2.5).slice(0, 2), ['fell', 'back']);
  assert.ok(!over(-2.5).includes('fell'));
  assert.ok(T.holeAt({}, { hole: true }));
});

test('a crust holds six times on each tile, then it is a hole', () => {
  const race = at5([{ what: 'crust' }], { across: 2.5 });
  for (let k = 0; k < 5; k++) {
    put(race, 0, 55, 2.5, 20);
    assert.ok(!whats(run(race, 1.4)).includes('broke'));
  }
  put(race, 0, 55, 2.5, 20);
  assert.ok(whats(run(race, 1.4)).includes('broke'));
  assert.ok(T.holeAt(race, { ...spot(race.road, 66, 2.5), across: 2.5 }));
  assert.ok(!T.holeAt(race, { ...spot(race.road, 66, -2.5), across: -2.5 }));
  const beside = at5([{ what: 'crust' }]);
  for (let k = 0; k < 7; k++) {
    put(beside, 0, 55, -2.5, 20);
    run(beside, 1.4);
  }
  assert.equal(beside.things[5][0].passes, 0);
  const over = at5([{ what: 'crust' }]);
  put(over, 0, 68, 2.5, 20);
  over.racers[0].van.air = true;
  over.racers[0].van.y = 2;
  over.racers[0].van.vy = 3;
  run(over, 0.4);
  assert.equal(over.things[5][0].passes, 0, 'nor does flying over it wear it');
});

test('a belt carries along or holds back, on its side', () => {
  const pace = (push, across) => {
    const race = at5([{ what: 'belt', push }], { across, s: 61, pace: 10 });
    run(race, 0.4);
    return speedOf(race.racers[0].van);
  };
  const none = pace(0, 2.5);
  assert.ok(pace(9, 2.5) > none + 3);
  assert.ok(pace(-9, 2.5) < none - 3);
  close(pace(9, -2.5), none, 1e-9);
});

test('a gust pushes for half its time, four times as much in the air', () => {
  const side = (time, air) => {
    const race = at5([{ what: 'gust', push: 8, beats: 8 }], { s: 61, pace: 15 });
    const [r] = race.racers;
    race.time = time;
    if (air) Object.assign(r.van, { air, y: 2, vy: 2 });
    run(race, 0.1);
    return r.van.vz;
  };
  assert.ok(side(0.5, true) > 0.7);
  assert.ok(side(0.5, false) > 0.02 && side(0.5, false) < 0.3);
  close(side(2.5, true), 0);
});

test('a woofer pushes away from its side, once a turn', () => {
  const race = at5([{ what: 'woofer', push: 5, beats: 4 }], { s: 61, pace: 4 });
  race.time = 0.98;
  run(race, 0.01);
  race.time = 1.99;
  const seen = run(race, 0.05);
  assert.deepEqual(whats(seen), ['boom']);
  assert.ok(race.racers[0].van.vz < -2);
});

test('money lies in the middle of its side, and lies there again after a while', () => {
  const race = at5([{ what: 'cash' }]);
  const pass = across => {
    put(race, 0, 60, across, 20);
    return whats(run(race, 0.6)).includes('cash');
  };
  assert.ok(!pass(-2.5));
  assert.ok(pass(2.5));
  assert.equal(race.racers[0].money, T.CASH);
  assert.ok(!pass(2.5));
  race.time += 20;
  assert.ok(pass(2.5));
});

test('an arm sweeps from side to side and strikes whoever is in its way', () => {
  const race = at5([{ what: 'rake', side: 0, beats: 8 }], { across: 3 });
  const seen = run(race, 0.7);
  assert.deepEqual(
    seen.filter(e => e.what === 'struck').map(e => e.with),
    ['rake'],
  );
  assert.ok(speedOf(race.racers[0].van) < 14);
  assert.equal(race.racers[0].health, 92);
  assert.ok(race.racers[0].van.vz < 0, 'the way it moves');
  const gone = at5([{ what: 'rake', side: 0, beats: 8 }], { across: -3 });
  assert.ok(!whats(run(gone, 0.7)).includes('struck'));
  const high = at5([{ what: 'rake', side: 0, beats: 8 }], { across: 3, s: 63 });
  Object.assign(high.racers[0].van, { y: 2.5, vy: 3, air: true });
  assert.ok(!whats(run(high, 0.4)).includes('struck'));
  const plain = at5([{ what: 'rake', side: 0, beats: 8 }], { across: 3, arms: false });
  run(plain, 0.7);
  assert.equal(plain.racers[0].health, 100);
});

test('a blade bars its side half of the time', () => {
  const at = time => {
    const race = at5([{ what: 'blade', beats: 4 }], { across: 2.5, s: 62 });
    race.time = time;
    return whats(run(race, 0.35)).includes('struck');
  };
  assert.ok(at(0.1));
  assert.ok(!at(1.1));
});

test('glass breaks under a van, which costs speed, or by a shot, which costs nothing', () => {
  const race = at5([{ what: 'pane' }], { across: 2.5 });
  assert.deepEqual(
    whats(run(race, 0.7)).filter(w => w !== 'hurt'),
    ['glass'],
  );
  assert.ok(speedOf(race.racers[0].van) < 14);
  assert.ok(race.things[5][0].open);
  put(race, 0, 55, 2.5, 20);
  assert.ok(!whats(run(race, 0.7)).includes('glass'));
  const shot = at5([{ what: 'pane' }], { across: 2.5, s: 40, pace: 0 });
  const seen = run(shot, 0.6, { front: true });
  assert.ok(whats(seen).includes('glass'));
  assert.ok(shot.things[5][0].open);
  const wide = at5([{ what: 'pane' }], { across: -3, s: 40, pace: 0 });
  run(wide, 0.6, { front: true });
  assert.ok(!wide.things[5][0].open);
});

test('drivers know beforehand where not to be', () => {
  const where = (thing, time = 0, set = {}) => {
    const race = at5([thing]);
    Object.assign(race.things[5][0], set);
    return T.avoid(race, race.road.pieces[5], time);
  };
  close(where({ what: 'rake', beats: 8 })[0].across, 3.7);
  assert.ok(where({ what: 'sprinkler', beats: 8 })[0].across > 0 && where({ what: 'sprinkler', beats: 8 }, 2.5)[0].across < 0);
  assert.equal(where({ what: 'blade', beats: 4 }).length, 1);
  assert.equal(where({ what: 'blade', beats: 4 }, 1.5).length, 0);
  assert.equal(where({ what: 'pane' }).length, 1);
  assert.equal(where({ what: 'crust' }).length, 0);
  assert.equal(where({ what: 'crust' }, 0, { open: true }).length, 1);
  assert.equal(where({ what: 'soft' }).length, 0, 'the line knows');
  assert.equal(where({ what: 'soft', last: true }).length, 0, 'not there yet');
  assert.equal(where({ what: 'soft', last: true }, 0, { hidden: false }).length, 1);
  assert.equal(where({ what: 'belt', push: -9, last: true }, 0, { hidden: false }).length, 1);
  assert.equal(where({ what: 'belt', push: 9, last: true }, 0, { hidden: false }).length, 0);
});

test('the last lap brings something and takes something, once, and not for a van alone', () => {
  const things = [
    { what: 'soft', last: true },
    { what: 'belt', push: 9, until: true },
    { what: 'pane', until: true, side: -1 },
  ];
  const race = at5(things, { n: 2 });
  assert.deepEqual(
    race.things[5].map(t => t.hidden),
    [true, false, false],
  );
  run(race, DT);
  assert.ok(!race.changed);
  race.racers[1].lap = 3;
  assert.deepEqual(
    whats(run(race, DT * 3)).filter(w => w === 'change'),
    ['change'],
  );
  assert.deepEqual(
    race.things[5].map(t => t.hidden),
    [false, true, true],
  );
  const alone = at5(things);
  alone.racers[0].lap = 3;
  run(alone, DT * 3);
  assert.ok(!alone.changed);
  const from = at5(things, { changed: true });
  assert.ok(from.changed && !from.things[5][0].hidden);
  assert.deepEqual(from.events, []);
  const none = at5([{ what: 'soft' }]);
  none.events = [];
  T.change(none);
  assert.deepEqual(none.events, []);
});

test('without rails one can fall off, and nobody comes back where something stands in the way', () => {
  const race = at5([{ what: 'open' }, { what: 'open', at: 6 }], { across: 4, s: 61 });
  race.racers[0].van.vz = 16;
  assert.ok(whats(run(race, 1.2)).includes('fell'));
  const { road } = at5([
    { what: 'rake', beats: 8 },
    { what: 'open', at: 4 },
    { what: 'hole', at: 7 },
  ]);
  assert.equal(gateBefore(road, 5).n, 3);
  assert.equal(gateBefore(road, 6).n, 3);
  assert.equal(gateBefore(road, 8).n, 8);
});

test('only a crust that broke is a hole: broken glass is not', () => {
  const race = at5([{ what: 'pane' }]);
  const at = { ...spot(race.road, 55, 2.5), across: 2.5, piece: race.road.pieces[5] };
  race.things[5][0].open = true;
  assert.ok(!T.holeAt(race, at));
  race.things[5][0].what = 'crust';
  assert.ok(T.holeAt(race, at));
});

test('an upper road is as good as a lower one', () => {
  const road = buildRoad({ id: 'x', road: 's3 u u s7 r s2 r s5 d d s5 r s2 r', things: [{ at: 7, side: 1, what: 'cash' }] });
  const race = newRace(road, { pulse: 1, arms: true });
  race.count = 0;
  const from = road.pieces[7].s;
  put(race, 0, from, 2.5, 20);
  assert.ok(race.racers[0].at.y > 1.5);
  assert.ok(whats(run(race, 0.6)).includes('cash'));
});

test('a blade pushes away from its side, an arm the way it sweeps', () => {
  const pushed = (thing, across, time) => {
    const race = at5([thing], { across, s: 65, pace: 4 });
    const [r] = race.racers;
    race.time = time;
    r.van.vx = 0;
    r.van.vz = 0;
    T.meetThings(race, r, r.at, DT, () => {});
    return Math.round(r.van.vz * Math.sign(spot(race.road, 65, 1).z - spot(race.road, 65, 0).z));
  };
  assert.equal(pushed({ what: 'blade', beats: 8, side: 1 }, 2.5, 0.4), -5);
  assert.equal(pushed({ what: 'blade', beats: 8, side: -1 }, -2.5, 0.4), 5);
  const race = at5([{ what: 'rake', side: 0, beats: 8 }]);
  const half = race.road.pieces[5].half;
  const arm = time => T.sweep(race, { beats: 8 }, half, time);
  assert.equal(pushed({ what: 'rake', side: 0, beats: 8 }, arm(1), 1), -5);
  assert.equal(pushed({ what: 'rake', side: 0, beats: 8 }, arm(3), 3), 5);
  assert.equal(pushed({ what: 'rake', side: 0, beats: 8 }, arm(2.4), 2.4), 5);
});

test('glass says where it broke; what stands beside the road does nothing to whoever is off it; and an arm harms nobody in a race without arms', () => {
  const race = at5([{ what: 'pane' }], { across: 2.5 });
  const broke = run(race, 0.7).find(e => e.what === 'glass');
  assert.deepEqual([broke.n, broke.side], [5, 1]);
  const gust = off => {
    const r = at5([{ what: 'gust', push: 40, beats: 8 }], { s: 63, pace: 10 });
    const [me] = r.racers;
    me.off = off;
    me.van.y = 0.5;
    run(r, 0.1);
    return Math.abs(me.at.across);
  };
  assert.ok(gust(false) > 0.01);
  assert.ok(gust(true) < 1e-6);
  const hit = arms => {
    const r = at5([{ what: 'rake', side: 0, beats: 8 }], { across: 3, arms });
    assert.ok(whats(run(r, 0.7)).includes('struck'));
    return r.racers[0].health < r.racers[0].full;
  };
  assert.ok(hit(true));
  assert.ok(!hit(false));
});
