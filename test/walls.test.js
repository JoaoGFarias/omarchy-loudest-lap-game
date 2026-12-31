import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildRoad, spot, onRoad } from '../src/road.js';
import { newVan, circles, speedOf } from '../src/motor.js';
import { rails, RAIL } from '../src/walls.js';
import { figures } from '../testlib/figures.js';

const close = (a, b, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);
const road = buildRoad({ id: 'x', road: 's4 r s2 r s6 r s2 r s2' });
const at = (s, across, turn, pace, more) => {
  const p = spot(road, s, across);
  const v = newVan('stopgap', p);
  v.angle += turn;
  v.vx = Math.cos(v.angle) * pace;
  v.vz = Math.sin(v.angle) * pace;
  return Object.assign(v, more);
};

const inside = (v, n) =>
  circles(v).every(c => {
    const o = onRoad(road, c.x, c.z, n);
    return Math.abs(o.across) + c.r <= o.piece.half + 1e-6;
  });

test('in the middle of the road there is nothing to hit', () => {
  const v = at(20, 0, 0, 20);
  const was = { ...v };
  assert.equal(rails(road, v, 1), null);
  assert.deepEqual(v, was);
});

test('straight into a rail: it says how hard and where, springs back a little, and is back inside', () => {
  for (const side of [-1, 1]) {
    const v = at(20, side * 3, (side * Math.PI) / 2, 10);
    const hit = rails(road, v, 1);
    close(hit.hard, 10);
    assert.equal(hit.side, side);
    close(hit.z, side * 5);
    close(v.vz, -side * 2.5, 0.01);
    assert.ok(inside(v, 1));
    assert.equal(rails(road, v, 1), null);
  }
});

test('a glancing blow costs little speed and turns it along the rail', () => {
  const v = at(20, 3.9, 0.3, 20);
  const hit = rails(road, v, 1);
  assert.ok(hit.hard > 5 && hit.hard < 7);
  assert.ok(speedOf(v) > 16, `${speedOf(v)}`);
  assert.ok(v.spin < 0);
});

test('a scrape rubs, but never pushes back', () => {
  const v = at(20, 4.05, 0.02, 20);
  rails(road, v, 1);
  assert.ok(v.vx < 20 && v.vx > 19);
  const slow = at(20, 4.05, Math.PI / 2, 5, { vx: 0.1 });
  rails(road, slow, 1);
  assert.ok(slow.vx >= 0);
});

test("nobody stays pinned: held against the rail, the nose comes round to the road's way", () => {
  const v = at(20, 3.2, 1.4, 12);
  rails(road, v, 1);
  assert.ok(v.spin < -1, `${v.spin}`);
  const other = at(20, -3.2, -1.4, 12);
  rails(road, other, 1);
  assert.ok(other.spin > 1);
  const back = at(20, 3.2, 1.4, 12);
  const slow = at(20, 3.2, 1.4, 2);
  rails(road, back, 1);
  rails(road, slow, 1);
  assert.ok(Math.abs(slow.spin) < Math.abs(back.spin) / 2);
});

test('rails follow the bends, outside and inside', () => {
  const bend = road.pieces[4];
  for (const side of [-1, 1]) {
    const v = at(bend.s + 4, side < 0 ? -3.8 : 3.6, side * 0.8, 12);
    assert.ok(rails(road, v, 4).hard > 3);
    assert.ok(inside(v, 4));
  }
});

test('a van that flies higher than the rail goes over it', () => {
  assert.equal(rails(road, at(20, 6, 1, 12, { y: RAIL + 0.01 }), 1), null);
  assert.ok(rails(road, at(20, 5, 1, 12, { y: RAIL }), 1));
});

test('a gap has no rails', () => {
  const r = buildRoad({ id: 'x', road: 's j s' });
  const v = newVan('stopgap', { x: 18, z: 5, angle: 1 });
  v.vz = 9;
  assert.equal(rails(r, v, 1), null);
});

test('of several blows it tells the hardest', () => {
  const v = at(20, 4.6, 0, 0, { vz: 6, spin: 1 });
  const hit = rails(road, v, 1);
  close(hit.hard, 6 + 1.2, 0.01);
  assert.ok(hit.x > v.x);
});

test('exact figures: blows on the rails', () => {
  const out = [];
  const corner = road.pieces[4];
  for (const [s, n] of [
    [20, 1],
    [corner.s + 4, 4],
  ])
    for (const across of [-4.6, -3.6, 3.2, 3.9, 4.6])
      for (const turn of [-1.4, -0.4, 0.05, 0.5, 1.5])
        for (const pace of [3, 16]) {
          const v = at(s, across, turn, pace, { spin: 0.4 });
          const hit = rails(road, v, n);
          out.push([hit, v.x, v.z, v.vx, v.vz, v.spin]);
        }
  figures('rails', out);
});

test('of several blows it tells the hardest, also when that is the last', () => {
  const v = at(20, 4.3, -0.05, 0, { vz: 6, spin: -3 });
  const hit = rails(road, v, 1);
  close(hit.hard, 4.27, 0.01);
  assert.ok(hit.x < 20.5, `${hit.x}`);
});

test('on a bridge the rails are as high as the road', () => {
  const r = buildRoad({ id: 'x', road: 's u2 s' });
  const high = y => {
    const v = newVan('stopgap', { x: 42, y, z: 4.6, angle: 0.5 });
    v.vz = 8;
    return rails(r, v, 3);
  };
  assert.ok(high(6));
  assert.ok(high(6 + RAIL));
  assert.equal(high(6 + RAIL + 0.01), null);
});
