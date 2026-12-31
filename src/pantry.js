// Which worked-out sound an event needs, in which order to work them out, and who can already play. A band that starts
// up: drums and bass first, and the guitar joins at a bar line once it has all its sounds for that bar. No page in here.
import { openShow, nextBar } from './song.js';

// Strings are made for every second semitone: [lowest, highest] of each kind. In between, the nearest one is played faster.
const MADE = { bass: [26, 58], mute: [40, 64], lead: [62, 90], ring: [40, 68] };
const string_ = (kind, note, take) => {
  const [low, high] = MADE[kind];
  const near = Math.min(high, Math.max(low, note - (note % 2)));
  return { name: `${kind}${near}.${take}`, off: note - near };
};

// The sound for one note of an event, and how many semitones higher it has to be played. note null: a dead stroke.
export function soundFor(e, note, take = 0) {
  if (e.part === 'bass') return string_('bass', note, 0);
  if (note === null) return { name: `dead.${take}`, off: 0 };
  if (e.kind === 'mute') return string_('mute', note, take);
  return e.voice === 'solo' || note > 69 ? string_('lead', note, 0) : string_('ring', note, take);
}

export const notesOf = e => (e.kind === 'dead' && e.part === 'guitar' ? [null] : e.notes);
// Every sound an event can't do without. Keys are made of oscillators and need none.
export function needs(e) {
  if (e.part === 'drums') return [`${e.voice}.0`];
  if (e.part === 'keys') return [];
  return notesOf(e).map(note => soundFor(e, note).name);
}

export const BASICS = ['room.0', 'room.1', 'cab bass', 'cab wall'];
// Names of sounds, sorted by when a song first wants them: the room, drums and bass, the guitar, second takes, the rest.
export function inOrder(names, songs, id) {
  const show = openShow(songs, id);
  const song = songs[id];
  const bars = song.form.reduce((sum, s) => sum + song.sections[s].bars, 0);
  const low = new Set();
  const high = new Set();
  // Stryker disable EqualityOperator: one bar more is the first one again, whose sounds are in already
  for (let i = 0; i < bars; i++)
    for (const e of nextBar(show).events) for (const name of needs(e)) (e.part === 'guitar' ? high : low).add(name);
  // Stryker restore EqualityOperator
  const first = [...BASICS, ...low, ...high];
  const again = new Set(first.map(n => n.split('.')[0]));
  const rank = name => {
    const k = first.indexOf(name);
    return k >= 0 ? k : first.length + (again.has(name.split('.')[0]) ? 0 : 1);
  };
  return [...names].sort((a, b) => rank(a) - rank(b));
}

// A bar without the voices that still lack a sound for it.
export function playable(bar, pantry) {
  const voice = e => `${e.part} ${e.voice}`;
  const lacking = new Set(bar.events.filter(e => needs(e).some(name => !pantry.has(name))).map(voice));
  return { ...bar, events: bar.events.filter(e => !lacking.has(voice(e))) };
}
