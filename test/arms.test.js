import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ARMS, SLOTS, KINDS, LOAD, CHARGES, loaded, reload, hurt, fire, under } from '../src/arms.js';
import { newRace, tick, rescue } from '../src/race.js';
import { buildRoad, spot, onRoad } from '../src/road.js';
import { speedOf } from '../src/motor.js';

const DT = 1 / 120;
const road = buildRoad({ id: 'x', road: 's9 r s2 r s9 r s2 r' });
const close = (a, b, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);
// Two vans or more, standing at these places along the road: [s, across].
const field = (places, load = [{}]) => {
  const race = newRace(road, { field: places.map((_, i) => ({ human: !i, load: { ...LOAD, ...load[i] } })) });
  race.count = 0;
  race.racers.forEach((r, i) => put(r, ...places[i]));
  return race;
};

const put = (r, s, across = 0, pace = 0) => {
  const p = spot(road, s, across);
  Object.assign(r.van, { x: p.x, y: p.y, z: p.z, angle: p.angle, vx: Math.cos(p.angle) * pace, vz: Math.sin(p.angle) * pace });
  r.at = onRoad(road, p.x, p.z, p.piece.n);
  r.way = s;
};

const run = (race, seconds, hands = []) => {
  const seen = [];
  for (let t = 0; t < seconds - 1e-9; t += DT) {
    tick(race, hands, DT);
    seen.push(...race.events.splice(0));
  }
  return seen;
};

const whats = seen => seen.map(e => e.what);

test('three slots, each with things of its own, three charges at first', () => {
  assert.deepEqual(KINDS, { front: ['shout', 'howl', 'blare'], rear: ['spill', 'stomp', 'hum'], boost: ['overdrive', 'hop'] });
  const a = loaded();
  assert.deepEqual(
    SLOTS.map(s => [a[s].kind, a[s].left, a[s].of, a[s].wait]),
    [
      ['shout', 3, 3, 0],
      ['spill', 3, 3, 0],
      ['overdrive', 3, 3, 0],
    ],
  );
  assert.equal(CHARGES, 3);
  const b = loaded({ front: 'howl' }, { front: 5 });
  assert.deepEqual([b.front.kind, b.front.left, b.rear.kind, b.rear.left], ['howl', 5, 'spill', 3]);
  const r = { arms: b };
  b.front.left = 0;
  b.boost.left = 1;
  reload(r);
  assert.deepEqual([b.front.left, b.boost.left], [5, 3]);
});

test('a shout flies straight, harms whom it hits, once, and pushes', () => {
  const race = field([[10], [40]]);
  const seen = run(race, 0.7, [{ front: true }]);
  assert.deepEqual(whats(seen), ['fire', 'hit', 'hurt']);
  const b = race.racers[1];
  assert.equal(b.health, 78);
  assert.ok(b.van.vx > 0.3);
  assert.equal(race.racers[0].hits, 1);
  assert.equal(b.from, 0);
  assert.equal(race.shots.length, 0);
  assert.equal(race.racers[0].arms.front.left, 2);
});

test('held down it fires once; pressed again it fires after a pause; empty it does nothing', () => {
  const race = field([[10], [90]]);
  run(race, 1, [{ front: true }]);
  assert.equal(race.racers[0].arms.front.left, 2);
  run(race, 0.05);
  run(race, 0.05, [{ front: true }]);
  assert.equal(race.racers[0].arms.front.left, 1);
  run(race, 0.05);
  assert.equal(fire(race, race.racers[0], 'front'), false, 'too soon');
  run(race, 0.6);
  assert.ok(fire(race, race.racers[0], 'front'));
  run(race, 0.6);
  assert.equal(fire(race, race.racers[0], 'front'), false, 'empty');
});

test('a shot ends at the rail or after a while', () => {
  const race = field([[10], [30]]);
  race.racers[0].van.angle += 1;
  assert.deepEqual(whats(run(race, 1, [{ front: true }])), ['fire', 'miss']);
  const far = field([[10], [30, 4]]);
  far.shots.push({
    kind: 'shout',
    by: 0,
    x: far.racers[0].van.x,
    y: 0,
    z: far.racers[0].van.z,
    angle: far.racers[0].van.angle,
    n: 0,
    age: 1.39,
  });
  run(far, 0.05);
  assert.equal(far.shots.length, 0);
});

test('a howl turns after the nearest van and follows the road to it', () => {
  const race = field([[10], [60, 3.4]], [{ front: 'howl' }]);
  assert.ok(whats(run(race, 2, [{ front: true }])).includes('hit'));
  assert.equal(race.racers[1].health, 70);
  assert.ok(Math.abs(race.racers[1].van.spin) > 0 || race.racers[1].van.angle !== spot(road, 60).angle);
  const round = field([[90], [spotAfterBend()]], [{ front: 'howl' }]);
  assert.ok(whats(run(round, 3.1, [{ front: true }])).includes('hit'), 'round a bend');
  const none = field([[10], [5]], [{ front: 'howl' }]);
  assert.ok(!whats(run(none, 3.3, [{ front: true }])).includes('hit'), 'it never turns back');
  assert.equal(none.shots.length, 0);
});

