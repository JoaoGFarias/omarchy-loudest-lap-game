import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planOf } from '../src/plan.js';
import { buildRoad } from '../src/road.js';
import { VANS } from '../src/motor.js';
import { TRACKS } from '../src/tracks.js';
import { newDriver, think } from '../src/rival.js';
import { newRace, tick } from '../src/race.js';
import { figures } from '../testlib/figures.js';

test('exact figures: how fast each track can be driven', () => {
  for (const t of TRACKS)
    for (const nerve of [0.8, 1.2]) {
      const plan = planOf(buildRoad(t), VANS.stopgap, nerve);
      assert.ok(plan.every(v => v > 5 && v <= VANS.stopgap.top * 1.2));
      figures(`plan of ${t.id} at ${nerve}`, plan);
    }
});

test('exact figures: a van with less grip', () => {
  const loose = { ...VANS.stopgap, grip: 4 };
  figures('plan of a loose van', planOf(buildRoad(TRACKS[0]), loose));
});

test('without a nerve it is 1', () => {
  const road = buildRoad(TRACKS[0]);
  assert.deepEqual(planOf(road, VANS.stopgap), planOf(road, VANS.stopgap, 1));
});

test('exact figures: what drivers of every sort do in half a lap', () => {
  const road = buildRoad(TRACKS.find(t => t.id === 'low_water'));
  for (const [name, how] of [
    ['plain', undefined],
    ['late and rough', { late: 0.1, rough: 1, seed: 3 }],
    ['on keys', { keys: true, rough: 0.5 }],
    ['pointing', { point: true, nerve: 1.2 }],
  ]) {
    const race = newRace(road);
    const [me] = race.racers;
    const driver = newDriver(road, me.van, how);
    const seen = [];
    race.count = 0;
    for (let k = 0; k < 1200; k++) {
      const hands = think(driver, me, 1 / 120);
      tick(race, [hands], 1 / 120);
      if (k % 20 === 0) seen.push([hands.gas, hands.steer ?? null, hands.point ?? null, driver.miss, driver.judge]);
    }
    figures(`driver ${name}`, seen);
  }
});
