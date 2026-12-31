import { test } from 'node:test';
import assert from 'node:assert/strict';
import { conduct, closing, orderFor, partsOf, MINE, GHOST } from '../src/cue.js';
import { openShow, nextBar, wanted, PARTS } from '../src/song.js';
import { SONGS } from '../src/songs.js';
import { buildRoad } from '../src/road.js';
import { newRace } from '../src/race.js';

const road = buildRoad({ id: 'x', road: 's4 r s2 r s6 r s2 r s2' });
const list = Array.from({ length: 200 }, (_, i) => [0, 0, 0, 0, Math.round((i / 15) * 1000)]).flat();
const show = () => {
  const s = openShow(SONGS, 'exposure');
  nextBar(s);
  return s;
};

// A race that is so many seconds behind its ghost.
const race = by => {
  const r = newRace(road, { ghost: by === null ? null : { time: 14, list } });
  Object.assign(r.racers[0], { way: 50, lapTime: 5 + (by ?? 0) });
  return r;
};

test('every order has all four parts', () => {
  for (const lead of [MINE, GHOST]) {
    assert.equal(orderFor(lead)[0], lead);
    assert.deepEqual([...orderFor(lead)].sort(), [...PARTS].sort());
  }
});

test('ahead of the ghost the guitar leads, behind it the keys do, from the next bar line', () => {
  const s = show();
  conduct(s, race(0.5));
  assert.equal(wanted(s)[0], GHOST);
  assert.equal(s.leader, MINE);
  assert.equal(nextBar(s).leader, GHOST);
  conduct(s, race(-0.5));
  assert.equal(nextBar(s).leader, MINE);
});

test("side by side nothing changes, so the lead doesn't flicker", () => {
  const s = show();
  conduct(s, race(0.1));
  assert.equal(s.ask.order, undefined);
  conduct(s, race(0.5));
  nextBar(s);
  conduct(s, race(-0.1));
  assert.equal(wanted(s)[0], GHOST);
  conduct(s, race(0.5));
  assert.equal(s.ask.order, undefined);
});

test('without a ghost the guitar leads', () => {
  const s = show();
  conduct(s, race(0.5));
  nextBar(s);
  conduct(s, race(null));
  assert.equal(wanted(s)[0], MINE);
});

test('off the road your part is silent, and comes back when you do', () => {
  const s = show();
  const r = race(null);
  r.events = [{ what: 'fell', who: 0 }];
  conduct(s, r);
  assert.ok(s.out.has(MINE));
  assert.notEqual(nextBar(s).leader, MINE);
  r.events = [{ what: 'back', who: 0 }];
  conduct(s, r);
  assert.ok(!nextBar(s).out.includes(MINE));
});

test('a new lap brings a new section, but not twice within four bars; the last lap rises a tone', () => {
  const s = show();
  const r = race(null);
  r.events = [{ what: 'lap', who: 0, last: false }];
  assert.equal(s.section, 'verse');
  conduct(s, r);
  assert.equal(s.ask.section, undefined);
  for (let k = 0; k < 3; k++) nextBar(s);
  conduct(s, r);
  assert.equal(nextBar(s).section, 'chorus');
  assert.equal(s.up, 0);
  r.events = [{ what: 'lap', who: 0, last: true }];
  conduct(s, r);
  assert.equal(nextBar(s).up, 2);
  r.events = [{ what: 'land', who: 0 }];
  conduct(s, r);
  assert.deepEqual(s.ask, {});
});

test("the last bar is everybody's first stroke, held", () => {
  const bar = nextBar(openShow(SONGS, 'depot'));
  const end = closing(bar);
  assert.ok(end.events.length >= 4 && end.events.length < bar.events.length);
  assert.ok(end.events.every(e => e.step === 0 && e.long === bar.seconds && !e.fall && e.takes.every(t => t.at === 0)));
  assert.deepEqual(new Set(end.events.map(e => e.part)), new Set(PARTS));
  assert.ok(bar.events.some(e => e.step));
});

test('only a fall silences, only a lap asks for something', () => {
  const s = show();
  const r = race(null);
  for (let k = 0; k < 4; k++) nextBar(s);
  r.events = [
    { what: 'knock', who: 0, last: true },
    { what: 'land', who: 0, last: true },
  ];
  conduct(s, r);
  assert.equal(s.out.size, 0);
  assert.deepEqual(s.ask, {});
});

test('the first stroke of each part is the one that is held', () => {
  const e = (part, step, id) => ({ part, step, id, takes: [{ at: step, force: 1 }] });
  const end = closing({
    seconds: 2,
    events: [e('guitar', 2, 'a'), e('guitar', 5, 'b'), e('bass', 0, 'c'), e('bass', 4, 'd'), e('bass', 0, 'e')],
  });
  assert.deepEqual(
    end.events.map(x => x.id),
    ['a', 'c', 'e'],
  );
});

const band = (...parts) => newRace(road, { field: parts.map(part => ({ part })) });
test('with the band on the road, the song follows the order of the vans', () => {
  const s = show();
  const r = band('guitar', 'drums', 'keys', 'bass');
  r.order = [1, 3, 0, 2];
  conduct(s, r);
  assert.deepEqual(wanted(s), ['drums', 'bass', 'guitar', 'keys']);
  nextBar(s);
  conduct(s, r);
  assert.deepEqual(s.ask, {});
  r.events = [{ what: 'wreck', who: 1 }];
  conduct(s, r);
  assert.ok(s.out.has('drums'));
  r.events = [{ what: 'back', who: 1 }];
  conduct(s, r);
  assert.ok(!nextBar(s).out.includes('drums'));
  for (let k = 0; k < 3; k++) nextBar(s);
  r.events = [{ what: 'lap', who: 3, last: true }];
  conduct(s, r);
  assert.equal(s.ask.up, undefined);
  r.events = [{ what: 'lap', who: 1, last: true }];
  conduct(s, r);
  assert.equal(s.ask.up, 2);
});

test('parts nobody carries come last, and each part comes once', () => {
  assert.deepEqual(partsOf(band('keys', 'bass')), ['keys', 'bass', 'guitar', 'drums']);
});
