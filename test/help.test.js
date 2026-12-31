import { test } from 'node:test';
import assert from 'node:assert/strict';
import { helped } from '../src/help.js';
import { planOf } from '../src/plan.js';
import { buildRoad, spot, onRoad, lineAt } from '../src/road.js';
import { newVan, VANS } from '../src/motor.js';
import { TRACKS } from '../src/tracks.js';
import { drive, measure } from '../testlib/drives.js';

const road = buildRoad(TRACKS[0]), plan = planOf(road, VANS.stopgap), open = plan.map(() => 99), close = (a, b, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);
// A van at s metres, so far across, turned `off` from the road's way, at a pace.
const put = (s, across, off, pace, on = road) => { const at = spot(on, s, across), van = newVan('stopgap', { ...at, angle: at.angle + off }); van.vx = Math.cos(van.angle) * pace; van.vz = Math.sin(van.angle) * pace; return [van, onRoad(on, at.x, at.z, at.piece.n), on]; };
const help = (where, wish, by = open) => helped(...where, { gas: 1, steer: 0, hand: false, ...wish }, by);
const line = lineAt(road, 24).across;

test('on the line and in time, the wish stays as it is', () => { for (const steer of [-0.3, 0, 0.3]) assert.deepEqual(help(put(18, line, 0, 15), { steer }), { gas: 1, steer, hand: false }); });
test('faster than the plan it lets go of the throttle, and much faster it brakes; it never speeds up', () => {
  const flat = v => plan.map(() => v); assert.equal(help(put(18, 0, 0, 13.4), {}, flat(10)).gas, 1); assert.equal(help(put(18, 0, 0, 13.6), {}, flat(10)).gas, 0); assert.equal(help(put(18, 0, 0, 17.4), {}, flat(10)).gas, 0); assert.equal(help(put(18, 0, 0, 17.6), {}, flat(10)).gas, -1);
  assert.equal(help(put(18, 0, 0, 20), { gas: 0 }, flat(10)).gas, 0); assert.equal(help(put(18, 0, 0, 20), { gas: -1 }, flat(10)).gas, -1); assert.equal(help(put(18, 0, 0, 5), { gas: 0 }, flat(10)).gas, 0);
});
test('it reads the plan where the van will be in a moment, also over the line', () => { const step = road.length / plan.length, slow = at => plan.map((_, i) => i === at ? 1 : 99); assert.equal(help(put(18, 0, 0, 20), {}, slow(Math.floor(19.2 / step))).gas, -1); assert.equal(help(put(road.length - 0.5, 0, 0, 20), {}, slow(0)).gas, -1); });
test('turned away from the road, steering back counts for more and steering further away for less', () => {
  const right = put(24, line, -0.45, 6), left = put(24, line, 0.45, 6); close(help(right, { steer: -1 }).steer, 0); assert.ok(help(right, { steer: 0.1 }).steer > 0.9); close(help(left, { steer: 1 }).steer, 0); assert.ok(help(left, { steer: -0.1 }).steer < -0.9);
  const some = help(put(24, line, -0.25, 6), { steer: -1 }).steer; assert.ok(some < -0.3 && some > -0.95, `${some}`); assert.equal(help(put(24, line, -0.45, 6), { steer: 1 }).steer, 1);
});
test('it never drives by itself: no steering stays no steering', () => { assert.equal(help(put(24, line, -0.45, 6), {}).steer, 0); assert.equal(help(put(24, 3.5, 0.3, 12), {}).steer, 0); });
test('about to touch a rail, it takes back what steers into it, and adds to what steers off', () => {
  const near = put(24, 3.4, 0.05, 15), other = put(24, -3.4, -0.05, 15); assert.ok(help(near, { steer: 0.5 }).steer < 0.4); assert.ok(help(near, { steer: -0.1 }).steer < -0.3); assert.ok(help(other, { steer: -0.5 }).steer > -0.4); assert.ok(help(other, { steer: 0.1 }).steer > 0.3);
});
test('left alone: in the air, over a gap, sliding by the handbrake, at a crawl, and turned round on purpose', () => {
  const wrong = { steer: -1, gas: 1 }, slow = plan.map(() => 1), same = (where, wish = wrong) => { const w = { gas: 1, steer: 0, hand: false, ...wish }; assert.equal(helped(...where, w, slow), w); };
  const air = put(24, line, -0.45, 12); air[0].air = true; same(air); const gap = put(24, line, -0.45, 12); gap[1] = { ...gap[1], hole: true }; same(gap); same(put(24, line, -0.45, 12), { ...wrong, hand: true }); same(put(24, line, -0.45, 3.9)); assert.notEqual(help(put(24, line, -0.45, 4.1), wrong).steer, -1);
  assert.equal(help(put(24, 0, -1.9, 5), wrong).steer, -1);
});
for (const t of TRACKS) {
  test(`${t.id}: clumsy drivers touch the rails less than 30 times in a race with help, and get round faster`, () => { const with_ = measure(t, 'clumsy', 4, true), alone = measure(t, 'clumsy', 4); assert.ok(with_.knocks < 30, `${with_.knocks}`); assert.ok(with_.knocks < alone.knocks / 2); assert.ok(with_.mid < alone.mid); });
  test(`${t.id}: brave drivers are not slowed by the help`, () => { const one = help => drive(buildRoad(t), { nerve: 1.35, late: 0.05 }, { help }).race.times[2]; assert.ok(one(true) < one(false) + 0.08, `${one(true)} ${one(false)}`); });
  test(`${t.id}: good drivers lose nothing to the help, and don't touch the rails when pointing with arrow keys`, () => { for (const sort of ['good', 'good_keys', 'good_point']) { const with_ = measure(t, sort, 1, true), alone = measure(t, sort, 1); assert.ok(with_.mid < alone.mid + 0.05, `${sort} ${with_.mid} ${alone.mid}`); } for (const helps of [false, true]) assert.equal(measure(t, 'good_point', 1, helps).knocks, 0); });
}
