async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  for (let i = 0; i < 100 && !window.T; i++) await wait(100);
  const out = {};
  const errs = [];
  const $ = id => document.getElementById(id);
  const send = (type, k, c) =>
    (document.activeElement ?? window).dispatchEvent(new KeyboardEvent(type, { key: k, code: c, bubbles: true, cancelable: true }));
  const key = async (k, c) => {
    send('keydown', k, c);
    await frames(3);
    send('keyup', k, c);
    await frames(2);
  };
  const frames = async n => {
    for (; n; n--) await new Promise(r => requestAnimationFrame(r));
  };
  const until = async (f, s = 20) => {
    for (let i = 0; i < s * 33 && !f(); i++) await wait(30);
    return !!f();
  };
  addEventListener('error', e => errs.push(e.message));
  // The title: arrows choose the track and the steering; a van goes round behind it.
  const down = () => key('ArrowDown', 'ArrowDown');
  const right = () => key('ArrowRight', 'ArrowRight');
  await down();
  await down();
  await right();
  out.trial = T.setup.mode === 'trial';
  await down();
  const track = T.setup.track;
  await right();
  out.otherTrack = T.setup.track !== track;
  await key('ArrowLeft', 'ArrowLeft');
  out.trackBack = T.setup.track === track;
  document.activeElement.blur();
  out.demo = await until(() => T.me.way > 5);
  // By keys: nothing before the start, then gas, then a turn to the right.
  await key(' ', 'Space');
  out.started = await until(() => T.state === 'playing' && T.me.way < 0);
  send('keydown', 'ArrowUp', 'ArrowUp');
  await frames(5);
  out.waits = T.race.count <= 0 || T.me.van.vx === 0;
  out.goes = await until(() => T.race.count <= 0 && T.me.van.vx > 8);
  const angle = T.me.van.angle;
  send('keydown', 'd', 'KeyD');
  out.turns = await until(() => T.me.van.angle > angle + 0.2, 5);
  send('keyup', 'd', 'KeyD');
  send('keyup', 'ArrowUp', 'ArrowUp');
  const at = T.me.at.piece.n;
  await key('r', 'KeyR');
  out.rescue = T.me.at.piece.n <= at && Math.abs(T.me.van.angle) < 0.4;
  await key('Escape', 'Escape');
  out.paused = T.state === 'paused';
  const x = T.me.van.x;
  await wait(200);
  out.still = T.me.van.x === x;
  await key('n', 'KeyN');
  out.again = T.state === 'playing' && T.me.way < 0;
  await key('Escape', 'Escape');
  await key('t', 'KeyT');
  out.toTitle = T.state === 'title';
  // By mouse: the van goes to the pointer.
  $('begin').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
  out.mouse = await until(() => T.wheel === 'mouse' && T.race.count <= 0);
  T.renderer.domElement.dispatchEvent(new PointerEvent('pointermove', { clientX: innerWidth * 0.95, clientY: innerHeight * 0.9 }));
  out.follows = await until(() => T.me.van.vx > 6);
  // A driver takes over for the race: the band comes in, the last lap rises, the best lap is kept with its ghost.
  T.auto({ late: 0.05 });
  out.band = await until(() => T.heard, 90);
  T.ahead(T.race.road.length * 3 - 5);
  out.last = await until(() => T.show.up === 2 || T.show.ask.up === 2);
  out.ghost = await until(() => $('gap').textContent !== '');
  out.up = await until(() => T.heard.up === 2);
  T.ahead(T.race.road.length * 4 - 15);
  out.over = await until(() => T.state === 'won', 40);
  out.says = /\d:\d\d\.\d\d/.test($('over-detail').textContent);
  const saved_ = Object.keys(localStorage).filter(k => k.includes(':lap-'));
  out.kept = saved_.length === 1 && JSON.parse(localStorage.getItem(saved_[0])).list.length > 500;
  await key('t', 'KeyT');
  out.shown = /\d:\d\d\.\d\d/.test(document.querySelector('[data-id=track] [data-part=main]').getAttribute('aria-label'));
  // Against the band: weapons by key, a race to the end with four places in the list.
  T.free();
  T.setup.mode = 'race';
  T.refresh();
  T.openPage('home');
  $('begin').click();
  out.four = await until(() => T.state === 'playing' && T.race.racers.length === 4 && T.race.count <= 0);
  await key('f', 'KeyF');
  out.fires = await until(() => T.me.arms.front.left < 3, 5);
  await key('g', 'KeyG');
  out.lays = await until(() => T.me.arms.rear.left < 3, 5);
  out.order = document.querySelectorAll('#order li').length === 4;
  T.end();
  out.places = (await until(() => T.state === 'won')) && document.querySelectorAll('#over-list li').length === 4;
  return JSON.stringify({
    ok: !errs.length && Object.values(out).every(Boolean),
    failed: Object.keys(out).filter(k => !out[k]),
    errs,
    late: T.late,
  });
};