const spotAfterBend = () => road.pieces[9].s + road.pieces[9].long + 12;
test('a blare hits everyone close in front at once, and pushes them', () => {
  const race = field([[20], [28, 1], [29, -2], [14], [60]], [{ front: 'blare' }]);
  race.racers[3].van.angle = race.racers[0].van.angle;
  const seen = run(race, DT, [{ front: true }]);
  assert.deepEqual(whats(seen), ['fire', 'hurt', 'hurt']);
  assert.deepEqual(
    race.racers.map(r => r.health),
    [100, 86, 86, 100, 100],
  );
  assert.ok(speedOf(race.racers[1].van) > 7);
  const high = field([[20], [28]], [{ front: 'blare' }]);
  high.racers[1].van.y = 3;
  high.racers[1].van.air = true;
  assert.deepEqual(whats(run(high, DT, [{ front: true }])), ['fire']);
  const down = field([[20], [28]], [{ front: 'blare' }]);
  down.racers[1].down = 0.1;
  assert.ok(!whats(run(down, DT, [{ front: true }])).includes('hurt'));
});

test('a spill takes the grip for a second, but not from a heavy van, nor from one in the air', () => {
  const race = field([[20], [6]]);
  run(race, DT, [{ rear: true }]);
  assert.equal(race.traps.length, 1);
  put(race.racers[1], 14, 0, 12);
  put(race.racers[0], 60);
  const seen = run(race, 0.3);
  assert.deepEqual(
    whats(seen).filter(w => w === 'slip'),
    ['slip'],
  );
  assert.ok(race.racers[1].slip > 0.6);
  assert.equal(under(race, race.racers[1], { grip: 1, drag: 0 }).grip, 0.2);
  assert.equal(race.racers[1].from, 0);
  assert.equal(race.traps.length, 1, 'it stays');
  run(race, 1.6);
  assert.equal(race.racers[1].slip, 0);
  put(race.racers[1], 14, 0, 12);
  race.racers[1].van.sure = true;
  assert.ok(!whats(run(race, 0.3)).includes('slip'));
  put(race.racers[0], 14, 0, 12);
  run(race, 21);
  assert.equal(race.traps.length, 0, 'it dries');
});

test('a stomp throws up whoever drives over it, not at once whoever laid it, and is gone', () => {
  const race = field([[20], [70]], [{ rear: 'stomp' }]);
  run(race, DT, [{ rear: true }]);
  put(race.racers[0], 17);
  run(race, 0.5);
  assert.equal(race.traps.length, 1);
  put(race.racers[0], 60);
  put(race.racers[1], 13, 0, 14);
  const seen = run(race, 0.4);
  assert.ok(whats(seen).includes('hit'));
  assert.ok(race.racers[1].van.air);
  assert.equal(race.racers[1].health, 70);
  assert.equal(race.traps.length, 0);
  const late = field([[20], [70]], [{ rear: 'stomp' }]);
  run(late, 1.6, [{ rear: true }]);
  put(late.racers[0], 17);
  assert.ok(whats(run(late, 0.1)).includes('hit'), 'later, its own as well');
  const safe = field([[17], [70]]);
  safe.racers[0].safe = 1;
  safe.traps.push({ kind: 'stomp', by: 1, x: safe.racers[0].van.x, y: 0, z: safe.racers[0].van.z, n: 1, age: 0 });
  run(safe, DT);
  assert.ok(!safe.racers[0].van.air);
  assert.equal(safe.traps.length, 0);
});

test('a hum slows everyone on two tiles for five seconds', () => {
  const race = field([[30], [80]], [{ rear: 'hum' }]);
  const top = r => under(race, r, { grip: 1, drag: 0 }).top;
  run(race, DT, [{ rear: true }]);
  assert.equal(top(race.racers[0]), 1, 'not whoever just laid it');
  const n = race.traps[0].n;
  put(race.racers[1], n * 12 + 5);
  assert.equal(top(race.racers[1]), 0.75);
  put(race.racers[1], n * 12 - 5);
  assert.equal(top(race.racers[1]), 0.75);
  put(race.racers[1], n * 12 + 15);
  assert.equal(top(race.racers[1]), 1);
  run(race, 1.1);
  put(race.racers[0], n * 12 + 5);
  assert.equal(top(race.racers[0]), 0.75);
  run(race, 4);
  assert.equal(top(race.racers[0]), 1);
  assert.equal(race.traps.length, 0);
});

test('overdrive pushes past the top speed for a moment; a hop is a jump, from the ground only', () => {
  const fast = boost => {
    const race = field([[4], [80, 4]]);
    put(race.racers[0], 4, 0, 25);
    run(race, 1, [{ gas: 1, boost }]);
    return speedOf(race.racers[0].van);
  };
  assert.ok(fast(true) > fast(false) + 4);
  assert.ok(fast(true) > 27);
  const race = field([[10], [80]], [{ boost: 'hop' }]);
  const [r] = race.racers;
  run(race, 0.1, [{ boost: true }]);
  assert.ok(r.van.air && r.van.y > 0.3);
  r.arms.boost.wait = 0;
  assert.equal(fire(race, r, 'boost'), false);
  let t = 0.1;
  while (r.van.air) {
    run(race, DT);
    t += DT;
  }
  close(t, 0.8, 0.05);
  assert.equal(r.arms.boost.left, 2);
});

