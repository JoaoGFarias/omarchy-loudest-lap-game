import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/road.js';
import { TRACKS } from '../src/tracks.js';
import { figures } from '../testlib/figures.js';

const close = (a, b, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);
const road = (text, things) => R.buildRoad({ id: 'x', road: text, things });
const RING = 's4 r s2 r s6 r s2 r s2';

test('letters repeat, and anything else is refused with its word', () => {
  assert.deepEqual(R.letters(' s2 r  L u10 '), ['s', 's', 'r', 'L', ...'uuuuuuuuuu']);
  assert.throws(() => R.letters('s2 q'), /"q"/);
  assert.throws(() => R.letters('s2r'), /"s2r"/);
});

test('tiles follow each other: a tight bend takes one tile, a wide one two by two', () => {
  const { pieces, end, length } = road('s r l R L u d');
  assert.deepEqual(
    pieces.map(p => [p.kind, p.x, p.z, (p.angle * 2) / Math.PI, p.level]),
    [
      ['s', 0, 0, 0, 0],
      ['r', 12, 0, 0, 0],
      ['l', 18, 6, 1, 0],
      ['R', 24, 12, 0, 0],
      ['L', 42, 30, 1, 0],
      ['u', 60, 48, 0, 0],
      ['d', 72, 48, 0, 1],
    ],
  );
  assert.deepEqual(end, { x: 84, z: 48, dir: 0, level: 0 });
  close(length, 36 + Math.PI * (6 + 18));
  close(pieces[3].s, 12 + Math.PI * 6);
});

test('narrow and wide tiles say how much room there is', () =>
  assert.deepEqual(
    road('s n w').pieces.map(p => p.half),
    [5, 3.4, 5.8],
  ));
test('things need a tile and a known ground', () => {
  assert.throws(() => road('s2', [{ at: 2, what: 'soft', side: 0 }]), /x: nothing can lie at 2/);
  assert.throws(() => road('s2', [{ at: 0, what: 'glue', side: 0 }]), /no such thing: glue/);
});

test('angles come back between half a turn left and half a turn right', () => {
  close(R.turnTo(7), 7 - Math.PI * 2);
  close(R.turnTo(-4), Math.PI * 2 - 4);
  close(R.turnTo(1), 1);
});

test("a spot on the road and the place on it are each other's way back, on every tile and level", () => {
  for (const t of TRACKS) {
    const r = R.buildRoad(t);
    for (let s = 0.5; s < r.length; s += 1.73)
      for (const across of [-3, 0, 3]) {
        const p = R.spot(r, s, across);
        const back = R.onRoad(r, p.x, p.z, p.piece.n);
        close(back.s, s, 1e-6);
        close(back.across, across, 1e-6);
        assert.equal(back.piece, p.piece);
        close(R.turnTo(back.angle - p.angle), 0);
        close(back.y, p.y);
        close(back.slope, p.slope);
      }
  }
});

test('distances go round: past the end is the start again', () => {
  const r = road(RING);
  const a = R.spot(r, -7);
  const b = R.spot(r, r.length - 7);
  close(a.x, b.x);
  close(a.z, b.z);
  assert.equal(R.nextTo(r, -1), r.pieces.at(-1));
  assert.equal(R.nextTo(r, r.pieces.length), r.pieces[0]);
});

test('right is the positive side, on straights and in both bends', () => {
  const r = road('s r s l s');
  close(R.spot(r, 6, 2).z, 2);
  const inRight = R.spot(r, 12 + (3 * Math.PI) / 2, 2);
  close(Math.hypot(inRight.x - 12, inRight.z - 6), 4);
  const inLeft = R.spot(r, 24 + 3 * Math.PI + (3 * Math.PI) / 2, 2);
  close(Math.hypot(inLeft.x - 24, inLeft.z - 18), 8);
});

test('only the tiles around count, so nobody falls from a bridge onto the road below', () => {
  const r = R.buildRoad(TRACKS.find(t => t.id === 'low_water'));
  const top = r.pieces[13];
  const low = r.pieces.find(p => p.level === 0 && R.cellsOf(p)[0] === R.cellsOf(top)[0]);
  const at = R.spot(r, top.s + 6);
  assert.ok(low);
  assert.equal(R.onRoad(r, at.x, at.z, 13).piece, top);
  assert.equal(R.onRoad(r, at.x, at.z, 12).y, 6);
  assert.equal(R.onRoad(r, at.x, at.z, low.n).piece, low);
  assert.equal(R.onRoad(r, at.x, at.z, low.n + 1).y, 0);
});

