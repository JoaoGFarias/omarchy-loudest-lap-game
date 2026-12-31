import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../src/song.js';
import { SONGS } from '../src/songs.js';
import { likeness } from '../scripts/riffs.mjs';
const open = (id = 'exposure', set) => S.openShow(SONGS, id, set);
const next = (show, n) => {
  let b;
  for (let i = 0; i < n; i++) b = S.nextBar(show);
  return b;
};

const parts = bar => [...new Set(bar.events.map(e => e.part))].sort();

test('note names', () => {
  assert.equal(S.midi('A4'), 69);
  assert.equal(S.midi('E2'), 40);
  assert.equal(S.midi('F#4'), 66);
  assert.equal(S.midi('Bb2'), 46);
  assert.equal(S.midi('C4'), 60);
  assert.throws(() => S.midi('H2'), /no such note: H2/);
});

test('a bar as text', () => {
  const plain = { long: 1, kind: 'ring', hard: false, vibrato: false, slide: false, fall: false, bend: 0 };
  assert.deepEqual(S.parseBar('E2+m:2 x - A2=>/:3 D5^2~\\', 8), [
    { ...plain, at: 0, long: 2, notes: [40, 47, 52], kind: 'mute' },
    { ...plain, at: 2, notes: [], kind: 'dead' },
    { ...plain, at: 4, long: 3, notes: [45, 52], hard: true, slide: true },
    { ...plain, at: 7, notes: [74], bend: 2, vibrato: true, fall: true },
  ]);
  assert.deepEqual(S.parseBar(' C4,E4,G4:4 ', 4)[0].notes, [60, 64, 67]);
  assert.throws(() => S.parseBar('E2 ?', 2), /can't read "\?" in "E2 \?"/);
  assert.throws(() => S.parseBar('E2:3', 4), /"E2:3" is 3 steps long, not 4/);
});

test('drum rows', () => {
  assert.deepEqual(S.parseDrums({ snare: '..X.', kick: 'x..o' }, 4), [
    { at: 0, drum: 'kick', force: 0.8 },
    { at: 2, drum: 'snare', force: 1 },
    { at: 3, drum: 'kick', force: 0.4 },
  ]);
  assert.throws(() => S.parseDrums({ kick: 'x..' }, 4), /the kick row "x\.\." is 3 steps long, not 4/);
  assert.throws(() => S.parseDrums({ kick: 'x..q' }, 4), /no such stroke: q/);
});

test('the same seed gives the same show, another one a different show', () => {
  assert.deepEqual(next(open('exposure', { seed: 5 }), 3), next(open('exposure', { seed: 5 }), 3));
  assert.notDeepEqual(next(open('exposure', { seed: 5 }), 3), next(open('exposure', { seed: 6 }), 3));
  assert.throws(() => open('nothing'), /no such song: nothing/);
});

test('every bar of every song, with every leader, on every lap', () => {
  for (const id of Object.keys(SONGS))
    for (const leader of S.PARTS)
      for (const up of [false, true]) {
        const show = open(id);
        S.askFront(show, leader);
        S.askLastLap(show, up);
        const seen = new Set();
        for (let i = 0; i < 33; i++) {
          const bar = S.nextBar(show);
          seen.add(bar.section);
          assert.equal(bar.leader, leader);
          assert.equal(bar.up, up ? 2 : 0);
          assert.equal(bar.of, 8);
          assert.equal(bar.seconds, 240 / SONGS[id].bpm);
          for (const e of bar.events)
            for (const t of e.takes) {
              assert.ok(t.at >= 0 && t.at < bar.seconds, `${id} ${bar.section} ${bar.at}`);
              assert.ok(t.force > 0.3 && t.force <= 1.14);
            }
          assert.deepEqual(
            bar.events.map(e => e.takes[0].at),
            bar.events.map(e => e.takes[0].at).toSorted((a, b) => a - b),
          );
          if (bar.section === 'lead')
            assert.deepEqual([...new Set(bar.events.filter(e => e.voice === 'solo').map(e => e.part))], leader === 'drums' ? [] : [leader]);
          else if (leader === 'drums') assert.ok(!bar.events.some(e => e.voice === 'solo'));
        }
        assert.deepEqual([...seen], ['verse', 'chorus', 'lead']);
      }
});

test('sections follow each other, eight bars each, with a crash at the start', () => {
  const show = open();
  const list = Array.from({ length: 34 }, () => S.nextBar(show));
  assert.deepEqual(
    [0, 7, 8, 16, 24, 32].map(i => `${list[i].section}${list[i].at}`),
    ['verse0', 'verse7', 'chorus0', 'lead0', 'chorus0', 'verse0'],
  );
  assert.equal(list[33].bar, 33);
  assert.ok(list[0].events.some(e => e.voice === 'crash' && e.step === 0));
  assert.ok(!list[1].events.some(e => e.voice === 'crash'));
  assert.ok(list[7].events.some(e => e.voice === 'floor'));
});

test('a new order waits for the bar line, and the new leader gets the lead', () => {
  const show = open();
  next(show, 4);
  S.askFront(show, 'keys');
  assert.deepEqual(show.order, S.PARTS);
  assert.deepEqual(S.wanted(show), ['keys', 'guitar', 'bass', 'drums']);
  const bar = S.nextBar(show);
  assert.deepEqual(bar.order, ['keys', 'guitar', 'bass', 'drums']);
  assert.equal(bar.leader, 'keys');
  assert.equal(`${bar.section}${bar.at}`, 'lead0');
  // Too soon after the last change: the order changes at once, the section only after four bars.
  S.askFront(show, 'bass');
  const list = Array.from({ length: 5 }, () => S.nextBar(show));
  assert.deepEqual(
    list.map(b => b.leader),
    Array(5).fill('bass'),
  );
  assert.deepEqual(
    list.map(b => `${b.section}${b.at}`),
    ['lead1', 'lead2', 'lead3', 'lead0', 'lead1'],
  );
});

test('a change just before the lead comes anyway does not start it twice', () => {
  const show = open();
  next(show, 14);
  S.askSection(show);
  S.askFront(show, 'bass');
  assert.equal(S.nextBar(show).section, 'lead');
  assert.deepEqual(
    Array.from({ length: 5 }, () => S.nextBar(show).at),
    [1, 2, 3, 4, 5],
  );
});

test('a lead that comes in its turn settles the wish for one', () => {
  const show = open();
  next(show, 8);
  S.askSection(show);
  S.nextBar(show);
  show.form = 1;
  show.at = 7;
  show.since = 1;
  show.section = 'chorus';
  S.askFront(show, 'keys');
  assert.equal(`${S.nextBar(show).section}${show.at}`, 'lead0');
  next(show, 4);
  assert.equal(show.at, 4);
});

test('moving a player ahead and behind, not past the ends', () => {
  const show = open();
  S.askMove(show, 'drums', -1);
  assert.deepEqual(S.wanted(show), ['guitar', 'drums', 'bass', 'keys']);
  S.askMove(show, 'drums', -5);
  assert.equal(S.wanted(show)[0], 'drums');
  S.askMove(show, 'drums', 9);
  assert.equal(S.wanted(show)[3], 'drums');
  assert.throws(() => S.askOrder(show, ['guitar', 'bass', 'bass', 'keys']), /not an order/);
});

test('the last lap: up a tone, busier hats, and down again', () => {
  const low = open();
  const high = open();
  S.askLastLap(high, true);
  const a = S.nextBar(low);
  const b = S.nextBar(high);
  const bass = bar => bar.events.find(e => e.part === 'bass').notes[0];
  const hats = bar => bar.events.filter(e => e.voice === 'hat').length;
  assert.equal(bass(b) - bass(a), 2);
  assert.equal(hats(a), 8);
  assert.equal(hats(b), 16);
  S.askLastLap(high, false);
  assert.equal(S.nextBar(high).up, 0);
  S.askSection(high);
  next(high, 1);
  S.askLastLap(high, true);
  assert.equal(hats(S.nextBar(high)), 0); // the chorus has a ride and no hat
});

test('a wrecked part is silent until the bar line after it is back; the next in line leads', () => {
  const show = open();
  next(show, 4);
  S.wreck(show, 'guitar');
  let bar = S.nextBar(show);
  assert.deepEqual(parts(bar), ['bass', 'drums', 'keys']);
  assert.equal(bar.leader, 'bass');
  assert.deepEqual(bar.out, ['guitar']);
  S.mend(show, 'guitar');
  assert.ok(show.out.has('guitar'));
  bar = S.nextBar(show);
  assert.deepEqual(parts(bar), ['bass', 'drums', 'guitar', 'keys']);
  assert.equal(bar.leader, 'guitar');
  S.mend(show, 'keys');
  assert.equal(show.ask.keys, undefined);
  S.wreck(show, 'keys');
  S.mend(show, 'keys');
  S.wreck(show, 'keys');
  assert.ok(!parts(S.nextBar(show)).includes('keys'));
  for (const p of S.PARTS) S.wreck(show, p);
  bar = S.nextBar(show);
  assert.equal(bar.leader, null);
  assert.deepEqual(bar.events, []);
  S.mend(show, 'drums');
  assert.equal(S.nextBar(show).leader, 'drums');
});

test('another song starts at its first verse on the bar line', () => {
  const show = open();
  next(show, 11);
  S.askSong(show, 'depot');
  const bar = S.nextBar(show);
  assert.equal(bar.song, 'depot');
  assert.equal(`${bar.section}${bar.at}`, 'verse0');
  assert.equal(bar.seconds, 240 / 126);
  S.askSection(show);
  assert.equal(S.nextBar(show).section, 'chorus');
  assert.throws(() => S.askSong(show, 'x'), /no such song/);
});

test('no two strokes in a row are equally hard, and none is quite on time', () => {
  const show = open();
  const last = {};
  let moved = 0;
  let all = 0;
  for (let i = 0; i < 32; i++)
    for (const e of S.nextBar(show).events)
      e.takes.forEach((t, k) => {
        const v = `${e.part}${e.voice}${k}`.replace('drums', '');
        if (last[v] !== undefined) assert.ok(Math.abs(t.force - last[v]) > 1e-3, v);
        last[v] = t.force;
        all++;
      });
  for (const e of S.nextBar(show).events.filter(e => e.voice === 'rhythm')) {
    assert.equal(e.takes.length, 2);
    if (Math.abs(e.takes[0].at - e.takes[1].at) > 0.0005) moved++;
  }
  assert.ok(moved > 0 && all > 1000);
});

test('the comparison notices a riff in another key and at another speed', () => {
  const own = [0, 3, 5, 0, 3, 6, 5].map((n, i) => ({ note: n, at: [0, 4, 8, 14, 18, 22, 24][i] }));
  const moved = own.map(n => ({ note: n.note + 5, at: n.at * 2 + 3 }));
  assert.deepEqual(S.alike(own, moved), { run: 7, share: 1, tune: 7 });
  assert.deepEqual(
    S.alike(
      own,
      own.map(n => ({ note: 0, at: n.at })),
    ),
    { run: 0, share: 0, tune: 0 },
  );
  assert.equal(
    S.alike(
      own,
      own.map((n, i) => ({ note: n.note, at: i })),
    ).tune,
    7,
  );
});

test('no line of ours shares six notes with their rhythm, or a whole riff, with a famous one', () => {
  for (const r of likeness()) {
    assert.ok(r['same notes and rhythm'] < 6, JSON.stringify(r));
    assert.ok(r['same notes and rhythm'] < r.of, JSON.stringify(r));
  }
});

// A song small enough to check by hand: eight steps of a quarter second. `even` takes the chance out of the playing.
const SMALL = {
  small: {
    bpm: 120,
    steps: 8,
    form: ['verse', 'lead', 'chorus'],
    kit: {
      beat: { kick: 'x...x...', snare: '..X.....', hat: 'x.x.x.x.' },
      busy: { snare: 'xxxxxxxx' },
      fill: { floor: '.x......' },
      show: { crash: 'X.......', tom: '...x....' },
    },
    sections: {
      verse: {
        bars: 3,
        guitar: ['E2:8', 'F2:8'],
        bass: ['E1>:4 E1:4'],
        keys: ['-:4 C4,E4:4'],
        drums: ['beat'],
        busy: ['busy'],
        tune: ['E4:2 -:6', 'G4:8', 'A4:8'],
      },
      lead: {
        bars: 2,
        guitar: ['A2:8'],
        bass: ['A1:8'],
        keys: ['A3:8'],
        drums: ['beat'],
        busy: ['busy'],
        stabs: { guitar: ['x -:7'], bass: ['B1 -:7'], keys: ['B3 -:7'] },
        solos: { guitar: ['C5:8'], bass: ['C2:8'], keys: ['C6:8'], drums: ['show', 'busy'] },
      },
      chorus: { bars: 1, guitar: ['D2:8'], bass: ['D1:8'], keys: ['D3:8'], drums: ['beat'], busy: ['busy'], tune: ['D4:8'] },
    },
  },
};

const even = (order, roll = 0.5) => {
  const show = S.openShow(SMALL, 'small', order && { order });
  show.roll = () => roll;
  return show;
};

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);
const of = (bar, part, voice) => bar.events.filter(e => e.part === part && (!voice || e.voice === voice));
const tones = (bar, part, voice) => of(bar, part, voice).map(e => e.notes);
test('the dice', () => {
  const roll = S.dice(1);
  const list = [roll(), roll(), roll()];
  assert.deepEqual(list, [0.6270739405881613, 0.002735721180215478, 0.5274470399599522]);
  assert.equal(S.dice(-1)(), S.dice(4294967295)());
});