test('what harms counts for whoever did it; without health the van stops, and comes back whole', () => {
  const race = field([[10], [40]]);
  const [a, b] = race.racers;
  assert.equal(hurt(race, b, 0), false);
  assert.ok(hurt(race, b, 40, 0));
  assert.ok(hurt(race, b, 70, 0));
  assert.equal(b.health, 0);
  assert.deepEqual([b.wrecks, a.kills, a.hits], [1, 1, 2]);
  assert.deepEqual(
    race.events.map(e => e.what),
    ['hurt', 'hurt', 'wreck'],
  );
  run(race, 0.1);
  assert.ok(b.wrecked && b.down);
  assert.equal(hurt(race, b, 10, 0), false, 'no harm to a wreck');
  assert.equal(fire(race, b, 'front'), false);
  const x = b.van.x;
  run(race, 2);
  assert.equal(b.van.x, x);
  const seen = run(race, 0.6);
  assert.ok(whats(seen).includes('back'));
  assert.equal(b.health, 100);
  assert.ok(!b.wrecked);
  assert.equal(hurt(race, b, 10, 0), false, 'spared for a moment');
  run(race, 1.7);
  assert.ok(hurt(race, b, 10));
  hurt(race, a, 200, a.i);
  assert.deepEqual([a.kills, a.hits, a.wrecks], [1, 2, 1], 'nobody scores against themselves');
  hurt(race, b, 200);
  assert.equal(a.kills, 1);
  b.done = 1;
  b.safe = 0;
  b.down = 0;
  assert.equal(hurt(race, b, 5), false, 'nor after the finish');
  rescue(race, a);
});

test('what is far above or below is not hit, on an upper road as on a lower one', () => {
  const hits = (load, up, low = 0) => {
    const race = field([[20], [28]], [load]);
    const [me, other] = race.racers;
    me.van.y += low;
    other.van.y += low + up;
    for (const r of race.racers) r.at = { ...r.at, y: r.van.y };
    me.held = {};
    fire(race, me, 'front');
    return race.events.some(e => e.what === 'hurt');
  };
  assert.ok(hits({ front: 'blare' }, 0));
  assert.ok(!hits({ front: 'blare' }, 3));
  assert.ok(!hits({ front: 'blare' }, -3));
  assert.ok(hits({ front: 'blare' }, 0, 6));
  const shot = up => {
    const race = field([[20], [40]]);
    race.shots.push({
      kind: 'shout',
      by: 0,
      age: 0,
      angle: spot(road, 30).angle,
      x: spot(road, 34).x,
      y: 0,
      z: spot(road, 34).z,
      n: spot(road, 34).piece.n,
    });
    Object.assign(race.racers[1].van, { y: up, vy: 0, air: up > 0 });
    return whats(run(race, 0.1)).includes('hit');
  };
  assert.ok(shot(0));
  assert.ok(!shot(4));
});

test('a howl goes for others only, and for nobody on another road above', () => {
  const turned = (i, up) => {
    const race = field([[80], [90]]);
    const p = spot(road, 20);
    const q = spot(road, 32, 4);
    race.shots.push({ kind: 'howl', by: 0, age: 0, angle: p.angle, x: p.x, y: 0, z: p.z, n: p.piece.n });
    const r = race.racers[i];
    Object.assign(r.van, { x: q.x, z: q.z, y: up, air: up > 0 });
    r.at = onRoad(road, q.x, q.z, q.piece.n);
    tick(race, [], DT);
    return Math.abs(race.shots[0].angle - p.angle) > 0.01;
  };
  assert.ok(turned(1, 0));
  assert.ok(!turned(0, 0));
  assert.ok(!turned(1, 6));
});

test('nobody is hit by a shot of their own, and a shot breaks glass on its way', () => {
  const race = field([[20], [90]]);
  const p = spot(road, 20);
  race.shots.push({ kind: 'shout', by: 0, age: 0, angle: p.angle, x: p.x, y: 0, z: p.z, n: p.piece.n });
  assert.ok(!whats(run(race, 0.05)).includes('hit'));
  const glass = buildRoad({ id: 'x', road: 's9 r s2 r s9 r s2 r', things: [{ at: 5, side: 1, what: 'pane' }] });
  const other = newRace(glass, { field: [{ human: true }, {}] });
  other.count = 0;
  const q = spot(glass, 52, 2.5);
  other.shots.push({ kind: 'shout', by: 0, age: 0, angle: q.angle, x: q.x, y: 0, z: q.z, n: q.piece.n });
  run(other, 0.2);
  assert.ok(other.things[5][0].open);
});