test('beside the road it is still known how far off one is', () => {
  const r = road(RING);
  const at = R.onRoad(r, 20, -9, 1);
  close(at.across, -9);
  assert.equal(at.piece.n, 1);
  const before = R.onRoad(road('s4'), -3, 0, 1);
  assert.equal(before.s, 0);
});

test('slopes climb three metres a tile and are rounded where they meet', () => {
  const r = road('s u2 d2 s');
  const y = s => R.spot(r, s).y;
  close(y(6), 0);
  close(y(18), 1.5);
  close(y(24), 3);
  close(y(36), 6 - 0.25, 1e-3);
  assert.ok(y(12) > 0.1 && y(12) < 0.2);
  for (let s = 0.5; s < r.length - 1; s += 0.13) {
    const a = R.spot(r, s);
    const b = R.spot(r, s + 1e-4);
    close((b.y - a.y) / 1e-4, a.slope, 2e-3);
    assert.ok(Math.abs(b.y - a.y) < 1e-3);
  }
});

test('a bump rises and falls within its tile', () => {
  const r = road('s b s');
  const y = s => R.spot(r, s);
  close(y(18).y, 0.8);
  close(y(12.001).y, 0, 1e-4);
  close(y(18).slope, 0);
  assert.ok(y(15).slope > 0.2 && y(21).slope < -0.2);
});

test('the lips of a gap stay sharp, and there is nothing between them', () => {
  const r = road('s u j d s');
  close(R.spot(r, 23.99).slope, 0.25);
  close(R.spot(r, 36.01).slope, -0.25);
  assert.equal(R.spot(r, 30).slope, 0);
  assert.ok(R.onRoad(r, 30, 0, 2).hole);
  assert.ok(!R.onRoad(r, 20, 0, 1).hole);
});

test('a thing covers its own side of its own tile', () => {
  const r = road('s3 w', [
    { at: [1, 2], side: 1, what: 'soft' },
    { at: 2, side: 0, what: 'open' },
  ]);
  assert.deepEqual(
    r.pieces.map(p => p.things.length),
    [0, 1, 2, 0],
  );
  assert.equal(r.pieces[2].things[0].at, 2);
  assert.ok(r.pieces[2].open && !r.pieces[1].open);
  const [p] = r.pieces;
  assert.ok(
    R.covers(p, 1, 2.75) &&
      R.covers(p, 1, 0.6) &&
      !R.covers(p, 1, 0.4) &&
      !R.covers(p, 1, -2.75) &&
      R.covers(p, -1, -2) &&
      R.covers(p, 0, 2.2) &&
      !R.covers(p, 0, 2.4),
  );
  assert.ok(R.covers(p, 1, 0.4, 0.5));
  assert.ok(R.covers(r.pieces[3], 1, 5.7));
});

test('the racing line stays inside, and bends less than the middle of the road', () => {
  const r = road(RING);
  assert.equal(r.line.length, Math.round(r.length / 4));
  assert.ok(r.line.every(p => Math.abs(p.across) <= 5 - 1.9 + 1e-9));
  const sharpest = Math.max(...r.line.map(p => Math.abs(p.bend)));
  assert.ok(sharpest < 1 / 16, `${sharpest}`);
  assert.ok(r.line.every(p => p.bend > -0.02));
  const turn = r.line.reduce((sum, p) => sum + p.bend * 4, 0);
  assert.ok(turn > 5 && turn < 7.6, `${turn}`);
  // Wide going in, tight inside, wide going out.
  const corner = r.pieces[7];
  assert.ok(
    R.lineAt(r, corner.s - 9).across < -1.5 &&
      R.lineAt(r, corner.s + corner.long / 2).across > 2.5 &&
      R.lineAt(r, corner.s + corner.long + 14).across < -1.5,
  );
});

test('between two points of the line it goes straight from one to the other', () => {
  const r = road(RING);
  const [a, b] = r.line;
  const last = r.line.at(-1);
  close(R.lineAt(r, b.s / 4).across, a.across * 0.75 + b.across * 0.25);
  close(R.lineAt(r, b.s / 4).bend, a.bend * 0.75 + b.bend * 0.25);
  close(R.lineAt(r, -b.s / 2).across, (last.across + a.across) / 2);
});