test('one bar, note by note', () => {
  const bar = S.nextBar(even());
  assert.equal(bar.seconds, 2);
  assert.equal(bar.of, 3);
  assert.deepEqual(bar.out, []);
  assert.equal(bar.bar, 0);
  assert.deepEqual(tones(bar, 'guitar', 'rhythm'), [[40]]);
  assert.deepEqual(tones(bar, 'guitar', 'solo'), [[64]]);
  assert.deepEqual(tones(bar, 'bass'), [[28], [28]]);
  assert.deepEqual(tones(bar, 'keys', 'keys'), [[60, 64]]);
  const [one, two] = of(bar, 'bass');
  const keys = of(bar, 'keys')[0];
  assert.deepEqual([one.voice, one.step, one.long, one.takes], ['bass', 0, 1, [{ at: 0, force: 1 }]]);
  assert.deepEqual([two.step, two.takes[0].at, two.takes[0].force], [4, 1, 0.86]);
  assert.deepEqual([keys.step, keys.long, keys.takes[0].at], [4, 1, 1]);
  const { takes } = of(bar, 'guitar', 'rhythm')[0];
  assert.equal(takes.length, 2);
  assert.equal(takes[0].at, 0);
  near(takes[1].at, 0.007);
  assert.equal(of(bar, 'guitar', 'solo')[0].takes.length, 1);
  assert.deepEqual(
    of(bar, 'drums')
      .map(e => [e.voice, e.step])
      .sort(),
    [
      ['crash', 0],
      ['hat', 0],
      ['hat', 2],
      ['hat', 4],
      ['hat', 6],
      ['kick', 0],
      ['kick', 4],
      ['snare', 2],
    ],
  );
  assert.equal(of(bar, 'drums', 'crash')[0].takes[0].force, 1);
  near(of(bar, 'drums', 'snare')[0].takes[0].at, 0.504);
  assert.equal(of(bar, 'drums', 'kick')[1].takes[0].at, 1);
});

