import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../src/song.js';
import { SONGS } from '../src/songs.js';
import { likeness } from '../scripts/riffs.mjs';
const open = (id = 'exposure', set) => S.openShow(SONGS, id, set), next = (show, n) => { let b; for (let i = 0; i < n; i++) b = S.nextBar(show); return b; };
const parts = bar => [...new Set(bar.events.map(e => e.part))].sort();

test('note names', () => {
  assert.equal(S.midi('A4'), 69); assert.equal(S.midi('E2'), 40); assert.equal(S.midi('F#4'), 66); assert.equal(S.midi('Bb2'), 46); assert.equal(S.midi('C4'), 60);
  assert.throws(() => S.midi('H2'), /no such note: H2/);
});
test('a bar as text', () => {
  const plain = { long: 1, kind: 'ring', hard: false, vibrato: false, slide: false, fall: false, bend: 0 };
  assert.deepEqual(S.parseBar('E2+m:2 x - A2=>/:3 D5^2~\\', 8), [
    { ...plain, at: 0, long: 2, notes: [40, 47, 52], kind: 'mute' }, { ...plain, at: 2, notes: [], kind: 'dead' },
    { ...plain, at: 4, long: 3, notes: [45, 52], hard: true, slide: true }, { ...plain, at: 7, notes: [74], bend: 2, vibrato: true, fall: true }]);
  assert.deepEqual(S.parseBar(' C4,E4,G4:4 ', 4)[0].notes, [60, 64, 67]);
  assert.throws(() => S.parseBar('E2 ?', 2), /can't read "\?" in "E2 \?"/); assert.throws(() => S.parseBar('E2:3', 4), /"E2:3" is 3 steps long, not 4/);
});
test('drum rows', () => {
  assert.deepEqual(S.parseDrums({ snare: '..X.', kick: 'x..o' }, 4), [{ at: 0, drum: 'kick', force: 0.8 }, { at: 2, drum: 'snare', force: 1 }, { at: 3, drum: 'kick', force: 0.4 }]);
  assert.throws(() => S.parseDrums({ kick: 'x..' }, 4), /the kick row "x\.\." is 3 steps long, not 4/); assert.throws(() => S.parseDrums({ kick: 'x..q' }, 4), /no such stroke: q/);
});
test('the same seed gives the same show, another one a different show', () => {
  assert.deepEqual(next(open('exposure', { seed: 5 }), 3), next(open('exposure', { seed: 5 }), 3)); assert.notDeepEqual(next(open('exposure', { seed: 5 }), 3), next(open('exposure', { seed: 6 }), 3));
  assert.throws(() => open('nothing'), /no such song: nothing/);
});
test('every bar of both songs, with every leader, on every lap', () => {
  for (const id of Object.keys(SONGS)) for (const leader of S.PARTS) for (const up of [false, true]) {
    const show = open(id); S.askFront(show, leader); S.askLastLap(show, up); const seen = new Set();
    for (let i = 0; i < 33; i++) {
      const bar = S.nextBar(show); seen.add(bar.section); assert.equal(bar.leader, leader); assert.equal(bar.up, up ? 2 : 0); assert.equal(bar.of, 8); assert.equal(bar.seconds, 240 / SONGS[id].bpm);
      for (const e of bar.events) for (const t of e.takes) { assert.ok(t.at >= 0 && t.at < bar.seconds, `${id} ${bar.section} ${bar.at}`); assert.ok(t.force > 0.3 && t.force <= 1.14); }
      assert.deepEqual(bar.events.map(e => e.takes[0].at), bar.events.map(e => e.takes[0].at).toSorted((a, b) => a - b));
      if (bar.section === 'lead') assert.deepEqual([...new Set(bar.events.filter(e => e.voice === 'solo').map(e => e.part))], leader === 'drums' ? [] : [leader]);
      else if (leader === 'drums') assert.ok(!bar.events.some(e => e.voice === 'solo'));
    }
    assert.deepEqual([...seen], ['verse', 'chorus', 'lead']);
  }
});
test('sections follow each other, eight bars each, with a crash at the start', () => {
  const show = open(), list = Array.from({ length: 34 }, () => S.nextBar(show));
  assert.deepEqual([0, 7, 8, 16, 24, 32].map(i => `${list[i].section}${list[i].at}`), ['verse0', 'verse7', 'chorus0', 'lead0', 'chorus0', 'verse0']); assert.equal(list[33].bar, 33);
  assert.ok(list[0].events.some(e => e.voice === 'crash' && e.step === 0)); assert.ok(!list[1].events.some(e => e.voice === 'crash')); assert.ok(list[7].events.some(e => e.voice === 'floor'));
});
test('a new order waits for the bar line, and the new leader gets the lead', () => {
  const show = open(); next(show, 4); S.askFront(show, 'keys');
  assert.deepEqual(show.order, S.PARTS); assert.deepEqual(S.wanted(show), ['keys', 'guitar', 'bass', 'drums']);
  const bar = S.nextBar(show); assert.deepEqual(bar.order, ['keys', 'guitar', 'bass', 'drums']); assert.equal(bar.leader, 'keys'); assert.equal(`${bar.section}${bar.at}`, 'lead0');
  // Too soon after the last change: the order changes at once, the section only after four bars.
  S.askFront(show, 'bass'); const list = Array.from({ length: 5 }, () => S.nextBar(show));
  assert.deepEqual(list.map(b => b.leader), Array(5).fill('bass')); assert.deepEqual(list.map(b => `${b.section}${b.at}`), ['lead1', 'lead2', 'lead3', 'lead0', 'lead1']);
});
test('a change just before the lead comes anyway does not start it twice', () => {
  const show = open(); next(show, 14); S.askSection(show); S.askFront(show, 'bass'); assert.equal(S.nextBar(show).section, 'lead'); assert.deepEqual(Array.from({ length: 5 }, () => S.nextBar(show).at), [1, 2, 3, 4, 5]);
});
test('a lead that comes in its turn settles the wish for one', () => {
  const show = open(); next(show, 8); S.askSection(show); S.nextBar(show); show.form = 1; show.at = 7; show.since = 1; show.section = 'chorus'; S.askFront(show, 'keys');
  assert.equal(`${S.nextBar(show).section}${show.at}`, 'lead0'); next(show, 4); assert.equal(show.at, 4);
});
test('moving a player ahead and behind, not past the ends', () => {
  const show = open(); S.askMove(show, 'drums', -1); assert.deepEqual(S.wanted(show), ['guitar', 'drums', 'bass', 'keys']); S.askMove(show, 'drums', -5); assert.equal(S.wanted(show)[0], 'drums'); S.askMove(show, 'drums', 9); assert.equal(S.wanted(show)[3], 'drums');
  assert.throws(() => S.askOrder(show, ['guitar', 'bass', 'bass', 'keys']), /not an order/);
});
test('the last lap: up a tone, busier hats, and down again', () => {
  const low = open(), high = open(); S.askLastLap(high, true); const a = S.nextBar(low), b = S.nextBar(high), bass = bar => bar.events.find(e => e.part === 'bass').notes[0], hats = bar => bar.events.filter(e => e.voice === 'hat').length;
  assert.equal(bass(b) - bass(a), 2); assert.equal(hats(a), 8); assert.equal(hats(b), 16);
  S.askLastLap(high, false); assert.equal(S.nextBar(high).up, 0); S.askSection(high); next(high, 1); S.askLastLap(high, true); assert.equal(hats(S.nextBar(high)), 0);   // the chorus has a ride and no hat
});
test('a wrecked part is silent until the bar line after it is back; the next in line leads', () => {
  const show = open(); next(show, 4); S.wreck(show, 'guitar'); let bar = S.nextBar(show); assert.deepEqual(parts(bar), ['bass', 'drums', 'keys']); assert.equal(bar.leader, 'bass'); assert.deepEqual(bar.out, ['guitar']);
  S.mend(show, 'guitar'); assert.ok(show.out.has('guitar')); bar = S.nextBar(show); assert.deepEqual(parts(bar), ['bass', 'drums', 'guitar', 'keys']); assert.equal(bar.leader, 'guitar');
  S.mend(show, 'keys'); assert.equal(show.ask.keys, undefined); S.wreck(show, 'keys'); S.mend(show, 'keys'); S.wreck(show, 'keys'); assert.ok(!parts(S.nextBar(show)).includes('keys'));
  for (const p of S.PARTS) S.wreck(show, p); bar = S.nextBar(show); assert.equal(bar.leader, null); assert.deepEqual(bar.events, []);
  S.mend(show, 'drums'); assert.equal(S.nextBar(show).leader, 'drums');
});
test('another song starts at its first verse on the bar line', () => {
  const show = open(); next(show, 11); S.askSong(show, 'depot'); const bar = S.nextBar(show); assert.equal(bar.song, 'depot'); assert.equal(`${bar.section}${bar.at}`, 'verse0'); assert.equal(bar.seconds, 240 / 126);
  S.askSection(show); assert.equal(S.nextBar(show).section, 'chorus'); assert.throws(() => S.askSong(show, 'x'), /no such song/);
});
test('no two strokes in a row are equally hard, and none is quite on time', () => {
  const show = open(), last = {}; let moved = 0, all = 0;
  for (let i = 0; i < 32; i++) for (const e of S.nextBar(show).events) e.takes.forEach((t, k) => { const v = `${e.part}${e.voice}${k}`.replace('drums', ''); if (last[v] !== undefined) assert.ok(Math.abs(t.force - last[v]) > 1e-3, v); last[v] = t.force; all++; });
  for (const e of S.nextBar(show).events.filter(e => e.voice === 'rhythm')) { assert.equal(e.takes.length, 2); if (Math.abs(e.takes[0].at - e.takes[1].at) > 0.0005) moved++; } assert.ok(moved > 0 && all > 1000);
});
test('the comparison notices a riff in another key and at another speed', () => {
  const own = [0, 3, 5, 0, 3, 6, 5].map((n, i) => ({ note: n, at: [0, 4, 8, 14, 18, 22, 24][i] })), moved = own.map(n => ({ note: n.note + 5, at: n.at * 2 + 3 }));
  assert.deepEqual(S.alike(own, moved), { run: 7, share: 1, tune: 7 }); assert.deepEqual(S.alike(own, own.map(n => ({ note: 0, at: n.at }))), { run: 0, share: 0, tune: 0 });
  assert.equal(S.alike(own, own.map((n, i) => ({ note: n.note, at: i }))).tune, 7);
});
test('no line of ours shares six notes with their rhythm, or a whole riff, with a famous one', () => {
  for (const r of likeness()) { assert.ok(r['same notes and rhythm'] < 6, JSON.stringify(r)); assert.ok(r['same notes and rhythm'] < r.of, JSON.stringify(r)); }
});
