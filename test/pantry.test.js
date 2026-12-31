import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { soundFor, notesOf, needs, inOrder, playable, BASICS } from '../src/pantry.js';
import { openShow, nextBar, askOrder, askLastLap, PARTS } from '../src/song.js';
import { SONGS } from '../src/songs.js';
import { larder } from '../src/dsp.js';
import { SOUNDS } from '../src/cellar.js';

const names = larder(48000).map(([name]) => name);
const string = (kind, voice = 'rhythm', part = 'guitar') => ({ part, voice, kind, notes: [45, 52] });
test('the mark of the kept sounds goes with dsp.js: a change there needs a new mark, so that old sounds are thrown away', () => {
  let h = 5381;
  for (const c of fs.readFileSync(new URL('../src/dsp.js', import.meta.url), 'utf8')) h = (h * 33 + c.codePointAt(0)) >>> 0;
  assert.equal(SOUNDS, h.toString(36));
});

test('a note takes the nearest sound below it, and is played higher by what is missing', () => {
  assert.deepEqual(soundFor(string('ring'), 45, 1), { name: 'ring44.1', off: 1 });
  assert.deepEqual(soundFor(string('ring'), 46), { name: 'ring46.0', off: 0 });
  assert.deepEqual(soundFor(string('mute'), 45, 1), { name: 'mute44.1', off: 1 });
  assert.deepEqual(soundFor(string('ring', 'solo'), 71, 1), { name: 'lead70.0', off: 1 });
  assert.deepEqual(soundFor(string('mute', 'solo'), 50), { name: 'mute50.0', off: 0 });
  assert.deepEqual(soundFor(string('ring', 'bass', 'bass'), 33, 1), { name: 'bass32.0', off: 1 });
  assert.deepEqual(soundFor(string('dead'), null, 1), { name: 'dead.1', off: 0 });
});

test("outside what is made, the last sound is stretched; high rhythm notes borrow the lead's", () => {
  for (const [e, note, name, off] of [
    [string('ring'), 38, 'ring40.0', -2],
    [string('ring'), 69, 'ring68.0', 1],
    [string('ring'), 70, 'lead70.0', 0],
    [string('mute'), 67, 'mute64.0', 3],
    [string('mute'), 39, 'mute40.0', -1],
    [string('ring', 'solo'), 60, 'lead62.0', -2],
    [string('ring', 'solo'), 93, 'lead90.0', 3],
    [string('ring', 'bass', 'bass'), 24, 'bass26.0', -2],
    [string('ring', 'bass', 'bass'), 60, 'bass58.0', 2],
  ])
    assert.deepEqual(soundFor(e, note), { name, off });
});

test("what an event can't do without", () => {
  assert.deepEqual(needs({ part: 'drums', voice: 'hat' }), ['hat.0']);
  assert.deepEqual(needs({ part: 'keys', notes: [60] }), []);
  assert.deepEqual(needs(string('ring')), ['ring44.0', 'ring52.0']);
  assert.deepEqual(needs(string('ring', 'bass', 'bass')), ['bass44.0', 'bass52.0']);
  assert.deepEqual(needs({ ...string('dead'), notes: [] }), ['dead.0']);
  assert.deepEqual(notesOf({ part: 'bass', kind: 'dead', notes: [30] }), [30]);
});

test('every sound any song asks for is made, whoever leads', () => {
  for (const id of Object.keys(SONGS))
    for (const lead of PARTS)
      for (const up of [false, true]) {
        const show = openShow(SONGS, id);
        askOrder(show, [lead, ...PARTS.filter(p => p !== lead)]);
        askLastLap(show, up);
        for (let i = 0; i < 40; i++)
          for (const e of nextBar(show).events) for (const name of needs(e)) assert.ok(names.includes(name), `${id}: ${name}`);
      }
});

test('the room comes first, then drums and bass, then the guitar in the order it plays, then second takes and the rest', () => {
  for (const id of Object.keys(SONGS)) {
    const list = inOrder(names, SONGS, id);
    const at = name => list.indexOf(name);
    assert.deepEqual([...list].sort(), [...names].sort());
    assert.deepEqual(list.slice(0, 4), BASICS);
    const show = openShow(SONGS, id);
    const first = nextBar(show).events;
    const low = first.filter(e => e.part !== 'guitar').flatMap(e => needs(e));
    const high = first.filter(e => e.part === 'guitar').flatMap(e => needs(e));
    assert.ok(Math.max(...low.map(at)) < Math.min(...high.map(at)));
    let bars = SONGS[id].form.reduce((n, s) => n + SONGS[id].sections[s].bars, 0) - 1;
    const all = new Set([...low, ...high]);
    while (bars--) for (const e of nextBar(show).events) for (const n of needs(e)) all.add(n);
    assert.equal(Math.max(...[...all].map(at)), 3 + all.size);
    assert.ok(at('kick.1') < at('dead.1') || all.has('dead.0'));
    const used = new Set([...all].map(n => n.split('.')[0]));
    const again = names.filter(n => !all.has(n) && used.has(n.split('.')[0]));
    const rest = names.filter(n => !BASICS.includes(n) && !used.has(n.split('.')[0]));
    assert.ok(Math.max(...again.map(at)) < Math.min(...rest.map(at)));
  }
});

test('a voice waits until it has every sound for the bar; the others play on', () => {
  const bar = nextBar(openShow(SONGS, 'exposure'));
  const parts = b => [...new Set(b.events.map(e => e.part))].sort();
  const only = f => new Set(bar.events.filter(f).flatMap(e => needs(e)));
  assert.deepEqual(playable(bar, new Set(names)).events, bar.events);
  assert.deepEqual(parts(playable(bar, new Set())), ['keys']);
  assert.deepEqual(
    parts(
      playable(
        bar,
        only(e => e.part !== 'guitar'),
      ),
    ),
    ['bass', 'drums', 'keys'],
  );
  assert.equal(playable(bar, new Set()).seconds, bar.seconds);
  const some = playable(
    bar,
    only(e => e.voice !== 'solo' && e.voice !== 'hat'),
  ).events;
  assert.ok(some.some(e => e.voice === 'rhythm') && !some.some(e => e.voice === 'hat') && some.some(e => e.voice === 'kick'));
  const few = only(e => e.voice === 'rhythm');
  few.delete([...few][0]);
  assert.ok(!playable(bar, few).events.some(e => e.voice === 'rhythm'));
});