test('an even hand: the second of two like strokes is a little harder, or softer when the first was hard', () => {
  const hats = roll => of(S.nextBar(even(undefined, roll)), 'drums', 'hat').map(e => e.takes[0].force);
  const [a, b, c] = hats(0.5);
  near(a, 0.8);
  near(b, 0.83);
  near(c, 0.8);
  const [d, e, f] = hats(1);
  near(d, 0.88);
  near(e, 0.85);
  near(f, 0.88);
  const [g, h] = hats(0);
  near(g, 0.72);
  near(h, 0.75);
});

test('how far each player strays from the beat', () => {
  const late = S.nextBar(even(undefined, 1));
  const early = S.nextBar(even(undefined, 0));
  const at = (bar, part, voice, n = 0) => of(bar, part, voice)[n].takes[0].at;
  near(at(late, 'guitar', 'rhythm'), 0.006);
  near(at(late, 'bass', 'bass', 1), 1.004);
  near(at(late, 'keys', 'keys'), 1.005);
  near(at(late, 'drums', 'kick', 1), 1.003);
  near(at(early, 'bass', 'bass', 1), 0.996);
  near(at(early, 'drums', 'kick', 1), 0.997);
  assert.equal(at(early, 'drums', 'kick'), 0);
  assert.equal(at(early, 'guitar', 'rhythm'), 0);
});

