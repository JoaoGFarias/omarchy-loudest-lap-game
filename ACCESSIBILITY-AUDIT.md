# Accessibility audit: Loudest Lap

This is a job for a person. You do not need to know the game or its code. Work through the steps, tick the list at the end, and report what you find.

## The game

A race seen from above. Four vans of one rock band race for four laps, with loudspeakers as weapons, while the band plays. Whoever is in front leads the song. There are twenty tracks. **The tour** is a series of twenty-five races with prize money and a garage. **Against the band** is a single race, and **Alone against the clock** has no rivals: a pale ghost shows your own best lap. The race moves in real time.

You steer in one of two ways. **Turn**: left and right turn the van. **Point**: you hold the way it should go on the screen.

The band follows the race. When a van gives up, its instrument falls silent until it is back.

## Install and start

Needs Omarchy. Install it with `omarchy games vibes install https://github.com/lantern-row-games/omarchy-loudest-lap-game.git`. It then appears in Game Vibes as **Loudest Lap**, or starts with `omarchy games vibes launch loudest-lap`.

- **Options:** press **O** on the title or pause screen. There you set **Steering** (Turn, Point), **Throttle** (By hand, Automatic), **Driving help** (On, Off), **Race speed** (60 to 100%), **Ghost** (On, Off), **Language**, **Movement** (As the system says, Less, Full), **Glow** (On, Off; only shown with a dark theme), **Sound** and **Log**. **Esc** goes back. Changing the language reloads the game. Changing the race speed from the pause screen starts the race anew.
- **Log:** Options, then **Log**, then **Show** or **Save as a file** (normally in Downloads).
- If a letter key opens something belonging to Game Vibes itself, the keyboard is not inside the game. Note it, then click once in the game.

| Key | Does |
| --- | --- |
| ↑ ↓ on the title | Go through the list |
| ← → on the title | Change what is chosen there |
| F G H, or J K L | Fire: front, rear, boost |
| Space / Enter | Start, continue |
| Arrows / WASD | Turn: throttle, brake, left, right. Point: the way to go on the screen, pull back to brake |
| Space / Shift | Slide, with the handbrake |
| R / Backspace | Back on the road |
| I | Read out track, lap, time, best lap, speed and gap |
| Esc / P | Pause |
| N | Start again, while paused (no confirmation). At the end: the other track |
| T | Back to the title, while paused or at the end |
| ? | Help |
| M | Sound on or off |
| Q | Back to Game Vibes, while paused |

Gamepad (Xbox names): stick steers, A or right trigger = throttle, X or left trigger = brake, B = slide, right bumper = front, left bumper = rear, Y = boost, right stick pressed = back on the road, Back/Select = help, Start = pause. On the title, pause, end and options screens the stick or cross goes from button to button, A presses and B goes back.

Mouse: click to start, then the van follows the pointer. A pointer near the van brakes. The right button slides.

## What to test with

- **Screen reader:** Orca. Install with `omarchy pkg add orca`. Close all Chromium windows, then start the game with accessibility on: `chromium --force-renderer-accessibility --app="$(omarchy games vibes launch --url loudest-lap)"`, and run `orca`. **Orca+A** (Orca key: Insert, or Caps Lock in the laptop layout) switches browse and focus mode; try focus mode if keys do not reach the game.
- **Keyboard only:** do not touch the mouse.
- **A physical gamepad.** Write down its model.
- **200% zoom:** Ctrl and + until the browser says 200%.
- **Reduced motion:** Options, Movement, Less. Also once with Movement "As the system says" and Chromium started with `--force-prefers-reduced-motion`.
- **Themes:** a dark one (`omarchy theme set "Tokyo Night"`), a light one (`"Catppuccin Latte"`), and near-monochrome ones (`"Vantablack"` and `"White"`). Close and reopen the game after each change. Set your own theme back afterwards.

## Steps

