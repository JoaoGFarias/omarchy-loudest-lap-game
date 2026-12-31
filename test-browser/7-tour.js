async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  for (let i = 0; i < 100 && !window.T; i++) await wait(100);
  // The tour: a race for prize money, something bought for it, the next race, and all of it still there afterwards.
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
  const kept = () => JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => k.endsWith(':season'))) ?? 'null');
  const row = id => document.querySelector(`[data-id=${id}] [data-part=main]`);
  localStorage.removeItem(`omarchy-game:${T.name}:season`);
  row('season').click();
  await wait(150);
  out.page = T.menu.page === 'season' && $('tale').textContent.length > 60 && !!row('garage');
  out.first = $('menu').textContent.includes(T.words.t_plughole);
  $('begin').click();
  out.starts = await until(() => T.state === 'playing' && T.race.racers.length === 4);
  T.end();
  out.over = await until(() => T.state === 'won');
  const one = kept();
  out.pays = one.money > 4000 && one.places[0][0] !== null;
  out.says = /\d/.test($('over').textContent) && !/undefined|\{/.test($('over').textContent);
  await wait(600);
  key(' ', 'Space');
  out.back = await until(() => T.state === 'title' && T.menu.page === 'season', 5);
  out.next = $('menu').textContent.includes(T.words.t_spillway);
  row('garage').click();
  await wait(150);
  out.garage = T.menu.page === 'garage';
  const engine = [...document.querySelectorAll('[data-part=main]')][0];
  engine.click();
  await wait(150);
  out.bought = kept().parts.engine === 1 && kept().money === one.money - 3000;
  if (Object.values(out).some(v => !v))
    return JSON.stringify({ ok: false, failed: Object.keys(out).filter(k => !out[k]), errs, state: T.state, page: T.menu.page });
  key('Escape');
  await wait(150);
  out.toTour = T.menu.page === 'season';
  key('Escape');
  await wait(150);
  out.toHome = T.menu.page === 'home';
  return JSON.stringify({ ok: !errs.length && Object.values(out).every(Boolean), failed: Object.keys(out).filter(k => !out[k]), errs });
};