test('the bars of a section take turns, and its last one has the fill', () => {
  const show = even();
  const bars = [1, 2, 3].map(() => S.nextBar(show));
  assert.deepEqual(
    bars.map(b => tones(b, 'guitar', 'rhythm')[0][0]),
    [40, 41, 40],
  );
  assert.deepEqual(
    bars.map(b => tones(b, 'guitar', 'solo')[0][0]),
    [64, 67, 69],
  );
  assert.deepEqual(
    bars.map(b => [...new Set(of(b, 'drums').map(e => e.voice))].sort().join()),
    ['crash,hat,kick,snare', 'hat,kick,snare', 'floor'],
  );
});

test('who leads has the tune: the bass two octaves down, the drums busier, and nobody else', () => {
  const lead = who => S.nextBar(even([who, ...S.PARTS.filter(p => p !== who)]));
  assert.deepEqual(tones(lead('bass'), 'bass', 'solo'), [[40]]);
  assert.deepEqual(tones(lead('keys'), 'keys', 'solo'), [[64]]);
  assert.deepEqual(tones(lead('keys'), 'guitar', 'solo'), []);
  const drums = lead('drums');
  assert.equal(of(drums, 'drums', 'snare').length, 8);
  assert.ok(!drums.events.some(e => e.voice === 'solo'));
  assert.equal(of(lead('keys'), 'drums', 'snare').length, 1);
});