**1. Screen reader: title screen**
- **Do:** With Orca on, open the game. Then Tab through the screen.
- **Expect:** A dialog named "Loudest Lap" is announced. You can learn the goal and how to start. Tab reaches each line of the list (the tour, the kind of race, the track, the driver, the van, the weapons, the rivals) with what is chosen there, then "Press Space to begin" and "Options O". Note which text Orca does not read on its own.

**2. Screen reader: choosing, help and options**
- **Do:** Press the arrow keys. Press ?, then any key. Press O and go through every row, then Esc.
- **Expect:** Each track is spoken with its description and best lap, and each steering with how it works. The controls can be read and closed. Every option row says its name, each button its label and whether it is pressed, and focus returns to the screen you came from.

**3. Screen reader: racing**
- **Do:** Start a race with the throttle on Automatic and Driving help on. Press I several times. Finish the race or let it run.
- **Expect:** "Get ready", "Go!", each lap's time, a new best lap, "Last lap! One tone up.", "Off the road" and "Wrong way" are spoken. I says track, lap, time, best lap, speed and the gap to the ghost when there is one. The end screen is announced with its title, the race time and the fastest lap.
- **Note:** Bends are **not** announced. Say plainly whether any lap can be driven by ear. We expect it cannot.

**4. Screen reader: the tour and the garage**
- **Do:** Open "The tour" on the title. Listen to the story and go through the list. Drive the first race, or let it run. Then open the garage and buy an engine part.
- **Expect:** The story is read when the page opens. After the race the prize money is spoken. In the garage every line says what it is, its price, and how many steps you have. Buying is confirmed, and too little money is said plainly.

**5. Screen reader: pause and focus order**
- **Do:** During a race press Esc. Tab through. Then Space.
- **Expect:** "PAUSED" is announced. Order: continue, "Start again N", "Options O", "Back to the title T", back to Game Vibes. Nothing behind the pause screen can be reached. Space continues and does not start a slide.

**6. A whole race with the keyboard only**
- **Do:** From Game Vibes, without the mouse, choose Low Water, race four laps by turning, then again by pointing. Pause, change an option, start again with N, and leave with Q.
- **Expect:** Every action works. You can always see which button has focus. Focus lands in the game without a click.
- **Also try:** one hand only, with the throttle on Automatic. Note whether pointing diagonally needs two keys at once too often.

**7. A whole race with a gamepad only, and one with the mouse only**
- **Do:** Same as step 6 with only the gamepad, then only the mouse.
- **Expect:** Everything can be reached. No physical gamepad has been tried. With the mouse, note whether holding the pointer near the van to brake is easy to find and to do, and whether the right button (slide) is ever needed.

**8. Driving help and speeds**
- **Do:** Race with Driving help On and Off, and at 60% and 100%.
- **Expect:** With help you touch the rails clearly less often. It never feels as if the van drives itself, and never as if it refuses to turn. At 60% there is clearly more time to react, and the music stays at its own speed. Each speed keeps its own best lap.

**9. Contrast**
- **Do:** In each of the four themes, look at the title, a race at each of the five stops, pause, help, options, the end screen, the tour and the garage. Zoom in on screenshots and measure with a colour picker and a contrast checker.
- **Expect:** Text at least 4.5:1 (large text 3:1). Button outlines and the focus ring at least 3:1. The van, its ring, the rails and the edge of the road are easy to tell from the ground. The small map and the pale ghost can be made out. The road, the ground and the signs are drawn in 3D and are not adjusted by the text colour code.

**10. Information by colour alone**
- **Do:** Repeat in Vantablack and White. Look at the gap to the ghost, soft ground on the road, the arrows before bends, and the light and dark parts of the small map.
- **Expect:** The gap has a plus or minus sign besides its colour. Everything else can be found by shape, place, brightness or words.

