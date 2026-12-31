# Whose riffs are these?

**2026-12-30.** All riffs, tunes and solos in `src/songs.js` were written for this game, note by note as text, without a model song. The chord sequences are common ones.

`node scripts/riffs.mjs` compares every guitar, bass, tune and lead line with 42 well-known rock riffs (`testlib/famous.js`). It ignores key and speed. A run counts only if the pitch moves in at least two different ways; one note repeated belongs to everybody.

- Longest run with the same notes **and** rhythm: 5 notes. The test fails at 6, or at a whole riff.
- Longest run with the same notes in another rhythm: 7.
- Changed because of this: the first bar of the lead section in "Paid in Exposure" had 6 notes in common with "Ace of Spades", all but one on the same pitch. Its last note is now D, not G.
- 2026-12-31, "Read the Small Print" and "One More, Then Home": one bar of the bass solo in the first shared 6 notes and their rhythm with "Highway Star", and was written anew.

**What this doesn't show.** The famous riffs were written down from memory, so some have mistakes, and 42 is a small number. Somebody who knows rock must listen before a release. The song titles and "Loudest Lap" have not been searched as trademarks.
