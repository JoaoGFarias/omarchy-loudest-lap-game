async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  for (let i = 0; i < 100 && !window.T; i++) await wait(100);
  // A whole race with the mouse alone: the pointer runs ahead of the van along the middle of the road, as a hand would lead it.
  const out = {};
  const errs = [];
  const $ = id => document.getElementById(id);
  const until = async (f, s = 20) => {
    for (let i = 0; i < s * 33 && !f(); i++) await wait(30);
    return !!f();
  };
  const canvas = T.renderer.domElement;
  addEventListener('error', e => errs.push(e.message));
  const click = e => {
    const r = e.getBoundingClientRect();
    const at = { bubbles: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
    e.dispatchEvent(new PointerEvent('pointerdown', at));
    e.dispatchEvent(new PointerEvent('pointerup', at));
    e.dispatchEvent(new MouseEvent('click', { ...at, detail: 1 }));
  };
  const point = (x, y) => canvas.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, bubbles: true }));
  const lead = metres => {
    const p = T.spot(T.race.road, T.me.at.s + metres);
    const v = T.camera.position
      .clone()
      .set(p.x, T.me.van.y + 0.5, p.z)
      .project(T.camera);
    point(((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight);
  };
  let knocks = 0;
  let back = 0;
  const seen = T.onEvent(e => {
    if (e.what === 'knock') knocks++;
    if (e.what === 'back') back++;
  });
  T.setup.mode = 'trial';
  T.refresh();
  click($('begin'));
  out.started = await until(() => T.state === 'playing');
  out.mouse = T.wheel === 'mouse';
  out.early =
    (await until(() => T.heard?.events.some(e => e.part === 'drums') && T.heard.events.some(e => e.part === 'bass'), 60)) && T.me.lap === 0;
  const from = performance.now();
  let guitar = null;
  while (T.state === 'playing' && performance.now() - from < 400000) {
    lead(13);
    if (guitar === null && T.heard?.events.some(e => e.part === 'guitar')) guitar = T.me.lap;
    await new Promise(requestAnimationFrame);
  }
  seen();
  out.over = await until(() => T.state === 'won');
  out.laps = T.me.times.length === 4;
  out.stillMouse = T.wheel === 'mouse';
  out.quick = Math.max(...T.me.times) < 30;
  out.clean = knocks < 12 && back === 0;
  out.guitar = guitar === 0;
  // The buttons at the end, by mouse; and the sounds of this visit lie ready for the next.
  click($('again'));
  out.again = await until(() => T.state === 'playing' && T.race.count > 0);
  out.tuned = await until(() => T.pots.done === 1, 120);
  const next = T.openCellar(T.name);
  await until(() => next.state !== 'opening');
  out.kept = next.state === 'none' || next.stock.size === T.pots.pantry.size;
  return JSON.stringify({
    ok: !errs.length && Object.values(out).every(Boolean),
    failed: Object.keys(out).filter(k => !out[k]),
    errs,
    knocks,
    back,
    guitar,
    store: next.state,
    times: T.me.times.length ? T.me.times : undefined,
    late: T.late,
  });
}