**11. Flashing and movement**
- **Do:** With Movement set to Full, drive into rails and take the jump on Low Water. Then repeat with Movement Less.
- **Expect:** Full: nothing flashes more than three times a second. The camera never turns, but it glides ahead of the van and shakes a little on hard knocks. Less: no shake, and the title no longer shows a moving van. Say whether the moving road alone still makes you unwell.

**12. Sound-only cues, and too much sound**
- **Do:** Press M and race. Then race with sound, with headphones.
- **Expect:** Muted, nothing needed is lost: check the start (four lamps and "Go!"), knocks, the last lap, and who leads the song (written at top right). With sound, the engine and tyres stay under the music. Sound is on or off for everything together: say whether you miss separate volumes.

**13. Time limits**
- **Do:** Switch to another window during a race and come back.
- **Expect:** The game pauses when you look away. There is no time limit. Note messages that go too fast to read (about 1 to 3 seconds).

**14. Text size and 200% zoom**
- **Do:** At 200% zoom, and again in a small window (640 × 360), go through all screens and race.
- **Expect:** No text is cut off, overlapped or off screen, and every button can be reached and seen. The van and the next bend stay visible.

**15. Languages**
- **Do:** In Options choose in turn English, Português, Español, Français, Deutsch and 简体中文. In each, look at title, race, pause, help, options, end, tour and garage. With Orca on, listen to one screen in each language.
- **Expect:** No English left behind (the game's and the songs' names stay as they are), no `{ }`, `undefined` or `NaN`, no cut-off text. Chinese shows real characters, not empty boxes, and lines break sensibly. Orca uses a fitting voice. A native speaker should judge the wording.

## Checklist

- [ ] 1. Title screen with screen reader
- [ ] 2. Tracks, steering, help, options with screen reader
- [ ] 3. Racing with screen reader
- [ ] 4. Tour and garage with screen reader
- [ ] 5. Pause and focus order
- [ ] 6. Whole race, keyboard only, both steerings
- [ ] 7. Whole race, gamepad only and mouse only
- [ ] 8. Driving help and speeds
- [ ] 9. Contrast in all themes
- [ ] 10. No information by colour alone
- [ ] 11. Flashing, shake and movement, both settings
- [ ] 12. No sound-only cues, and loudness
- [ ] 13. Looking away, and short messages
- [ ] 14. 200% zoom and text size
- [ ] 15. All six languages

## What is already covered, and what is not

**Automated checks** (`npm test`, `npm run browser`): every language has every text with the same gaps; language choice, contrast adjustment of page text colours, batching of screen reader lines and gamepad-to-key mapping have unit tests. Drivers without hands, from careful to very clumsy, get round both tracks in both steerings, and the driving help more than halves how often the clumsy ones hit a rail. A headless browser starts and drives by keyboard, by a pretend gamepad and through a whole race by mouse, checks that a gamepad reaches every button, and goes through the screens in all six languages. A small window (640 × 360) has only been looked at in pictures.

**Never tested by a person:** no run with a real screen reader, no physical gamepad, no measurement of contrast or flashing on the drawn picture, no native-speaker review (the translations were made by AI).

**Known gaps:**
- The race can't be followed without sight: bends, rails and the ghost are pictures only.
- One sound switch for everything: no separate volumes for music, engine and signals.
- Keys can't be changed.
- N on the pause screen starts again without asking.

## How to report a finding

One finding per issue, or one comment each on this issue:

- **Step:** number from above
- **Steps to reproduce:** what you did, starting from opening the game
- **Expected:**
- **Actual:** (screenshot or short recording if it helps)
- **Severity:** *blocker*: someone using that method or setting cannot start, race or finish, or flashing could harm someone. *major*: they can race, but miss information needed to do well or need help or a workaround. *minor*: awkward or cosmetic.
- **Setup:** theme, language, zoom, Orca or gamepad model
- **Log:** Options, Log, Save as a file, and attach it. Read it first; it should hold no personal details.
