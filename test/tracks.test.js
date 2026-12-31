// Every track, driven whole by drivers of every sort. Slower than the other tests: some 40 races.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS } from '../src/tracks.js';
import { SONGS } from '../src/songs.js';
import { buildRoad, faults, spot, lineAt } from '../src/road.js';
import { newDriver, think } from '../src/rival.js';
import { planOf } from '../src/plan.js';
import { newRace } from '../src/race.js';
import { VANS } from '../src/motor.js';
import { measure, SORTS } from '../testlib/drives.js';

test('tracks have their own names and songs that exist', () => { assert.equal(new Set(TRACKS.map(t => t.id)).size, TRACKS.length); for (const t of TRACKS) assert.ok(SONGS[t.song], t.id); });
for (const t of TRACKS) {
  test(`${t.id} closes and holds together`, () => assert.deepEqual(faults(buildRoad(t)), []));
  for (const sort of Object.keys(SORTS)) test(`${t.id}: ${sort} drivers all get round, and nobody is stuck`, () => {
    const m = measure(t, sort, sort.startsWith('good') ? 1 : 5); assert.equal(m.done, sort.startsWith('good') ? 1 : 5); assert.ok(m.stuck < 4, `stuck for ${m.stuck} s`); assert.ok(m.fell <= 1);
    if (sort.startsWith('good')) assert.ok(m.low >= 15 && m.high <= 22, `laps of ${m.low} to ${m.high} s`); else assert.ok(m.high < 32, `${m.high}`);
  });
}
const road = buildRoad(TRACKS[0]);
test('the plan is slow in tight bends, brakes in time, and never asks for more than a van can do', () => {
  const plan = planOf(road, VANS.stopgap), step = road.length / plan.length; assert.ok(Math.min(...plan) > 12 && Math.max(...plan) <= VANS.stopgap.top * 1.2); plan.forEach((v, i) => { const next = plan[(i + 1) % plan.length]; assert.ok(v * v <= next * next + 30 * step + 1e-6); });
  const tight = Math.floor(road.pieces.find(p => p.kind === 'r').s / step) + 1, straight = Math.floor(road.pieces[2].s / step); assert.ok(plan[tight] < plan[straight] - 5); assert.ok(Math.min(...planOf(road, VANS.stopgap, 0.8)) < Math.min(...plan));
});
test('a late driver does what it saw a moment ago', () => { const race = newRace(road), at = spot(road, 20, lineAt(road, 20).across); race.count = 0; const late = newDriver(road, race.van, { late: 0.1 }); assert.deepEqual(think(late, race, 0.05), { gas: 0, steer: 0 }); Object.assign(race.van, { x: at.x, z: at.z }); assert.equal(think(late, race, 0.05).gas, 0); assert.equal(think(late, race, 0.05).gas, 1); });
test('on keys it steers fully or not at all; pointing, it uses the eight ways of the arrow keys', () => {
  const race = newRace(road), keys = newDriver(road, race.van, { keys: true }), point = newDriver(road, race.van, { point: true }); race.van.angle = 1; assert.equal(think(keys, race, 0.01).steer, -1); race.van.angle = -1; assert.equal(think(keys, race, 0.01).steer, 1); const way = think(point, race, 0.01).point; assert.ok(Math.abs(way / (Math.PI / 4) - Math.round(way / (Math.PI / 4))) < 1e-9); race.van.vx = 60; assert.equal(think(point, race, 0.01).point, null);
});
