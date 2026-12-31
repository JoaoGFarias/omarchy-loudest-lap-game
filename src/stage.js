// ---- The band at work: tuning up, feeding it bar by bar, and what sounds now. ----
const DARK = PALETTE.mode === 'dark';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const TINT = { guitar: 'red', bass: 'blue', drums: 'yellow', keys: 'green' };
const AHEAD = 0.25;
const DECIDE = 0.12;
const RING = 2.6;
const PATIENCE = 2500;
// The band's sounds are made for 48,000 samples a second, and a reverb takes no other rate than its context's: so the context is asked for that, whatever the loudspeakers use.
const cellar = openCellar(NAME);
const pots = kitchen(48000, (name, samples) => cellar.keep(name, samples));
const beat = { guitar: 0, bass: 0, drums: 0, keys: 0 };
let hall = null;
let quietAt = 0;
let show_ = null;
let crew = null;
let nextAt = 0;
let bars = [];
let heard = null;
let loud = null;
let seenTo = 0;
let lates = 0;
let ending = 0;

function openStage(song, seed) {
  pots.want(names => inOrder(names, SONGS, song));
  show_ = openShow(SONGS, song, { seed });
  heard = null;
  ending = 0;
  nextAt = 0;
  bars = [];
  crew?.stop();
}

function herald(text, seconds = 1.6) {
  $('herald').textContent = text;
  $('herald').className = 'show';
  clearTimeout(herald.timer);
  herald.timer = setTimeout(() => {
    $('herald').className = '';
  }, seconds * 1000);
}

// Fed once per picture: a bar is settled a tenth of a second before its line, and notes go out just before they sound.
// on: whether it plays now. wait: seconds until the first bar, for a countdown. news: what to do when the bar line changes something.
function feed(dt, on, wait = 0, news = () => {}) {
  for (const part of PARTS) beat[part] *= Math.exp(-dt * 9);
  // Sounds kept from the last visit are waited for, but not for long. What is missing is worked out, a little in each picture.
  if (cellar.stock) {
    const kept = cellar.stock;
    cellar.stock = null;
    pots.stock(kept);
    for (const [name, buffer] of pots.pantry) if (!kept.has(name)) cellar.keep(name, buffer.getChannelData(0));
  }
  if (pots.done < 1 && (cellar.state !== 'opening' || performance.now() > PATIENCE)) pots.step(Math.max(5, dt * 300));
  put_('tuning', pots.done < 1 ? say('tuningUp', { n: Math.floor(pots.done * 100) }) : say('tuned'));
  if (!BASICS.every(name => pots.pantry.has(name))) return;
  if (!crew) {
    if (!on) return;
    // The music has an audio context of its own: it may answer a little later than the clicks of the menus, and in return it doesn't stutter on a busy computer.
    try {
      hall ??= new AudioContext({ latencyHint: 'playback', sampleRate: 48000 });
    } catch {
      put_('tuning', say('noSound'));
      return;
    }
    crew = createBand(hall, pots.pantry);
    loud = null;
    log('info', 'band', { rate: hall.sampleRate, delay: hall.baseLatency });
  }
  const audible = (on || ending > 0) && !_muted;
  const now = hall.currentTime;
  if (audible !== loud) {
    loud = audible;
    crew.volume.gain.cancelScheduledValues(now);
    crew.volume.gain.setTargetAtTime(audible ? 1 : 0, now, 0.03);
  }
  if (!on) {
    // a paused band costs nothing; a finished one rings out first
    if (ending > now) {
      crew.pump(now + AHEAD);
      return;
    }
    ending = 0;
    if (nextAt) {
      crew.stop();
      nextAt = 0;
      bars = [];
      quietAt = now + 0.25;
    }
    if (quietAt && now > quietAt) {
      quietAt = 0;
      hall.suspend();
    }
    return;
  }
  if (hall.state !== 'running') {
    hall.resume();
    return;
  }
  if (nextAt < now - 0.2) nextAt = now + Math.max(0.15, wait); // the start, or after a long stall
  while (!ending && nextAt < now + DECIDE) {
    const last = show_.done;
    const next = nextBar(show_);
    const bar = playable(last ? closing(next) : next, pots.pantry);
    crew.play(bar, nextAt);
    bars.push({ bar, t: nextAt });
    nextAt += bar.seconds;
    if (last) ending = nextAt + RING - bar.seconds;
  }
  const late = crew.pump(now + AHEAD);
  if (late) {
    lates += late;
    log('warn', 'late notes', late);
  }
  while (bars.length > 1 && bars[1].t <= now) bars.shift();
  if (bars[0] && bars[0].t <= now) {
    if (heard !== bars[0].bar) {
      const was = heard;
      heard = bars[0].bar;
      news(was);
    }
    for (const e of heard.events) {
      const at = bars[0].t + e.takes[0].at;
      if (at > seenTo && at <= now && !show_.out.has(e.part)) beat[e.part] = Math.max(beat[e.part], e.takes[0].force);
    }
  }
  seenTo = now;
}
