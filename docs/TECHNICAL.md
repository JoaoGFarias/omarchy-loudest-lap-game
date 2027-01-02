# How it is built

`npm run build` puts the parts named in `src/page.html` together into one `index.html`, without `import` and `export`. The page loads only `three.min.js`, from the folder above. All names share one scope, and the build fails if two parts use the same one.

## The parts

| File | What it does |
| --- | --- |
| `src/tracks.js` | The five stops and twenty roads, as lines of letters, and what lies on them |
| `src/road.js` | Turns the letters into pieces, distances, the racing line. The letters are explained at its top |
| `src/things.js` | What stands and moves on a road, tile by tile |
| `src/shared/motor.js` | How cars crash. The same in every game that has cars: this one hands it what is different, and never changes the file itself |
| `src/motor.js`, `walls.js`, `steer.js`, `help.js` | How a van drives, hits, is steered, and is helped |
| `src/arms.js` | The weapons |
| `src/race.js` | A race of one to four vans, 120 steps a second. `tick` leaves what happened in `events` |
| `src/plan.js`, `rival.js` | How fast a road can be driven, and the rivals. They use the same inputs as a player |
| `src/season.js` | The tour: prizes, points, garage, guests, saving |
| `src/song.js`, `songs.js`, `cue.js` | Reads the songs, the four songs as text, and which part of a song plays when |
| `src/dsp.js`, `band.js`, `cellar.js`, `pantry.js` | The instruments, worked out in code, and kept in the browser |
| `src/scene.js`, `stops.js`, `roadside.js`, `looks.js`, `dials.js` | The picture |
| `src/game.js`, `menu.js` | The race on the page, and the lists on the title |
| `src/ending.js` | The last moment between the finish and the page with the places: the winner, a broken van, the last concert |
| `src/words.js`, `src/shared/` | All texts in six languages, and what all these games share |

The rules draw nothing and roll seeded dice, so the same inputs give the same race.

## Add a track

One line in `src/tracks.js`: a name, a song, the road, and its things. Add its words (`t_…`, `a_…`) in six languages. The tests then check that the road closes, that drivers of six sorts get round it, that no lap is too long or too short, and that the last lap changes something. A new kind of thing also needs a rule in `things.js` and a picture in `roadside.js`.

## Add a song

A song in `src/songs.js` is text: bars of notes for guitar, bass, keys and drums, in sections of eight bars. `node scripts/riffs.mjs` compares it with the openings of well-known songs, and a test fails if one is too close. [RIFFS.md](../RIFFS.md) says what that shows and what it doesn't.

## Tests

- `npm test`: unit tests, races on every track, and whole races of four recorded to the last digit (`test/whole.json`). After a change that is meant to change how a race goes, look at a race, then run `node testlib/whole.mjs` and `FIGURES=write node --test --test-isolation=none`.
- `npm run coverage`: 100% of lines, branches and functions of the rules.
- `npm run mutation`: changes the rules in small ways and names each change that no test notices. Results are in `mutation-results.json`. The files under `mutationLimits` in `package.json` compare measured numbers; there, `<` instead of `<=` makes a difference only for a van exactly on the limit. When no test notices such a change, it is counted apart, under `limits`, not as unnoticed.
- `npm run browser`: plays in a headless browser. It needs `playwright-cli`.
- `node scripts/contest.mjs [races] [nerve] [track]` lets the rivals race each other, `vans.mjs` compares the vans, `laps.mjs` the ways to drive.
- `node scripts/levels.mjs [tours]` drives whole tours on every level with three players of the game's own, who are programs and not people. In January 2027, four or five tours each: on Easy a beginner comes first in 29 % of the races and last in 9 %; on Normal a beginner comes first in 14 % and last in 8 %, a middling player first in 35 % and a good one in 64 %; on Hard a good one comes first in 4 % and last in 54 %, step for step as in 1.0.0. To try a level: `node scripts/levels.mjs 3 '{"nerve":1}'`, on top of Normal.
- The rivals' speed follows the gap to the player (`follow` in `SKILL`, `easeFor` in `src/rival.js`). On Normal a rival far ahead goes down to half its speed. The option "Close racing" turns it off. Easy and Hard have what every level had in 1.0.0: at most 12 % slower and 5 % faster, and not on the last lap. Driving alone, where the best laps come from, has no rivals.

## Saved on your computer

`season` holds the tour, `lap-…` the best lap and its ghost for each track and speed, and the browser's database the finished sounds. Nothing is sent anywhere.

What nobody has tried yet: a real screen reader, a real gamepad, a trained ear for the mix, and a reader for each language.
