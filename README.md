# Loudest Lap

A race for [Omarchy](https://omarchy.org) Game Vibes: a rock band races itself through twenty tracks, and whoever drives in front leads the song.

![The van on Plughole, just ahead of its own best lap](screenshot.png)

- A tour of twenty-five races at five stops, with prize money, a garage, guest drivers and a story. Or one race on any track, or alone against the ghost of your own best lap.
- Twenty tracks, each with one idea of its own: salt that breaks, arms that sweep in time with the song, glass, wind, loudspeakers that push. The last lap always changes something.
- Five vans, eight weapons, four drivers with habits.
- Two ways to steer: turn the van left and right, or point where it should go on the screen.
- The band follows the race. Whoever is in front leads, a wrecked van plays nothing until it is back, and the last lap goes up a tone.
- Every sound is worked out in code. On the first visit drums and bass start, and the guitar joins as soon as it is ready. Later visits find the sounds kept in the browser.

**[Play in the browser](https://lantern-row-games.github.io/loudest-lap/)**, with nothing to install. It needs a keyboard, a mouse or a gamepad.

## Install

```bash
omarchy games vibes install https://github.com/lantern-row-games/omarchy-loudest-lap-game.git
```

The [walkthrough](docs/WALKTHROUGH.md) has every track, van and weapon. [STORY.md](docs/STORY.md) tells the story to its end, and [TECHNICAL.md](docs/TECHNICAL.md) how it is built.

## Play

| Key | What it does |
| --- | --- |
| Arrows or WASD | Turning: throttle, brake, left, right. Pointing: the way to go on the screen; pull back to brake |
| Space or Shift | Slide, with the handbrake |
| R | Back on the road |
| I | Read out where things stand |
| N | Start again, when paused. At the end: the other track |
| F G H, or J K L | Fire: front, rear, boost |
| T | Back to the title, when paused or at the end |
| O | Options, when paused or on the title |
| ? | All keys |
| Esc or P | Pause and resume |
| M | Sound on or off |

Every key and every gamepad button can be changed, in the options (`O`) under Controls: two keys and one button for each action. If something else already had the key, the two swap. Button names follow the gamepad: PlayStation, Xbox, Nintendo, or numbers for any other. `Esc` always pauses.

On the title, up and down go through the list, left and right change what is chosen there.

With a gamepad, the stick steers, A is the throttle, X brakes, B slides, RB, LB and Y fire front, rear and boost, pressing the right stick puts the van back on the road, and Start pauses. On the title, pause, end and options screens the stick or the cross goes from button to button, A presses and B goes back.

With the mouse, click to start and the van follows the pointer. Hold the pointer near the van to brake. The left button fires ahead, the middle one boosts, the right one slides.

## The tracks

Five stops with four tracks each: the drain of a reservoir, a salt works, hills with wind turbines, glasshouses at night, and a transmitter on a hill. Any of them can be driven at any time outside the tour.

A lap takes 15 to 20 seconds. Each track and each race speed keeps its own best lap.

## For everyone

- Driving help, on at first: it takes some of the steering out when you turn away from the road, adds some when you steer back, and lets go of the throttle when the van is far too fast for a bend. It never steers by itself. Turn it off in the options (O).
- Race speeds from 60 to 100%, and a throttle that holds itself.
- English, Portuguese, Spanish, French, German and Chinese (Simplified). It follows your system, or choose in the options. The translations were made by an AI and no native speaker has checked them yet, so corrections are welcome.
- Playable by keyboard alone, with a gamepad, or with a mouse. Laps, gaps and results are also there for screen readers, though this has been checked only by automated tests so far, and the race itself can't be followed by ear.
- Options for less movement and no glow. Less movement is the default if your system asks for it. Text colours are adjusted where a theme would make them hard to read.
- If something goes wrong, the options have a log to look at or save. It stays on your computer, and leaves out file paths.

## Working on it

Change the parts in `src/`, then run `npm run build` to put them together into `index.html`. There is nothing to install.

- `npm test` runs the unit tests, sends drivers of six sorts round every track, and checks that `index.html` is up to date.
- `npm run coverage` holds the rules, the drivers and the songs to 100% coverage. `npm run mutation` changes the rules in thousands of small ways and names every change the tests don't notice (a change that matters only to a number exactly on a limit, such as `<` for `<=` between metres, is counted apart).
- `npm run browser` plays in a headless browser. `node scripts/laps.mjs` prints how each sort of driver did, with and without help.
- Tracks are lines of letters in `src/tracks.js`, explained at the top of `src/road.js`. Gates, distances, the racing line and the check that a road closes all follow from the letters.
- `RIFFS.md` says how the riffs were made and compared with known ones.
- All texts are in `src/words.js` and `src/shared/words.js`, one block for each language.

## Notes

It makes no network requests. Built with Claude Code.

Help is welcome, also without writing code: see [CONTRIBUTING.md](CONTRIBUTING.md).

Licensed under the [MIT licence](LICENSE). The frame around the game (menus, input, loop) grew out of Omarchy's game template, also under the MIT licence, with its own notice in `LICENSE-omarchy`.