test('the lead: the leader plays alone over the band, and for the drums the band only strikes', () => {
  const lead = who => {
    const show = even([who, ...S.PARTS.filter(p => p !== who)]);
    S.nextBar(show);
    S.askSection(show);
    const bar = S.nextBar(show);
    assert.equal(bar.section, 'lead');
    return [bar, S.nextBar(show)];
  };
  const band = bar =>
    ['guitar', 'bass', 'keys'].map(p =>
      of(bar, p)
        .map(e => `${e.voice} ${e.notes}`)
        .sort()
        .join('; '),
    );
  assert.deepEqual(band(lead('guitar')[0]), ['rhythm 45; solo 72', 'bass 33', 'keys 57']);
  assert.deepEqual(band(lead('bass')[0]), ['rhythm 45', 'solo 36', 'keys 57']);
  assert.deepEqual(band(lead('keys')[0]), ['rhythm 45', 'bass 33', 'solo 84']);
  assert.deepEqual(band(lead('drums')[0]), ['rhythm ', 'bass 35', 'keys 59']);
  const [one, two] = lead('drums');
  assert.deepEqual(
    of(one, 'drums').map(e => [e.voice, e.step]),
    [
      ['crash', 0],
      ['tom', 3],
    ],
  );
  assert.equal(of(two, 'drums', 'snare').length, 8);
  assert.equal(of(lead('keys')[1], 'drums', 'floor').length, 1);
});

test('the last lap: two up for everybody, and hats on every step', () => {
  const show = even();
  S.askLastLap(show, true);
  const bar = S.nextBar(show);
  assert.deepEqual([tones(bar, 'guitar', 'rhythm')[0], tones(bar, 'keys')[0]], [[42], [62, 66]]);
  const hats = of(bar, 'drums', 'hat');
  assert.deepEqual(
    hats.map(e => e.step),
    [0, 1, 2, 3, 4, 5, 6, 7],
  );
  assert.deepEqual(
    hats.filter(e => e.step % 2).map(e => e.takes[0].force < 0.5),
    [true, true, true, true],
  );
});

test('the form goes round, also when the next section is asked for, and a new song starts it over', () => {
  const show = even();
  assert.deepEqual(
    Array.from({ length: 7 }, () => S.nextBar(show)).map(b => b.section + b.at),
    ['verse0', 'verse1', 'verse2', 'lead0', 'lead1', 'chorus0', 'verse0'],
  );
  const asked = even();
  assert.deepEqual(
    [1, 2, 3, 4].map(() => {
      S.askSection(asked);
      return S.nextBar(asked).section;
    }),
    ['verse', 'lead', 'chorus', 'verse'],
  );
  const both = even();
  next(both, 4);
  S.askSong(both, 'small');
  S.askSection(both);
  const bar = S.nextBar(both);
  assert.equal(bar.section + bar.at, 'verse0');
});

