async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  for (let i = 0; i < 100 && !window.T; i++) await wait(100);
  // Between the finish and the page: what is seen after a race won, one lost, a broken van, and the last race of the tour.
  const out = {};
  const errs = [];
  const until = async (f, s = 20) => {
    for (let i = 0; i < s * 33 && !f(); i++) await wait(30);
    return !!f();
  };
  addEventListener('error', e => errs.push(e.message));
  const key = (k, c = k) => {
    for (const type of ['keydown', 'keyup'])
      (document.activeElement ?? window).dispatchEvent(new KeyboardEvent(type, { key: k, code: c, bubbles: true, cancelable: true }));
  };
  const shown = () => !!document.querySelector('.screen.show');
  // A race to its end, with the rivals so many metres further back.
  const race = async (back, wrecks = 0) => {
    T.go();
    await until(() => T.state === 'playing');
    for (const r of T.race.racers) if (!r.human) r.way -= back;
    T.auto({});
    T.ahead(1e9);
    T.me.wrecks = wrecks;
    await until(() => T.state === 'ending');
  };
  T.comfort.motion = 'full'; // a script before this one left it on less
  T.setup.mode = 'race';
  T.openPage('home');
  await race(999);
  out.won = T.ended.sort === 'won' && T.ended.who === T.me && !shown();
  key(' ', 'Space');
  await wait(100);
  out.notAtOnce = T.state === 'ending';
  await until(() => T.since > 0.7);
  key(' ', 'Space');
  out.skipped = (await until(() => T.state === 'won', 1)) && shown() && T.since < 2.5;
  await race(-999);
  out.lost = T.ended.sort === 'lost' && T.ended.who === T.race.racers[T.race.over.order[0]] && T.ended.who !== T.me;
  out.page = await until(() => T.state === 'won', 8);
  await race(-999, 1);
  out.broken = T.ended.sort === 'broken' && T.ended.who === T.me;
  await until(() => T.state === 'won', 8);
  T.nearlyWon();
  T.openPage('season');
  await race(999);
  out.concert = T.ended.sort === 'concert' && T.race.racers.every(r => r.van.vx === 0 && !r.down);
  out.plays = await until(() => T.heard, 4);
  out.concertPage = (await until(() => T.state === 'won', 10)) && T.since > 4;
  await wait(300);
  key(' ', 'Space');
  out.onwards = (await until(() => T.state === 'title', 5)) && T.ended.sort === null;
  return JSON.stringify({ ok: !errs.length && Object.values(out).every(Boolean), failed: Object.keys(out).filter(k => !out[k]), errs });
}