test('every track holds together', () => {
  for (const t of TRACKS) assert.deepEqual(R.faults(R.buildRoad(t)), [], t.id);
});

test("a road that doesn't hold together says why", () => {
  const says = text => R.faults(road(text)).join('; ');
  assert.equal(says(RING), '');
  assert.match(says('s4 r s2 r s5 r s2 r s2'), /^ends 1 east and 0 south of the start; tiles/);
  assert.match(says('s8 r s8'), /ends looking another way/);
  assert.match(says('s4 r u s r s6 r s2 r s2'), /^ends 1 levels up$/);
  assert.match(says('s4 r d u r s6 r s2 r s2'), /^goes below the ground$/);
  assert.match(says('s r s2 r s2 r s2 r s'), /^12 tiles, not 16 to 60$/);
  assert.match(says('s26 r s2 r s50 r s2 r s24'), /not 16 to 60/);
  assert.match(says('r s2 r s6 r s2 r s6'), /^the start line needs a straight on both sides$/);
  assert.match(says('s6 r s2 r s6 r s2 r'), /^the start line needs a straight on both sides$/);
  assert.match(says('s2 j3 r s2 r s7 r s2 r s2'), /^the gap at 2 is too long$/);
  assert.equal(says('s j2 s r s2 r s6 r s2 r s2'), '');
  assert.match(says('s4 r s2 r s2 r s5 l s3 l s2 l s2'), /^tiles 1 and 13 run into each other/);
  assert.match(says('s4 r s2 r s2 r s u s d s l s3 l s2 l s2'), /run into each other/);
});

test('a wide bend stands on four squares', () => {
  const r = road('s R');
  assert.deepEqual(R.cellsOf(r.pieces[0]), ['0,0']);
  assert.deepEqual(R.cellsOf(r.pieces[1]).sort(), ['1,0', '1,1', '2,0', '2,1']);
  assert.deepEqual(R.cellsOf(road('s L').pieces[1]).sort(), ['1,-1', '1,0', '2,-1', '2,0']);
});

test('a changed road has another mark, the same one the same', () => {
  const [a, b] = TRACKS;
  assert.equal(R.markOf(a), R.markOf({ ...a }));
  assert.notEqual(R.markOf(a), R.markOf(b));
  assert.notEqual(R.markOf(a), R.markOf({ ...a, things: [] }));
  assert.equal(R.markOf({ road: 's' }), R.markOf({ road: 's', things: [] }));
  assert.match(R.markOf(a), /^[0-9a-z]+$/);
});

test('exact figures: the tracks, their lines, and points on and beside them', () => {
  for (const t of TRACKS) {
    const r = R.buildRoad(t);
    figures(
      `line of ${t.id}`,
      r.line.map(p => [p.across, p.bend]),
    );
    figures(
      `spots of ${t.id}`,
      Array.from({ length: 60 }, (_, i) => {
        const s = (i / 60) * r.length;
        const p = R.spot(r, s, (i % 5) - 2);
        const o = R.onRoad(r, p.x + (i % 3), p.z - (i % 4), p.piece.n);
        return [p.x, p.y, p.z, p.angle, p.slope, o.piece.n, o.across, o.past, o.s, o.y, o.slope, o.angle, R.markOf(t)];
      }),
    );
  }
});

test('what each ground does', () =>
  assert.deepEqual(R.GROUND, {
    road: { grip: 1, drag: 0 },
    soft: { grip: 0.75, drag: 0.75 },
    slick: { grip: 0.2, drag: 0 },
    wet: { grip: 0.45, drag: 0 },
  }));
test('an empty road has nothing on it, and half a turn stays half a turn left', () => {
  assert.deepEqual(
    road('s2').pieces.map(p => p.things),
    [[], []],
  );
  assert.equal(R.turnTo(Math.PI), -Math.PI);
  assert.equal(R.turnTo(-Math.PI), -Math.PI);
});

test('nothing is rounded over a gap, at either end', () => {
  const r = road('s u j d s');
  for (const s of [24, 24.5, 35.5]) assert.equal(R.spot(r, s).slope, 0);
  assert.equal(R.spot(r, 24.5).y, 3);
});

test('two tiles ahead and behind are looked at, and no further', () => {
  const r = road('s8');
  for (const [near, n] of [
    [1, 3],
    [5, 3],
    [0, 2],
    [6, 4],
  ])
    assert.equal(R.onRoad(r, n * 12 + 6, 0, near).piece.n, n);
});

