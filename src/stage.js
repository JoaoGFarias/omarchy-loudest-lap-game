// ---- The band at work: tuning up, feeding it bar by bar, and what sounds now. The same for the race and the sound test. ----
const DARK = PALETTE.mode === 'dark', clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const TINT = { guitar: 'red', bass: 'blue', drums: 'yellow', keys: 'green' }, AHEAD = 0.25, DECIDE = 0.12, RING = 2.6;
const pots = kitchen(48000), beat = { guitar: 0, bass: 0, drums: 0, keys: 0 };
let hall = null, quietAt = 0, show_ = null, crew = null, nextAt = 0, bars = [], heard = null, loud = null, seenTo = 0, tone = GUITARS.includes(saved.get('guitar', '')) ? saved.get('guitar', '') : 'crunch', lates = 0, ending = 0;

function openStage(song, seed) { show_ = openShow(SONGS, song, { seed }); heard = null; ending = 0; nextAt = 0; bars = []; crew?.stop(); }
function herald(text, seconds = 1.6) { $('herald').textContent = text; $('herald').className = 'show'; clearTimeout(herald.timer); herald.timer = setTimeout(() => { $('herald').className = ''; }, seconds * 1000); }

// Fed once per picture: a bar is settled a tenth of a second before its line, and notes go out just before they sound.
// on: whether it plays now. wait: seconds until the first bar, for a countdown. news: what to do when the bar line changes something.
function feed(dt, on, wait = 0, news = () => {}) {
  for (const part of PARTS) beat[part] *= Math.exp(-dt * 9);
  if (pots.done < 1) { pots.step(Math.max(5, dt * 300)); put_('tuning', say('tuningUp', { n: Math.floor(pots.done * 100) })); return; }
  put_('tuning', say('tuned'));
  if (!crew) {
    if (!on) return;
    // The music has an audio context of its own: it may answer a little later than the clicks of the menus, and in return it doesn't stutter on a busy computer.
    try { hall ??= new AudioContext({ latencyHint: 'playback' }); } catch { put_('tuning', say('noSound')); return; }
    crew = createBand(hall, pots.pantry, { guitar: tone }); loud = null; log('info', 'band', { rate: hall.sampleRate, delay: hall.baseLatency });
  }
  const audible = (on || ending > 0) && !_muted, now = hall.currentTime;
  if (audible !== loud) { loud = audible; crew.volume.gain.cancelScheduledValues(now); crew.volume.gain.setTargetAtTime(audible ? 1 : 0, now, 0.03); }
  if (!on) {                                                        // a paused band costs nothing; a finished one rings out first
    if (ending > now) { crew.pump(now + AHEAD); return; }
    ending = 0; if (nextAt) { crew.stop(); nextAt = 0; bars = []; quietAt = now + 0.25; } if (quietAt && now > quietAt) { quietAt = 0; hall.suspend(); } return;
  }
  if (hall.state !== 'running') { hall.resume(); return; }
  if (nextAt < now - 0.2) nextAt = now + Math.max(0.15, wait);       // the start, or after a long stall
  while (!ending && nextAt < now + DECIDE) { const last = show_.done, next = nextBar(show_), bar = last ? closing(next) : next; crew.play(bar, nextAt); bars.push({ bar, t: nextAt }); nextAt += bar.seconds; if (last) ending = nextAt + RING - bar.seconds; }
  const late = crew.pump(now + AHEAD); if (late) { lates += late; log('warn', 'late notes', late); }
  while (bars.length > 1 && bars[1].t <= now) bars.shift();
  if (bars[0] && bars[0].t <= now) {
    if (heard !== bars[0].bar) { const was = heard; heard = bars[0].bar; news(was); }
    for (const e of heard.events) { const at = bars[0].t + e.takes[0].at; if (at > seenTo && at <= now && !show_.out.has(e.part)) beat[e.part] = Math.max(beat[e.part], e.takes[0].force); }
  }
  seenTo = now;
}
const testNews = was => { paint(); if (['song', 'section', 'leader', 'up'].some(k => heard[k] !== was?.[k])) tell(standing()); };
