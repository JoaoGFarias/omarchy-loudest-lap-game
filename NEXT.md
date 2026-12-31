# Where this stands

**2026-12-31, branch `step-3`.** `main` still holds the last version that was checked in a browser: one van against its ghost, with the sound test. This branch goes further, but **its page has never been opened in a browser**. It builds, and the rules pass their tests with full coverage. Look at the page first.

## Done here
- Wall is the only guitar. The guitar choice and the sound test are gone.
- `race.js` runs one to four vans. `arms.js`: eight weapons, charges, harm, wrecks. `rival.js`: four drivers with habits, and "close racing". `cue.js`: the song follows the order of the vans.
- Five vans (`motor.js`). Pull, top speed and grip differ from the plan so that no van is over 6% faster than another. The Stopgap is best on no track.
- `things.js`: belts, crust, arms, blades, glass, sprinklers, gusts, woofers, money, holes, and what the last lap changes. `tracks.js`: all 20 roads (`PLANNED`), driven by bots. Only those marked `ready` are in the game.
- Page, unchecked: `game.js`, `looks.js` (vans, shots, camera), `dials.js`, `menu.js` (the title as a list). New words in all six languages.

## Next
1. Open the page. Run `npm run browser`: the scripts in `test-browser/` were changed for the new title but not run. Check the look in dark, light and one nearly monochrome theme. Then merge into `main`.
2. Balance. In a last look at 80 races Osk won 18%, the others 24 to 31%. The weapons have not been compared with each other yet.
3. `scene.js` doesn't draw the things on the road yet, apart from soft and slick ground. On Low Water and Plughole that includes the soft ground of the last lap, which is in the rules but not seen.
4. Scenery, names, descriptions and songs for the other 18 tracks and four stops. They borrow the two songs for now.
5. Season, garage, saving, captions and announcer, guests, story lines. Then two to four players (`seats` in `game.js` is ready for more than one, drawing and input are not), Tug, packs.
6. Mutation run for `things.js`, `arms.js`, `race.js`, `rival.js`, `road.js`, `cue.js`. Then the audit, `RIFFS.md` and the screenshot, which still describe `main`.

Tools: `node scripts/contest.mjs [races] [nerve] [track]` for races of four, `node scripts/vans.mjs` for the vans, `node scripts/laps.mjs` for all sorts of drivers.
