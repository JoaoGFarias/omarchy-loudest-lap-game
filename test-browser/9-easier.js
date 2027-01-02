async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  for (let i = 0; i < 100 && !window.T; i++) await wait(100);
  // Easier rivals: offered after two last places in a row, taken with one key, and not offered again in a tour where they were refused.
  const out = {};
  const errs = [];
  const $ = id => document.getElementById(id);
  const until = async (f, s = 20) => {
    for (let i = 0; i < s * 33 && !f(); i++) await wait(30);
    return !!f();
  };
  addEventListener('error', e => errs.push(e.message));
  const key = (k, c = k) => {
    for (const type of ['keydown', 'keyup'])
      (document.activeElement ?? window).dispatchEvent(new KeyboardEvent(type, { key: k, code: c, bubbles: true, cancelable: true }));
  };
  const offered = () => !$('offer').hidden && $('easier').offsetHeight > 0;
  const kept = () => JSON.parse(localStorage.getItem(`omarchy-game:${T.name}:setup`) ?? '{}').level;
  // A race that ends with the player last, or first, up to the page with the places.
  const race = async (back = -999) => {
    T.go();
    await until(() => T.state === 'playing');
    for (const r of T.race.racers) if (!r.human) r.way -= back;
    T.auto({});
    T.ahead(1e9);
    await until(() => T.state === 'won' || T.state === 'over');
    await wait(300);
  };
  T.comfort.motion = 'less';
  T.setup.mode = 'race';
  T.setup.level = 'hard';
  T.openPage('home');
  await race();
  out.notAfterOne = !offered();
  await race();
  out.afterTwo = offered() && $('over-detail').textContent.includes(T.words.easierSays);
  out.notByItself = T.setup.level === 'hard';
  key('e', 'KeyE');
  await wait(200);
  out.taken = T.setup.level === 'normal' && kept() === 'normal' && !offered() && $('over-detail').textContent.includes(T.words.normal);
  out.staysOnThePage = T.state === 'won' && document.activeElement === $('again');
  await race();
  await race(999);
  await race();
  out.inARowOnly = !offered();
  // In the tour: refused by going on, and then never again in it; a new tour asks again.
  T.nearlyWon();
  T.tour.lasts = 0;
  T.openPage('season');
  await race();
  await race();
  out.inTheTour = offered();
  $('again').click();
  await until(() => T.state === 'title', 5);
  out.refused = T.tour.lasts === -1 && T.setup.level === 'normal';
  await race();
  await race();
  out.notAgain = !offered();
  T.tour.lasts = 1;
  await race();
  $('easier').click();
  await wait(200);
  out.byMouse = T.setup.level === 'easy' && !offered() && T.tour.lasts === 0;
  await race();
  await race();
  out.notOnEasy = !offered();
  return JSON.stringify({ ok: !errs.length && Object.values(out).every(Boolean), failed: Object.keys(out).filter(k => !out[k]), errs });
}
