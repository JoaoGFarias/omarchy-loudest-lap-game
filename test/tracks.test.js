// Every track, driven whole by drivers of every sort. Slower than the other tests: some 40 races.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS, STOPS, stopOf } from '../src/tracks.js';
import { SONGS } from '../src/songs.js';
import { buildRoad, faults, spot, lineAt } from '../src/road.js';
import { newDriver, think } from '../src/rival.js';
import { planOf } from '../src/plan.js';
import { newRace } from '../src/race.js';
import { VANS } from '../src/motor.js';
import { measure, SORTS, drive } from '../testlib/drives.js';

test('tracks have their own names and songs that exist', () => {
  assert.equal(new Set(TRACKS.map(t => t.id)).size, TRACKS.length);
  for (const t of TRACKS) assert.ok(SONGS[t.song], t.id);
});

for (const t of TRACKS) {
  test(`${t.id} closes and holds together`, () => assert.deepEqual(faults(buildRoad(t)), []));
  for (const sort of ['good_keys', 'middling', 'clumsy', 'clumsy_point'])
    test(`${t.id}: ${sort} drivers all get round, and nobody is stuck`, () => {
      const m = measure(t, sort, sort.startsWith('good') ? 1 : 2, sort.startsWith('clumsy'));
      assert.equal(m.done, sort.startsWith('good') ? 1 : 2);
      assert.ok(m.stuck < 4, `stuck for ${m.stuck} s`);
      assert.ok(m.fell <= 4, `${m.fell}`);
      if (sort.startsWith('good')) assert.ok(m.low >= 14.5 && m.high <= 22, `laps of ${m.low} to ${m.high} s`);
      else assert.ok(m.high < 40, `${m.high}`);
    });
}

const road = buildRoad(TRACKS[0]);
test('the plan is slow in tight bends, brakes in time, and never asks for more than a van can do', () => {
  const plan = planOf(road, VANS.stopgap);
  const step = road.length / plan.length;
  assert.ok(Math.min(...plan) > 12 && Math.max(...plan) <= VANS.stopgap.top * 1.2);
  plan.forEach((v, i) => {
    const next = plan[(i + 1) % plan.length];
    assert.ok(v * v <= next * next + 30 * step + 1e-6);
  });
  const tight = Math.floor(road.pieces.find(p => p.kind === 'r').s / step) + 1;
  const straight = Math.floor(road.pieces[2].s / step);
  assert.ok(plan[tight] < plan[straight] - 5);
  assert.ok(Math.min(...planOf(road, VANS.stopgap, 0.8)) < Math.min(...plan));
});

test('a late driver does what it saw a moment ago', () => {
  const [race] = newRace(road).racers;
  const at = spot(road, 20, lineAt(road, 20).across);
  const late = newDriver(road, race.van, { late: 0.1 });
  assert.deepEqual(think(late, race, 0.05), { gas: 0, steer: 0 });
  Object.assign(race.van, { x: at.x, z: at.z });
  assert.equal(think(late, race, 0.05).gas, 0);
  assert.equal(think(late, race, 0.05).gas, 1);
});

test('on keys it steers fully or not at all; pointing, it uses the eight ways of the arrow keys', () => {
  const [race] = newRace(road).racers;
  const keys = newDriver(road, race.van, { keys: true });
  const point = newDriver(road, race.van, { point: true });
  race.van.angle = 1;
  assert.equal(think(keys, race, 0.01).steer, -1);
  race.van.angle = -1;
  assert.equal(think(keys, race, 0.01).steer, 1);
  const way = think(point, race, 0.01).point;
  assert.ok(Math.abs(way / (Math.PI / 4) - Math.round(way / (Math.PI / 4))) < 1e-9);
  race.van.vx = 60;
  assert.equal(think(point, race, 0.01).gas, -1);
});

for (const t of TRACKS.filter(t => ['plughole', 'low_water', 'blade'].includes(t.id))) {
  test(`${t.id}: clumsy drivers touch the rails less than 30 times in a race with help, and get round faster`, () => {
    const with_ = measure(t, 'clumsy', 4, true);
    const alone = measure(t, 'clumsy', 4);
    assert.ok(with_.knocks < 30, `${with_.knocks}`);
    assert.ok(with_.knocks < alone.knocks / 2);
    assert.ok(with_.mid < alone.mid);
  });
  test(`${t.id}: brave drivers are not slowed by the help`, () => {
    const one = help => drive(buildRoad(t), { nerve: 1.35, late: 0.05 }, { help }).me.times[2];
    assert.ok(one(true) < one(false) + 0.08, `${one(true)} ${one(false)}`);
  });
  test(`${t.id}: good drivers lose nothing to the help, and hardly touch the rails when pointing with arrow keys`, () => {
    for (const sort of ['good', 'good_keys', 'good_point']) {
      const with_ = measure(t, sort, 1, true);
      const alone = measure(t, sort, 1);
      assert.ok(with_.mid < alone.mid + 0.05, `${sort} ${with_.mid} ${alone.mid}`);
    }
    for (const helps of [false, true]) assert.ok(measure(t, 'good_point', 1, helps).knocks <= 8);
  });
}

test('five stops with four tracks each, and every track belongs to one', () => {
  assert.equal(STOPS.length, 5);
  assert.deepEqual(
    STOPS.flatMap(s => s.tracks),
    TRACKS.map(t => t.id),
  );
  assert.equal(stopOf('blade').id, 'ridge');
  for (const t of TRACKS)
    assert.ok(
      t.things.some(x => x.last),
      `${t.id} changes something on the last lap`,
    );
});

test('no van is more than 6% faster than another on any track, and four of the five are each the best on two or more', () => {
  const best = {};
  for (const t of TRACKS) {
    const road = buildRoad(t);
    const laps = Object.keys(VANS)
      .map(kind => [Math.min(...drive(road, { nerve: 1.05, rough: 0.15, seed: 2 }, { laps: 3, van: { kind } }).me.times.slice(1)), kind])
      .sort((a, b) => a[0] - b[0]);
    assert.ok(laps.at(-1)[0] / laps[0][0] < 1.06, `${t.id} ${laps}`);
    best[laps[0][1]] = (best[laps[0][1]] ?? 0) + 1;
  }
  for (const kind of ['nipper', 'longcase', 'stilt', 'anvil']) assert.ok(best[kind] >= 2, `${kind} ${best[kind]}`);
});