test('16 and 60 tiles are still a road, and it says how far apart the ends are', () => {
  const says = text => R.faults(road(text)).join('; ');
  assert.equal(R.letters('s3 r s4 r s3 r s').length, 14);
  assert.doesNotMatch(says('s16'), /tiles, not/);
  assert.doesNotMatch(says('s60'), /tiles, not/);
  assert.match(says('s15'), /^15 tiles/);
  assert.match(says('s61'), /^61 tiles/);
  assert.match(says('s16 r s3'), /^ends 16.5 east and 3.5 south of the start/);
});

test('only three gaps in a row are too long, wherever they are', () => {
  const says = text => R.faults(road(text)).filter(w => /gap/.test(w));
  assert.deepEqual(says('s j s j s9 r s2'), []);
  assert.deepEqual(says('s j2 s j s9 r s2'), []);
  assert.deepEqual(says('s4 j3 s9 r s2'), ['the gap at 4 is too long']);
});

test('roads may cross two levels apart, but not one, on slopes too', () => {
  // The same square is passed first by the start straight and later by the tile of kind `kind`, at a level between a and b.
  const cross = (climb, kind) => R.faults(road(`s4 r s2 r s2 r ${climb} ${kind} s`)).filter(w => /run into/.test(w)).length;
  assert.equal(cross('u2', 's'), 0);
  assert.ok(cross('u s', 's') > 0);
  assert.ok(cross('s u', 'u') > 0);
  assert.ok(cross('u2', 'd') > 0);
  assert.equal(cross('u2', 'u'), 0);
});

test('a wide bend stands on the right squares whichever way it comes', () => {
  assert.deepEqual(R.cellsOf(road('s r R').pieces[2]).sort(), ['0,1', '0,2', '1,1', '1,2']);
  assert.deepEqual(R.cellsOf(road('s r L').pieces[2]).sort(), ['1,1', '1,2', '2,1', '2,2']);
});

test('the same when the road is high first and comes back below, or both are raised', () => {
  const hits = text => R.faults(road(text)).filter(w => /run into/.test(w)).length;
  assert.equal(hits('s u2 s3 r d2 r s2 r s2 s s'), 0);
  assert.ok(hits('s u2 s3 r d2 r s2 r s2 u s') > 0);
  assert.ok(hits('s u s4 r s2 r s2 r u s s s') > 0);
  assert.equal(hits('s u s4 r s2 r s2 r u2 s s'), 0);
});

test('the line keeps off what is bad there all the time, and seeks a belt that carries it', () => {
  const across = things => {
    const r = road('s9 r s2 r s9 r s2 r', things);
    return r.line.filter(p => p.s > 60 && p.s < 72).map(p => p.across);
  };
  assert.ok(across([{ at: 5, side: 1, what: 'soft' }]).every(a => a <= -0.7));
  assert.ok(across([{ at: 5, side: -1, what: 'hole' }]).every(a => a >= 0.7));
  assert.ok(across([{ at: 5, side: 0, what: 'soft' }]).every(a => a >= 3));
  assert.ok(across([{ at: 5, side: 1, what: 'belt', push: 9 }]).every(a => a >= 0.7));
  assert.ok(across([{ at: 5, side: 1, what: 'belt', push: -9 }]).every(a => a <= -0.7));
  assert.deepEqual(
    across([
      { at: 5, side: 1, what: 'soft', last: true },
      { at: 5, side: 0, what: 'dark' },
      { at: 5, side: 1, what: 'belt', push: 9, last: true },
    ]),
    across([]),
  );
});

test('the line keeps off a belt that runs backwards, and does not mind a gust that does', () => {
  const across = things => {
    const r = road('s9 r s2 r s9 r s2 r', things);
    return r.line.filter(p => p.s > 60 && p.s < 72).map(p => p.across);
  };
  assert.ok(across([{ at: 5, side: 1, what: 'belt', push: -9 }]).every(a => a <= -0.7));
  assert.ok(across([{ at: 5, side: -1, what: 'belt', push: -9 }]).every(a => a >= 0.7));
  assert.deepEqual(across([{ at: 5, side: 1, what: 'gust', push: -9 }]), across([]));
  assert.deepEqual(across([{ at: 5, side: 1, what: 'belt', push: 0 }]), across([]));
});
