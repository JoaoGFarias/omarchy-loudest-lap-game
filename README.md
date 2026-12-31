# Loudest Lap

A rock band's van races round the floor of an emptied reservoir, and the band plays along. So far: one van, two tracks, four laps, and the ghost of your own best lap. Rivals and weapons come later.

Open `index.html` in a browser (it needs `three.min.js` one folder up) and press Space. Every key is under `?`.

| Hand | Does |
| --- | --- |
| Arrows or WASD, steering by turning | Gas, brake, left, right |
| Arrows or WASD, steering by pointing | The way to go on the screen; pull back to brake |
| Mouse | Click, and the van follows the pointer; the right button slides |
| Gamepad | Stick steers, A gas, X brake, B slide, Y back on the road |
| Space or Shift | Slide (handbrake) |
| R | Back on the road |

The options have an automatic throttle, race speeds from 60 to 100% (each keeps its own best laps), and the ghost on or off.

**The band.** Four parts made in code, no sample files. Ahead of your ghost your guitar leads; behind it the keys do. Off the road your part falls silent. A new lap brings a new section, and the last one goes up a tone. The sound test (`T` on the title) plays both songs with three guitar sounds; the one chosen there plays in the race.

**Tracks** are lines of letters in `src/tracks.js`, such as `s4 r s2 r s2 r u2 s d2 l s3 l s2 l s2`: `s` straight, `l r` tight bends, `L R` wide ones, `u d` up and down, `j` gap, `b` bump, `n w` narrow and wide. Gates, distances, the racing line and the check that the road closes all follow from the letters.

**Working on it.** `npm run build` puts `src/` together into `index.html`. `npm test` checks the rules and sends drivers of six sorts round every track. `node scripts/laps.mjs` prints how they did. `npm run browser` plays the page. The rules (`road`, `motor`, `walls`, `steer`, `ghost`, `race`, `rival`, `cue`, `song`) know nothing of the page or of drawing. `RIFFS.md` says how the riffs were compared with known ones. The texts in five of the six languages were translated by a machine: corrections are welcome.

It makes no network requests. Built with Claude Code.

Licensed under the [MIT licence](LICENSE). The frame around the game (menus, input, loop) grew out of Omarchy's game template, also under the MIT licence, with its own notice in `LICENSE-omarchy`.
