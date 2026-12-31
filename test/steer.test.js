import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pointOf, along_, pointed, wheels } from '../src/steer.js';
import { newVan, drive } from '../src/motor.js';
import { figures } from '../testlib/figures.js';

const close = (a, b, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);
const E = Math.PI / 4;
const van = (pace = 0, angle = 0) => {
  const v = newVan('stopgap', { x: 0, z: 0, angle });
  v.vx = Math.cos(angle) * pace;
  v.vz = Math.sin(angle) * pace;
  return v;
};

test('the view is turned an eighth: down and right on the screen is east, down and left is south', () => {
  close(pointOf(1, 1), 0);
  close(pointOf(-1, 1), 2 * E);
  close(pointOf(1, 0), -E);
  close(pointOf(0, 1), E);
  close(pointOf(-1, -1), Math.PI - Math.PI * 2, 1e-9);
  assert.equal(pointOf(0, 0), null);
});

test("near the road's way the road wins half, far from it the hand wins, with no jump between", () => {
  close(along_(0.5), 0.225);
  close(along_(-0.5), -0.225);
  close(along_(2.5), 2.5);
  close(along_(-2.5), -2.5);
  for (let a = -3; a < 3; a += 0.01) {
    const step = along_(a + 0.01) - along_(a);
    assert.ok(step > 0 && step < 0.02, `${a}`);
  }
  close(along_(1.05), 0.4725);
  close(along_(2.1), 2.1);
});

test('hands off means rolling', () => assert.deepEqual(pointed(van(10), null, 0, { hand: true }), { gas: 0, steer: 0, hand: true }));
test('it turns the shorter way to where it is pointed, with the throttle open', () => {
  const right = pointed(van(8), 1.3, 0);
  const left = pointed(van(8), -1.3, 0);
  assert.equal(right.steer, 1);
  assert.equal(left.steer, -1);
  assert.equal(right.gas, 1);
  assert.equal(pointed(van(8, 3), -3, 3).steer > 0, true);
  assert.ok(Math.abs(pointed(van(8), 0.1, 0).steer) < 0.2);
});

test('too fast for the turn, it eases off; pulled back, it brakes, and turns round once slow', () => {
  assert.equal(pointed(van(22), 1.6, 0).gas, 0);
  assert.equal(pointed(van(22), 0.3, 0).gas, 1);
  assert.deepEqual(pointed(van(12), Math.PI, 0), { gas: -1, steer: 0, hand: false });
  assert.equal(pointed(van(5), Math.PI - 0.1, 0).gas, 1);
});

test('wherever it is pointed, it ends up going there', () => {
  for (let k = 0; k < 8; k++) {
    const v = van(12);
    const goal = k * E - Math.PI;
    for (let t = 0; t < 3; t += 1 / 120) drive(v, pointed(v, goal, goal), 1 / 120);
    const off = Math.atan2(Math.sin(v.angle - goal), Math.cos(v.angle - goal));
    assert.ok(Math.abs(off) < 0.05, `${goal} ${off}`);
  }
});

test('turning passes the hands on; the automatic throttle gives way only to the brake', () => {
  assert.deepEqual(wheels(van(), { steer: 1 }, 0), { gas: 0, steer: 1, hand: false });
  assert.deepEqual(wheels(van(), { gas: 0, steer: -1, hand: true }, 0, { auto: true }), { gas: 1, steer: -1, hand: true });
  assert.equal(wheels(van(), { gas: -1 }, 0, { auto: true }).gas, -1);
  assert.equal(wheels(van(8), { point: 1.3 }, 0).steer, 1);
  assert.equal(wheels(van(8), { point: null }, 0).gas, 0);
  assert.equal(wheels(van(8), { point: 0, hand: true }, 0).hand, true);
});

test('exact figures: pointing', () => {
  const out = [];
  for (const pace of [0, 0.9, 6, 7.5, 15.9, 16.3, 24])
    for (const angle of [0, 1, -2])
      for (const point of [null, 0, 0.4, -1.1, 1.9, 3])
        for (const gas of [0, 1, -1]) out.push(pointed({ ...van(pace, angle), spin: 0.6 }, point, 0.2, { gas, hand: gas === 1 }));
  figures('pointed', out);
  figures(
    'along',
    Array.from({ length: 64 }, (_, i) => along_(-3.15 + i / 10)),
  );
});

test('braking while pointing still turns; standing, it backs away straight', () => {
  const turning = pointed(van(10), 0.6, 0, { gas: -1 });
  assert.equal(turning.gas, -1);
  assert.ok(turning.steer > 0.5);
  assert.deepEqual(pointed(van(0.5), 0.6, 0, { gas: -1 }), { gas: -1, steer: 0, hand: false });
  assert.equal(pointed(van(10), null, 0, { gas: -1 }).gas, -1);
  assert.equal(wheels(van(10), { point: 0.6, gas: -1 }, 0).gas, -1);
  assert.equal(pointed(van(10), null, 0, { gas: 1 }).gas, 0);
});
