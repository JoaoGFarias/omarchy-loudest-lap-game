# Loudest Lap: the sound test

A four-piece rock band made in code. The order of the players is the order of a race: whoever is in front has the lead, whoever is silenced drops out, and on the last lap the song goes up a tone. Two songs, three guitar sounds, no sample files. The race itself comes later.

Open `index.html` in a browser (it needs `three.min.js` one folder up) and press Space. Every key is under `?`.

| Key | Does |
| --- | --- |
| 1 2 3 4 | Guitar, bass, drums or keys to the front |
| 5 6 7 8 | Silence one of them, or bring it back |
| Arrows | Choose a player, move it ahead or behind |
| T, G, C, L | Other song, next guitar sound, next section, last lap |

`npm run build` puts `src/` together into `index.html`. `npm test` checks the song logic and the calculated sounds. `node scripts/measure.mjs` writes WAV files, pictures and a table of measurements to `listen/`. `RIFFS.md` says how the riffs were compared with known ones.

It makes no network requests. Built with Claude Code.

Licensed under the [MIT licence](LICENSE). The frame around the game (menus, input, loop) grew out of Omarchy's game template, also under the MIT licence, with its own notice in `LICENSE-omarchy`.
