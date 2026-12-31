async () => { const wait = ms => new Promise(r => setTimeout(r, ms)); for (let i = 0; i < 100 && !window.T; i++) await wait(100);
  const out = {}, errs = [], $ = id => document.getElementById(id), key = (k, c = k) => { for (const type of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { key: k, code: c, bubbles: true })); };
  const until = async (f, s = 20) => { for (let i = 0; i < s * 33 && !f(); i++) await wait(30); return !!f(); }; addEventListener('error', e => errs.push(e.message));
  $('to-sound').click(); out.started = await until(() => T.state === 'playing' && T.mode === 'sound'); out.tuned = await until(() => T.pots.done === 1, 90); out.plays = await until(() => T.heard);
  // An order change waits for the bar line.
  const bar = T.heard.bar; key('4', 'Digit4'); await until(() => T.show.ask.order || T.heard.bar > bar); out.waits = T.heard.bar > bar || T.heard.leader === 'guitar'; out.keysLead = await until(() => T.heard.leader === 'keys');
  // Silence is at once; coming back waits.
  key('7', 'Digit7'); out.quiet = await until(() => T.show.out.has('drums')); await wait(150); out.gone = T.crew.part.drums.cut.gain.value < 0.05; key('7', 'Digit7'); out.back = await until(() => !T.show.out.has('drums') && T.crew.part.drums.cut.gain.value > 0.95);
  key('l'); out.up = await until(() => T.heard.up === 2); key('c'); const was = T.heard.section; out.section = await until(() => T.heard.section !== was || T.heard.at === 0);
  for (const name of ['wall', 'saw', 'crunch']) { key('g'); out[name] = await until(() => T.crew.guitar === name); await wait(300); }
  key('t'); out.song = await until(() => T.heard.song === 'depot'); $('band').querySelectorAll('button')[4].click(); out.button = await until(() => T.heard.leader === 'bass');
  // How long pictures and the feeding take while it plays.
  const gaps = []; let last = performance.now(); await new Promise(done => { const f = now => { gaps.push(now - last); last = now; gaps.length < 300 ? requestAnimationFrame(f) : done(); }; requestAnimationFrame(f); }); gaps.sort((a, b) => a - b);
  key('Escape', 'Escape'); out.paused = await until(() => T.state === 'paused'); await wait(300); out.silent = T.crew.volume.gain.value < 0.05; key('Escape', 'Escape'); out.resumed = await until(() => T.state === 'playing' && T.crew.volume.gain.value > 0.9);
  const stats = T.audio.playbackStats; key('Escape', 'Escape'); await until(() => T.state === 'paused'); $('to-title').click(); out.backToRace = await until(() => T.state === 'title' && T.mode === 'race'); return JSON.stringify({ ok: !errs.length && Object.values(out).every(Boolean), out, errs, late: T.late, gapMedian: +gaps[150].toFixed(1), gap99: +gaps[296].toFixed(1), worst: +gaps[299].toFixed(1), fallback: stats && { events: stats.fallbackFramesEvents ?? stats.underrunEvents, seconds: stats.fallbackFramesDuration ?? stats.underrunDuration, total: stats.totalFramesDuration ?? stats.totalDuration } }); }
