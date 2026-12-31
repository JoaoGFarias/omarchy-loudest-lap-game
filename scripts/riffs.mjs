// Compares every line of our songs with well-known riffs: node scripts/riffs.mjs
import { SONGS } from '../src/songs.js';
import { parseBar, alike } from '../src/song.js';
import { FAMOUS } from '../testlib/famous.js';
export function likeness() {
  const rows = [];
  for (const [id, song] of Object.entries(SONGS))
    for (const [name, s] of Object.entries(song.sections)) {
      const lines = {
        guitar: s.guitar,
        bass: s.bass,
        tune: s.tune,
        ...Object.fromEntries(['guitar', 'keys', 'bass'].map(p => [`lead ${p}`, s.solos?.[p]])),
      };
      for (const [part, bars] of Object.entries(lines)) {
        if (!bars) continue;
        const notes = bars.flatMap((bar, i) =>
          parseBar(bar, song.steps)
            .filter(n => n.notes.length)
            .map(n => ({
              note: part.startsWith('lead') || part === 'tune' ? Math.max(...n.notes) : n.notes[0],
              at: n.at + i * song.steps,
            })),
        );
        // Without the muted strokes too: those in between hide the tune of a riff.
        const open = bars.flatMap((bar, i) =>
          parseBar(bar, song.steps)
            .filter(n => n.notes.length && n.kind !== 'mute')
            .map(n => ({ note: n.notes[0], at: n.at + i * song.steps })),
        );
        for (const [famous, theirs] of Object.entries(FAMOUS))
          for (const own of [notes, open]) {
            const r = alike(own, theirs);
            rows.push({
              song: id,
              section: name,
              part,
              famous,
              'same notes and rhythm': r.run,
              share: r.share,
              'same notes': r.tune,
              of: theirs.length,
            });
          }
      }
    }
  return rows;
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const rows = likeness();
  console.log(`${Object.keys(FAMOUS).length} riffs, ${rows.length} comparisons`);
  for (const by of ['same notes and rhythm', 'same notes']) {
    console.log(`\nMost alike by ${by}`);
    console.table(rows.sort((a, b) => b[by] - a[by] || b.share - a.share).slice(0, 8));
  }
}
