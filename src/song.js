// ---- Song logic: what the band plays, bar by bar. No page and no sound in here: nextBar() returns notes as data. ----
//
// A pattern is one text per bar, a word per note: "E2+m:2" is a palm-muted power chord on E2, two steps long.
//   note      E2, F#4, Bb3; several with commas make a chord; x is a dead stroke, - a rest
//   =  +      add the fifth; add the fifth and the octave
//   m  >      palm mute; accent
//   ~  /  \   vibrato; slide in from a tone below; fall off at the end
//   ^2        bend up two semitones
//   :3        three steps long (one if left out)
// Drums are rows of steps: x a stroke, X a hard one, o a soft one, . nothing.
export const PARTS = ['guitar', 'bass', 'drums', 'keys'];
export const PLACE_DB = [1, -1.5, -3, -4]; // how loud each place in the race plays
const LETTERS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const STROKES = { x: 0.8, X: 1, o: 0.4 };

export function midi(name) {
  const m = /^([A-G])([#b]?)(\d)$/.exec(name);
  if (!m) throw Error(`no such note: ${name}`);
  return 12 * (Number(m[3]) + 1) + LETTERS[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}

export function parseBar(text, steps) {
  const out = [];
  let at = 0;
  for (const word of text.trim().split(/\s+/)) {
    const m = /^(-|x|[A-G][#b]?\d(?:,[A-G][#b]?\d)*)([=+]?)([m>~/\\]*)(?:\^(\d))?([~>\\]*)(?::(\d+))?$/.exec(word);
    if (!m) throw Error(`can't read "${word}" in "${text}"`);
    const [, head, wide, first, bend, last, length] = m;
    const marks = first + last;
    const long = Number(length ?? 1);
    if (head !== '-') {
      const notes = head === 'x' ? [] : head.split(',').map(midi);
      if (wide) notes.push(notes[0] + 7);
      if (wide === '+') notes.push(notes[0] + 12);
      out.push({
        at,
        long,
        notes,
        kind: head === 'x' ? 'dead' : marks.includes('m') ? 'mute' : 'ring',
        hard: marks.includes('>'),
        vibrato: marks.includes('~'),
        slide: marks.includes('/'),
        fall: marks.includes('\\'),
        bend: Number(bend ?? 0),
      });
    }
    at += long;
  }
  if (at !== steps) throw Error(`"${text}" is ${at} steps long, not ${steps}`);
  return out;
}

export function parseDrums(rows, steps) {
  const out = [];
  for (const [drum, row] of Object.entries(rows)) {
    if (row.length !== steps) throw Error(`the ${drum} row "${row}" is ${row.length} steps long, not ${steps}`);
    [...row].forEach((c, at) => {
      if (c === '.') return;
      if (!STROKES[c]) throw Error(`no such stroke: ${c}`);
      out.push({ at, drum, force: STROKES[c] });
    });
  }
  return out.sort((a, b) => a.at - b.at);
}

// The same numbers for the same seed, so a race can be played back.
export function dice(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Nobody plays like a clock: each stroke is a little early or late and a little harder or softer, and never as hard as the one before.
const LOOSE = { guitar: 0.006, bass: 0.004, drums: 0.003, keys: 0.005 };
function touch(show, voice, force) {
  let v = force * (0.9 + 0.2 * show.roll());
  if (Math.abs(v - (show.last[voice] ?? 0)) < 0.015) v += v > force ? -0.03 : 0.03;
  return (show.last[voice] = v);
}

const drift = (show, part) => (show.roll() + show.roll() - 1) * LOOSE[part];

// A show is one song being played: what sounds now, and what was asked for the next bar line.
export function openShow(songs, id, { order = PARTS, seed = 1 } = {}) {
  if (!songs[id]) throw Error(`no such song: ${id}`);
  return {
    songs,
    id,
    order: [...order],
    out: new Set(),
    up: 0,
    bar: -1,
    at: 0,
    form: 0,
    since: 0,
    section: null,
    leader: null,
    ask: {},
    last: {},
    roll: dice(seed),
  };
}

export function askOrder(show, order) {
  if ([...order].sort().join() !== [...PARTS].sort().join()) throw Error(`not an order: ${order}`);
  show.ask.order = [...order];
}

export const wanted = show => show.ask.order ?? show.order; // the order as it will be after the bar line
export const askFront = (show, part) => askOrder(show, [part, ...wanted(show).filter(p => p !== part)]);
export function askMove(show, part, by) {
  const order = [...wanted(show)];
  const from = order.indexOf(part);
  const to = Math.min(3, Math.max(0, from + by));
  order.splice(from, 1);
  order.splice(to, 0, part);
  askOrder(show, order);
}

export const askLastLap = (show, on) => {
  show.ask.up = on ? 2 : 0;
};

export const askSection = show => {
  show.ask.section = true;
};

export function askSong(show, id) {
  if (!show.songs[id]) throw Error(`no such song: ${id}`);
  show.ask.song = id;
}

// A wrecked van goes quiet at once; back on the road, it joins in at the next bar line.
export function wreck(show, part) {
  show.out.add(part);
  delete show.ask[part];
}

export const mend = (show, part) => {
  if (show.out.has(part)) show.ask[part] = true;
};

const MOST = 4; // the section changes at most once in this many bars
const leading = show => show.order.find(p => !show.out.has(p)) ?? null;

// Go over the next bar line: grant what was asked, and return everything that sounds until the one after.
export function nextBar(show) {
  const { ask } = show;
  const was = show.leader;
  show.ask = {};
  show.bar++;
  for (const part of PARTS) if (ask[part]) show.out.delete(part);
  if (ask.order) show.order = ask.order;
  if (ask.up !== undefined) show.up = ask.up;
  show.leader = leading(show);
  if (show.leader && was && show.leader !== was) show.jump = true; // a new leader wants the lead
  const enter = form => {
    show.form = form;
    show.at = 0;
    show.since = 0;
    show.jump = false;
  };
  show.at++;
  show.since++;
  if (ask.song) {
    show.id = ask.song;
    enter(0);
  }
  const song = show.songs[show.id];
  const length = () => song.sections[song.form[show.form]].bars;
  if (show.section === null) enter(0);
  else if (!ask.song && ask.section) enter((show.form + 1) % song.form.length);
  else if (!ask.song && show.jump && show.since >= MOST) enter(song.form.indexOf('lead'));
  else if (show.at >= length()) enter((show.form + 1) % song.form.length);
  show.section = song.form[show.form];
  const seconds = 240 / song.bpm;
  return {
    bar: show.bar,
    song: show.id,
    section: show.section,
    at: show.at,
    of: length(),
    order: [...show.order],
    out: [...show.out],
    leader: show.leader,
    up: show.up,
    seconds,
    events: fillBar(show, song, seconds),
  };
}

function fillBar(show, song, seconds) {
  const { steps } = song;
  const step = seconds / steps;
  const part = song.sections[show.section];
  const i = show.at;
  const { leader, up } = show;
  const events = [];
  const lead = show.section === 'lead';
  const line = (who, voice, text, shift = 0) => {
    for (const n of parseBar(text, steps)) {
      const takes = voice === 'rhythm' ? 2 : 1; // the rhythm guitar is played twice, for left and right
      events.push({
        ...n,
        part: who,
        voice,
        notes: n.notes.map(k => k + up + shift),
        long: n.long * step,
        step: n.at,
        takes: Array.from({ length: takes }, (_, take) => ({
          at: Math.max(0, n.at * step + drift(show, who) + take * 0.007),
          force: touch(show, `${who}${voice}${take}`, n.hard ? 1 : 0.86),
        })),
      });
    }
  };
  const at = lines => lines[i % lines.length];
  const solo = lead ? leader : null;
  const stabs = solo === 'drums' ? part.stabs : part;
  if (!show.out.has('guitar')) line('guitar', 'rhythm', at(stabs.guitar));
  if (!show.out.has('bass')) line('bass', solo === 'bass' ? 'solo' : 'bass', at(solo === 'bass' ? part.solos.bass : stabs.bass));
  if (!show.out.has('keys')) line('keys', solo === 'keys' ? 'solo' : 'keys', at(solo === 'keys' ? part.solos.keys : stabs.keys));
  if (solo === 'guitar') line('guitar', 'solo', at(part.solos.guitar));
  // In verse and chorus whoever leads has the tune, each in its own range.
  if (!lead && leader && leader !== 'drums') line(leader, 'solo', at(part.tune), leader === 'bass' ? -24 : 0);
  if (!show.out.has('drums')) {
    const end = i === part.bars - 1;
    const name = solo === 'drums' ? at(part.solos.drums) : end ? 'fill' : at(leader === 'drums' ? part.busy : part.drums);
    const hits = parseDrums(song.kit[name], steps);
    if (i === 0) {
      if (!hits.some(h => h.at === 0 && h.drum === 'crash')) hits.unshift({ at: 0, drum: 'crash', force: 1 });
    }
    if (up) {
      // the last lap: the hats play twice as many
      const hats = hits.filter(h => h.drum === 'hat').map(h => h.at);
      for (let s = 0; s < steps; s++) if (hats.length && !hats.includes(s)) hits.push({ at: s, drum: 'hat', force: 0.45 });
    }
    for (const h of hits)
      events.push({
        part: 'drums',
        voice: h.drum,
        step: h.at,
        takes: [
          { at: Math.max(0, h.at * step + drift(show, 'drums') + (h.drum === 'snare' ? 0.004 : 0)), force: touch(show, h.drum, h.force) },
        ],
      });
  }
  return events.sort((a, b) => a.takes[0].at - b.takes[0].at);
}

// ---- Is a riff somebody else's? Compared by the steps between its notes and by its rhythm, so key and speed don't matter.
export const shape = notes => notes.slice(1).map((n, i) => ({ up: n.note - notes[i].note, gap: n.at - notes[i].at }));
export function alike(own, famous) {
  const a = shape(own);
  const b = shape(famous);
  let best = { share: 0, run: 0 };
  // The longest run with the same steps up and down and the same rhythm (at any speed), counted in notes.
  // Runs that hardly move, such as one note over and over, belong to everybody and don't count.
  for (let i = 0; i < a.length; i++)
    for (let j = 0; j < b.length; j++) {
      const pace = a[i].gap / b[j].gap;
      let n = 0;
      const moves = [];
      while (i + n < a.length && j + n < b.length && a[i + n].up === b[j + n].up && Math.abs(a[i + n].gap / b[j + n].gap - pace) < 0.01) {
        if (a[i + n].up) moves.push(a[i + n].up);
        n++;
      }
      if (new Set(moves).size >= 2 && n + 1 > best.run) best = { run: n + 1, share: (n + 1) / famous.length };
    }
  // And the notes alone, whatever the rhythm.
  let tune = 0;
  for (let i = 0; i < a.length; i++)
    for (let j = 0; j < b.length; j++) {
      let n = 0;
      const moves = [];
      while (i + n < a.length && j + n < b.length && a[i + n].up === b[j + n].up) {
        if (a[i + n].up) moves.push(a[i + n].up);
        n++;
      }
      if (new Set(moves).size >= 2) tune = Math.max(tune, n + 1);
    }
  return { ...best, tune };
}