test('a wish for the lead waits until four bars have gone by, and is forgotten with a new song', () => {
  const show = open();
  next(show, 2);
  S.askFront(show, 'keys');
  assert.deepEqual(
    [1, 2, 3].map(() => {
      const b = S.nextBar(show);
      return b.section + b.at;
    }),
    ['verse2', 'verse3', 'lead0'],
  );
  const fresh = open();
  next(fresh, 5);
  S.askFront(fresh, 'keys');
  S.askSong(fresh, 'depot');
  assert.deepEqual(
    Array.from({ length: 7 }, () => {
      const b = S.nextBar(fresh);
      return b.section + b.at;
    }),
    ['verse0', 'verse1', 'verse2', 'verse3', 'verse4', 'verse5', 'verse6'],
  );
  const none = open();
  for (const p of S.PARTS) S.wreck(none, p);
  next(none, 5);
  S.mend(none, 'keys');
  const back = S.nextBar(none);
  assert.equal(back.leader, 'keys');
  assert.equal(back.section + back.at, 'verse5');
});

test('the comparison: only runs that move in two ways count, and the longest wins', () => {
  const tune = (notes, at = notes.map((_, i) => i)) => notes.map((note, i) => ({ note, at: at[i] }));
  assert.deepEqual(S.shape(tune([5, 7, 4], [0, 1, 4])), [
    { up: 2, gap: 1 },
    { up: -3, gap: 3 },
  ]);
  assert.deepEqual(S.alike(tune([0, 2, 4, 6]), tune([0, 2, 4, 6])), { share: 0, run: 0, tune: 0 });
  assert.deepEqual(S.alike(tune([0, 0, 2, 2]), tune([0, 0, 2, 2])), { share: 0, run: 0, tune: 0 });
  assert.deepEqual(S.alike(tune([0, 2, 5]), tune([0, 2, 5])), { share: 1, run: 3, tune: 3 });
  assert.deepEqual(S.alike(tune([9, 0, 2, 5]), tune([0, 2, 5, 6])), { share: 0.75, run: 3, tune: 3 });
  assert.deepEqual(S.alike(tune([0, 2, 5, 1], [0, 1, 2, 3]), tune([0, 2, 5, 1], [0, 1, 2, 4])), { share: 0.75, run: 3, tune: 4 });
  assert.deepEqual(S.alike(tune([0, 2, 5, 20, 0, 1, 3, 7]), tune([0, 2, 5, 40, 0, 1, 3, 7])), { share: 0.5, run: 4, tune: 4 });
  assert.deepEqual(S.alike(tune([0, 1, 3, 7, 20, 0, 2, 5]), tune([0, 1, 3, 7, 40, 0, 2, 5])), { share: 0.5, run: 4, tune: 4 });
});

test('names and bars with something before or after them are refused, and spaces may be many', () => {
  for (const n of ['AC4', 'C44', 'C4 ']) assert.throws(() => S.midi(n), /no such note/);
  for (const w of ['?E2:2', 'E2:2?']) assert.throws(() => S.parseBar(w, 2), /can't read/);
  assert.equal(S.parseBar('E2   E2', 2).length, 2);
});

test('who is further back in the race is quieter', () => {
  assert.deepEqual(S.PLACE_DB, [1, -1.5, -3, -4]);
});

test('a new song, or a new section, settles the wish for a lead', () => {
  const ids = Object.keys(SONGS);
  const show = open(ids[0]);
  next(show, 2);
  S.askFront(show, 'keys');
  S.nextBar(show);
  assert.equal(show.jump, true);
  S.askSong(show, ids[1]);
  assert.deepEqual(
    Array.from({ length: 7 }, () => S.nextBar(show).section),
    Array(7).fill('verse'),
  );
  const other = open();
  next(other, 2);
  S.askFront(other, 'keys');
  S.nextBar(other);
  S.askSection(other);
  assert.deepEqual(
    Array.from({ length: 7 }, () => S.nextBar(other).section),
    Array(7).fill('chorus'),
  );
});

test('a crash later in the first bar does not replace the one at its start', () => {
  const lines = { guitar: ['-:4'], bass: ['-:4'], keys: ['-:4'] };
  const part = { bars: 2, ...lines, tune: ['-:4'], drums: ['beat'], busy: ['beat'] };
  const songs = {
    x: { bpm: 120, steps: 4, form: ['verse'], sections: { verse: part }, kit: { beat: { crash: '..x.' }, fill: { kick: 'x...' } } },
  };
  assert.deepEqual(
    S.nextBar(S.openShow(songs, 'x'))
      .events.filter(e => e.voice === 'crash')
      .map(e => e.step),
    [0, 2],
  );
});
