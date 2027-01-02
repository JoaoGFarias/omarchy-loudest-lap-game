// ---- The race on screen: who sits where, their hands, the steps, and what every event sounds and looks like. ----
const TICKS = 1 / 120;
const HOLD = 1.5; // seconds from the finish to the last moment, which ending.js shows
const SPEEDS = [60, 70, 80, 90, 100];
const STYLES = ['turn', 'point'];
const TRACK_IDS = TRACKS.map(t => t.id);
const picked = (key, among, first) => {
  const v = saved.get(key, first);
  return among.includes(v) ? v : first;
};

let style = picked('style', STYLES, 'turn');
let tempo = picked('tempo', SPEEDS, 100);
let autoGas = saved.get('autoGas', false) === true;
let showGhost = saved.get('showGhost', true) !== false;
let help = saved.get('help', true) !== false;
let closeRace = saved.get('closeRace', true) !== false;
// What is to be driven next: see menu.js. mode: 'race' against the band, or 'trial' alone against a ghost.
const setup = (() => {
  const s = saved.get('setup', {});
  const of = (key, among, first) => (among.includes(s[key]) ? s[key] : first);
  return {
    mode: of('mode', ['race', 'trial'], 'race'),
    track: of('track', TRACK_IDS, TRACK_IDS[0]),
    driver: of('driver', Object.keys(DRIVERS), 'marla'),
    van: of('van', Object.keys(VANS), 'stopgap'),
    front: of('front', KINDS.front, LOAD.front),
    rear: of('rear', KINDS.rear, LOAD.rear),
    boost: of('boost', KINDS.boost, LOAD.boost),
    level: levelFor(s.level, saved.get('season', null) !== null),
  };
})();
let race;
let round;
let drivers = [];
let seats = [];
let vans = [];
let ghost_;
let rings = [];
let rideNoise = null;
let left = 0;
let done = 0;
let hinted = '';
let gapAt = -1;
let tickBy = 0;
const ROADS = new Map();
const trackOf = id => TRACKS.find(t => t.id === id);
const roadOf = id => {
  if (!ROADS.has(id)) ROADS.set(id, buildRoad(trackOf(id)));
  return ROADS.get(id);
};

const lapKey = () => `lap-${round.track}-${markOf(trackOf(round.track))}-${tempo}`;
const bestKey = () => `best-${round.track}-${tempo}`;
const formatLap = s => formatScore(s * 1000);
const keptFor = id => {
  const lap = saved.get(`lap-${id}-${markOf(trackOf(id))}-${tempo}`, null);
  return sound_(lap) ? lap : null;
};

const bestLine = lap => (lap ? say('bestLap', { time: formatLap(lap.time) }) : say('noBest'));
const isMe = i => seats.find(s => s.i === i);
const me = () => seats[0].me;
const nameOf = r => (r.name === 'guest' ? round.guest : DRIVERS[r.name]).called;

function build() {
  buildGlow(0.42, 0.78);
  materials();
  readyVans();
  buildDust();
  buildArms();
  ghost_ = ghostView();
  scene.add(ghost_);
  camera.fov = 25;
  camera.near = 5;
  camera.far = 420;
  camera.updateProjectionMatrix();
  scene.fog.near = 130;
  scene.fog.far = 260;
  Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 190 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.12;
  sun.shadow.mapSize.set(2048, 2048);
  scene.add(sun.target);
  $('begin').onclick = event => {
    hold(event);
    press();
  };
  $('again').onclick = event => {
    hold(event);
    onwards();
  };
  $('restart').onclick = () => startRound();
  $('easier').onclick = takeEasier;
  $('other').onclick = () => {
    passEasier();
    stepTrack(1);
    go();
  };
  $('to-title').onclick = $('to-title-too').onclick = toTitle;
  round = preview();
  buildMenu();
}

const hold = event => {
  wheel0 = event.detail ? 'mouse' : wheel0 === 'mouse' ? 'keys' : wheel0;
};

let wheel0 = 'keys';
const rival = (name, level = setup.level) => {
  const [kind, front, rear, boost] = HABITS[name];
  return { name, part: DRIVERS[name].part, kind, load: { front, rear, boost }, how: { ...SKILL[level], ways: DRIVERS[name].ways } };
};

const myself = () => ({
  name: setup.driver,
  part: DRIVERS[setup.driver].part,
  kind: setup.van,
  load: { front: setup.front, rear: setup.rear, boost: setup.boost },
  human: true,
});

// A round as data: { mode, track, laps, field }, with whoever is human in the order of the seats.
const alone = () => ({ mode: 'trial', track: setup.track, laps: LAPS, field: [{ name: 'marla', part: 'guitar', human: true }] });
const single = () => ({
  mode: 'race',
  track: setup.track,
  laps: LAPS,
  field: [
    ...Object.keys(DRIVERS)
      .filter(n => n !== setup.driver)
      .map(n => rival(n)),
    myself(),
  ],
});

// A race of the tour: one's own van with its parts, and rivals who have bought some too.
function tourRound() {
  const { track, changed, guest } = raceAt(leg.stop, leg.n);
  const parts = rivalParts(leg.stop);
  const out = guest && (guest.instead === setup.driver ? Object.keys(DRIVERS).find(n => n !== setup.driver) : guest.instead);
  const charges = Object.fromEntries(SLOTS.map(s => [s, CHARGES + RIVALS[leg.stop]]));
  const field = Object.keys(DRIVERS)
    .filter(n => n !== setup.driver)
    .map(n => {
      const r = rival(n);
      if (n === out) Object.assign(r, { name: 'guest', kind: guest.kind, how: { ...r.how, ways: guest.ways } });
      return { ...r, tune: tuned(r.kind, parts), charges };
    });
  return {
    mode: 'season',
    track,
    laps: LAPS,
    changed,
    guest,
    ...leg,
    field: [...field, { ...myself(), kind: tour.van, tune: tuned(tour.van, tour.parts), charges: tour.charges }],
  };
}

const preview = () => (menu.page !== 'home' ? tourRound() : setup.mode === 'trial' ? alone() : single());
const go = () => {
  round = preview();
  if (!FIXED_SEED) saved.set('setup', setup);
  startRound();
};

function toTitle() {
  passEasier();
  round = preview();
  reset();
  show('title');
  openPage(menu.page);
}

function resized() {
  fitPixels();
  for (const s of seats) s.eye = null;
  if (race) layDials();
}

function reset() {
  const track = trackOf(round.track);
  const lap = round.mode === 'trial' ? keptFor(round.track) : null;
  const pulse = ((120 / SONGS[track.song].bpm) * tempo) / 100;
  const seed = FIXED_SEED ? 1 : Math.floor(Math.random() * 1e6);
  if (place_?.id !== round.track) {
    buildPlace(track, roadOf(round.track));
    place_.id = round.track;
    drawMap();
  }
  race = newRace(roadOf(round.track), {
    laps: round.laps,
    ghost: lap,
    pulse,
    field: round.field,
    arms: round.mode !== 'trial',
    changed: !!round.changed,
  });
  race.turn = seed;
  drivers = race.racers.map((r, i) => newDriver(race.road, r.van, { ...SKILL.normal, seed: seed + i, ...round.field[i].how }));
  const looks_ = JSON.stringify(race.racers.map(r => [r.van.kind, r.part]));
  if (vans.looks !== looks_) {
    for (const model of vans) {
      scene.remove(model);
      model.traverse(o => {
        if (o.isMesh && !Object.values(SHAPES).includes(o.geometry) && o.geometry !== WHEEL && o.geometry !== HUB) o.geometry.dispose();
      });
    }
    vans = race.racers.map(r => {
      const model = vanView(new THREE.Color(PALETTE[TINT[r.part]]), r.van.kind, r.part);
      model.add((model.tag = tagView(r.part)));
      scene.add(model);
      return model;
    });
    vans.looks = looks_;
  }
  for (const model of vans) Object.assign(model, { tip: 0, lean: 0, press: 0, pushed: 0, slid: 0, scrape: 0 });
  seats = race.racers.filter(r => r.human).map((r, n) => ({ n, i: r.i, me: r, wheel: n ? 'keys' : wheel0, eye: null, right: false }));
  best = lap ? Math.round(lap.time * 1000) : null;
  score = 0;
  openStage(track.song, seed);
  left = 0;
  done = 0;
  clearEnd();
  hinted = '';
  gapAt = -1;
  put_('gap', '');
  put_('leads', '');
  clearDust();
  clearArms();
  layDials();
}

// ---- Hands on the wheel. Whoever acted last holds it: keys, mouse or gamepad.
const held = () => ({
  across: (isHeld('right') ? 1 : 0) - (isHeld('left') ? 1 : 0),
  down: (isHeld('down') ? 1 : 0) - (isHeld('up') ? 1 : 0),
});

const tilt = p => {
  const [x, y] = p.axes;
  const d = Math.hypot(x, y);
  return d > 0.22 ? { x, y, d } : null;
};

function stick() {
  try {
    for (const p of navigator.getGamepads()) if (p?.connected) return tilt(p);
  } catch {}
  return null;
}

function steerBy(seat, { across, down, s, gas, hand }) {
  if (style === 'point') {
    const point = s ? pointOf(s.x, s.y) : pointOf(across, down);
    return point === null ? { gas: gas || (autoGas ? 1 : 0), steer: 0, hand } : { point, gas, hand };
  }
  if (s) return { gas, steer: clamp((Math.sign(s.x) * Math.max(0, Math.abs(s.x) - 0.18)) / 0.72, -1, 1), hand };
  return { gas: clamp(gas - down, -1, 1), steer: across, hand };
}

function hands(seat) {
  const { across, down } = held();
  const hand = isHeld('hand');
  const pad = stick();
  const gas = (isHeld('gas') ? 1 : 0) - (isHeld('brake') ? 1 : 0);
  const { van } = seat.me;
  const fires = { front: isHeld('front') || (seat.wheel === 'mouse' && seat.shot > 0), rear: isHeld('rear'), boost: isHeld('boost') };
  if (pad) seat.wheel = 'pad';
  else if (across || down) seat.wheel = seat.wheel === 'pad' && gas ? 'pad' : 'keys';
  else if (wasClicked(0) || wasClicked(2)) seat.wheel = 'mouse';
  if (seat.wheel === 'mouse') {
    const at = pickPlane(van.y + 0.5);
    const dx = at ? at.x - van.x : 0;
    const dz = at ? at.z - van.z : 0;
    if (wasClicked(0)) seat.shot = 0.05;
    seat.shot = Math.max(0, (seat.shot ?? 0) - 1 / 120);
    if (wasClicked(1)) fires.boost = true;
    fires.rear ||= isHeld('hand');
    if (Math.hypot(dx, dz) < 4.5) return { gas: speedOf(van) > 2 ? -1 : 0, steer: 0, hand: hands.right, ...fires };
    return { point: Math.atan2(dz, dx), gas, hand: hands.right, ...fires };
  }
  return { ...steerBy(seat, { across, down, s: pad, gas, hand }), ...fires };
}

renderer.domElement.addEventListener('pointerdown', event => {
  if (event.button === 2) hands.right = true;
  if (event.button === 1) event.preventDefault();
});

addEventListener('pointerup', event => {
  if (event.button === 2) hands.right = false;
});

hands.right = false;
let handsOf = hands; // the tests put a driver without hands in here

function update(dt) {
  if (wasPressed('info')) urge(whereItStands());
  if (wasPressed('rescue') && seats.length === 1 && running(race) && !me().down && me().done === null) rescue(race, me());
  const wish = race.racers.map(r => {
    const seat = isMe(r.i);
    return seat && r.done === null ? handsOf(seat) : null;
  });
  left += (dt * tempo) / 100;
  while (left >= TICKS) {
    left -= TICKS;
    stepRace(wish);
  }
  if (race.over && (done += dt) > HOLD) finishRace();
}

// One step of the rules, with a driver for whoever has no hands (or is through).
function stepRace(wish) {
  if (closeRace && race.racers.length > 1)
    for (const r of race.racers) if (!r.human) drivers[r.i].ease = easeFor(race, r, round.field[r.i].how.follow, race.turn);
  tick(
    race,
    race.racers.map(r => wish?.[r.i] ?? think(drivers[r.i], r, TICKS, race)),
    TICKS,
    race.racers.map(r => (r.human && wish?.[r.i] ? { auto: autoGas, help } : {})),
  );
  conduct(show_, race);
  for (const e of race.events.splice(0)) happen(e);
}

const byNow = () => {
  const by = race.over ? null : gap(me());
  const n = by === null ? 0 : Math.round(Math.abs(by) * 10) / 10;
  return n ? say(by > 0 ? 'gapBehind' : 'gapAhead', { n }) : '';
};

const placeText = (n, of) => say('placeOf', { n, of });
const whereItStands = () => {
  const racer = me();
  return sentences(
    [
      race.racers.length > 1 ? placeText(placeOf(race, racer) + 1, race.racers.length) : '',
      say('raceStands', {
        track: say(`t_${round.track}`),
        n: Math.min(race.laps, racer.lap + 1),
        of: race.laps,
        time: formatLap(racer.lapTime),
        best: bestLine(racer.record),
        speed: Math.round(speedOf(racer.van) * 3.6),
      }),
      race.arms
        ? sentences(
            [
              say('healthIs', { n: Math.ceil(racer.health) }),
              ...SLOTS.map(s => `${say(`w_${racer.arms[s].kind}`)}: ${racer.arms[s].left}`),
            ],
            LANG,
          )
        : byNow(),
    ],
    LANG,
  );
};

const SPARK = blendOf(PALETTE.yellow, '#ffffff', 0.4);
const DUST = blendOf(HUES.mud, '#ffffff', 0.25);
const SMOKE = blendOf(FG, BG, 0.35);

// How loud something is: all of it at the wheel, less and less far from it.
const nearby = (x, z) => seats.reduce((m, { me: { van } }) => Math.max(m, clamp(1.15 - Math.hypot(van.x - x, van.z - z) / 45, 0, 1)), 0);
function countHeard(event) {
  countdown(event.n);
  if (event.n) {
    noise(0.03, 0.5, 6000);
    sound(1900, 0.04, 'triangle', 1500, 0.3);
    if (event.n === COUNT) tell(say('ready'));
  } else {
    urge(say('go'));
    herald(say('go'), 0.9);
    sound(880, 0.35, 'square', 880, 0.08);
  }
}

function landed(event, model, closeness, rattle, van) {
  const k = clamp(event.hard / 12, 0.2, 1);
  model.press = -k;
  if (closeness > 0.1) {
    noise(0.18 + k * 0.12, (0.35 + k * 0.4) * closeness, 260);
    sound(95, 0.2, 'sine', 42, 0.4 * k * closeness);
  }
  rattle(0.32 * k);
  puff(van.x, van.y + 0.2, van.z, 8 + 14 * k, DUST, { speed: 5 * k + 1.5, size: 0.55, rise: 1, vx: van.vx * 0.3, vz: van.vz * 0.3 });
}

function knocked(event, closeness, rattle, one, van) {
  const k = clamp(event.hard / 14, 0.15, 1);
  if (closeness > 0.1) {
    noise(0.1 + k * 0.1, (0.25 + k * 0.4) * closeness, event.what === 'bump' ? 600 : 900);
    sound(170, 0.12, 'square', 70, 0.1 * k * closeness);
  }
  rattle(0.4 * k);
  if (event.what === 'bump' && isMe(event.with) && one && !calm()) shake = Math.max(shake, 0.3 * k);
  puff(event.x, van.y + 0.9, event.z, 5 + 16 * k, SPARK, {
    speed: 7 * k + 2,
    size: 0.16,
    grow: 0,
    life: 0.35,
    rise: 4,
    fall: 14,
    vx: van.vx * 0.4,
    vz: van.vz * 0.4,
  });
}

function shotEnds(event, closeness) {
  puff(event.x, event.y + 1, event.z, event.what === 'hit' ? 16 : 6, SPARK, {
    speed: 7,
    size: 0.22,
    grow: 0.4,
    life: 0.45,
    rise: 4,
    fall: 8,
  });
  if (event.what === 'hit') {
    noise(0.2, 0.5 * closeness, 1300);
    sound(240, 0.22, 'sawtooth', 60, 0.16 * closeness);
  }
}

function wrecked(event, closeness, rattle, van, seat, one, racer) {
  noise(0.6, 0.8 * closeness, 420);
  sound(160, 0.7, 'sawtooth', 38, 0.22 * closeness);
  rattle(0.6);
  puff(van.x, van.y + 1, van.z, 40, SMOKE, { speed: 6, size: 0.9, life: 1.5, rise: 3 });
  puff(van.x, van.y + 1, van.z, 26, SPARK, { speed: 10, size: 0.2, grow: 0, life: 0.8, rise: 7, fall: 12 });
  if (seat) {
    const text = say('wrecked');
    if (one) herald(text, 2.2);
    urge(text);
  } else if (isMe(event.by)) {
    const text = say('youWrecked', { name: nameOf(racer) });
    if (one) herald(text, 1.8);
    tell(text);
  }
}

function happen(event) {
  if (state === 'title') {
    if (event.what === 'land' && event.flew > 0.15) vans[event.who].press = -0.5;
    if (event.what === 'fire') showShot(event);
    return;
  }
  const racer = race.racers[event.who];
  const van = racer?.van;
  const model = vans[event.who];
  const seat = isMe(event.who);
  const one = seats.length === 1;
  const closeness = event.x !== undefined ? nearby(event.x, event.z) : van ? nearby(van.x, van.z) : 1;
  const rattle = k => {
    if (seat && !calm() && one) shake = Math.max(shake, k);
  };
  if (event.what === 'count') {
    countHeard(event);
  }
  if (event.what === 'land' && event.flew > 0.15) {
    landed(event, model, closeness, rattle, van);
  }
  if (event.what === 'knock' || event.what === 'bump') {
    knocked(event, closeness, rattle, one, van);
  }
  if (event.what === 'scrape') {
    model.scrape = 0.08;
    if (Math.random() < 0.2)
      puff(event.x, van.y + 0.9, event.z, 1, SPARK, {
        speed: 2,
        size: 0.13,
        grow: 0,
        life: 0.3,
        rise: 3,
        fall: 14,
        vx: van.vx * 0.5,
        vz: van.vz * 0.5,
      });
  }
  if (event.what === 'fire') {
    showShot(event);
    fireSound(event.kind, closeness);
  }
  if (event.what === 'hit' || event.what === 'miss') {
    shotEnds(event, closeness);
  }
  if (event.what === 'slip' && closeness > 0.2) sound(700, 0.35, 'sine', 260, 0.12 * closeness);
  if (event.what === 'hurt' && seat && event.by !== null) rattle(0.15 + event.harm / 90);
  if (event.what === 'wreck') {
    wrecked(event, closeness, rattle, van, seat, one, racer);
  }
  if (event.what === 'fell' && seat) {
    if (one) herald(say('fell'));
    urge(say('fell'));
    sound(420, 0.6, 'triangle', 90, 0.2);
  }
  if (event.what === 'back') {
    if (seat) {
      seat.eye = null;
      sound(300, 0.15, 'triangle', 600, 0.15);
    }
    model.press = -0.4;
  }
  if (event.what === 'wrong' && seat) {
    if (one) herald(say('wrong'), 2);
    urge(say('wrong'));
  }
  if (event.what === 'lap' && seat) lapped(event, racer, one);
  if (event.what === 'done' && seat && race.racers.length > 1) {
    const text = placeText(placeOf(race, racer) + 1, race.racers.length);
    if (one) herald(text, HOLD);
    urge(text);
  }
  if (event.what === 'over') {
    show_.done = true;
    if (race.racers.length === 1) herald(say('finished'), HOLD);
  }
}

function lapped(event, racer, one) {
  const time = formatLap(event.time);
  const trial = round.mode === 'trial';
  const text = sentences(
    [
      race.racers.length > 1 ? placeText(placeOf(race, racer) + 1, race.racers.length) : '',
      event.best && trial ? say('newBestLap', { time }) : say('lapDone', { time }),
    ],
    LANG,
  );
  if (event.best && trial) {
    saved.set(lapKey(), racer.record);
    score = Math.round(racer.record.time * 1000);
  }
  if (one && event.n < race.laps) herald(event.last ? say('lastNow') : text, 2.4);
  tell(text);
  if (event.last) urge(say('lastNow'));
  sound(event.best ? 660 : 520, 0.14, 'triangle', event.best ? 1320 : 780, 0.2);
  log('info', 'lap', { track: round.track, mode: round.mode, tempo, style, wheel: seats[0].wheel, time: event.time });
}

function countdown(n) {
  $('count').className = n ? 'show' : 'show go';
  [...$('count').children].forEach((d, i) => d.classList.toggle('lit', i < COUNT + 1 - n));
  if (!n)
    setTimeout(() => {
      $('count').className = '';
    }, 700);
}

// What a race of the tour pays, and what it opens.
function prize(place, racer) {
  if (round.mode !== 'season') return '';
  const { pay, opened } = settleRace(tour, round.stop, round.n, place, { found: racer.money, kills: racer.kills });
  keepTour();
  return sentences(
    [
      say('paid', { pay: money(pay), money: money(tour.money) }),
      opened ? (round.stop + 1 < STOPS.length ? say('stopOpened', { stop: say(`stop_${STOPS[round.stop + 1].id}`) }) : say('tourWon')) : '',
    ],
    LANG,
  );
}

// Easier rivals, on the page after the race: one key takes them, and going on without them means no, for the rest of the
// tour. Single races count on their own, until the game is closed.
let singles = 0;
const keepLasts = n => {
  if (round.mode === 'season') {
    tour.lasts = n;
    keepTour();
  } else singles = n;
};

function offerEasier(last) {
  const lasts = lastsAfter((round.mode === 'season' ? tour.lasts : singles) ?? 0, last, setup.level);
  keepLasts(lasts);
  $('offer').hidden = !offersEasier(lasts);
}

function takeEasier() {
  setup.level = easierThan(setup.level);
  if (!FIXED_SEED) saved.set('setup', setup);
  keepLasts(0);
  $('offer').hidden = true;
  $('over-detail').textContent = say('easierDone', { level: say(setup.level) });
  $('again').focus();
  urge($('over-detail').textContent);
}

const passEasier = () => {
  if (!$('offer').hidden) keepLasts(REFUSED);
  $('offer').hidden = true;
};

function finishRace() {
  const { time, fastest, order } = race.over;
  const racer = me();
  hush();
  $('over-list').replaceChildren();
  if (round.mode === 'trial') {
    prepareEnd(racer, 0, false);
    score = Math.round(fastest * 1000);
    endRound(true, { title: say('finished'), detail: say('result', { time: formatLap(time), lap: formatLap(fastest) }) });
    $('over-best').textContent ||= bestLine(racer.record);
    return;
  }
  for (const i of order) {
    const o = race.racers[i];
    const li = document.createElement('li');
    li.textContent = `${TAGS[o.part]} ${nameOf(o)}  ${o.done === null ? '' : formatLap(o.done)}`;
    li.className = isMe(i) ? 'mine' : '';
    $('over-list').append(li);
  }
  score = 0;
  best = 0;
  const place = order.indexOf(racer.i);
  const before = isWon(tour);
  const paid = prize(place, racer);
  offerEasier(seats.length === 1 && place === order.length - 1);
  const detail = sentences(
    [say('yourRace', { hits: racer.hits, wrecks: racer.kills, lost: racer.wrecks }), paid, $('offer').hidden ? '' : say('easierSays')],
    LANG,
  );
  prepareEnd(racer, place, !before && isWon(tour));
  endRound(true, {
    title: seats.length > 1 ? say('wins', { name: nameOf(race.racers[order[0]]) }) : placeText(place + 1, order.length),
    detail,
  });
  fill($('again'), round.mode === 'season' ? 'toTour' : 'again');
}

const onwards = () => {
  passEasier();
  if (round.mode === 'season') {
    leg = nextRace(tour);
    toTitle();
  } else startRound();
};

// ---- What the van sounds like: an engine under the music, tyres that complain, and iron on iron.
function fireSound(kind, k) {
  if (k < 0.05) return;
  if (kind === 'shout') {
    sound(520, 0.16, 'sawtooth', 180, 0.16 * k);
    noise(0.12, 0.3 * k, 1800);
  } else if (kind === 'howl') sound(300, 0.6, 'triangle', 1100, 0.2 * k);
  else if (kind === 'blare') {
    sound(196, 0.35, 'sawtooth', 180, 0.2 * k);
    sound(294, 0.35, 'sawtooth', 270, 0.14 * k);
  } else if (kind === 'overdrive') {
    noise(0.6, 0.35 * k, 1100);
    sound(110, 0.6, 'sawtooth', 330, 0.13 * k);
  } else if (kind === 'hop') sound(220, 0.25, 'sine', 760, 0.25 * k);
  else if (kind === 'hum') sound(98, 0.9, 'square', 98, 0.09 * k);
  else sound(340, 0.18, 'sine', 120, 0.22 * k);
}

function ride() {
  if (!_audio || _audio.state !== 'running') return;
  const { van } = me();
  const on = state === 'playing' && !_muted;
  const pace = Math.abs(ahead(van));
  const t = _audio.currentTime;
  if (!rideNoise) {
    const amp = v => {
      const g = _audio.createGain();
      g.gain.value = v;
      return g;
    };
    const low = _audio.createBiquadFilter();
    const engine = amp(0);
    const squeal = amp(0);
    const iron = amp(0);
    const high = _audio.createBiquadFilter();
    const harsh = _audio.createBiquadFilter();
    low.type = 'lowpass';
    high.type = harsh.type = 'bandpass';
    high.frequency.value = 950;
    high.Q.value = 7;
    harsh.frequency.value = 2600;
    harsh.Q.value = 1.4;
    const buffer = _audio.createBuffer(1, _audio.sampleRate, _audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const hiss_ = _audio.createBufferSource();
    hiss_.buffer = buffer;
    hiss_.loop = true;
    hiss_.start();
    hiss_.connect(high).connect(squeal).connect(speakers());
    hiss_.connect(harsh).connect(iron).connect(speakers());
    rideNoise = {
      engine,
      squeal,
      iron,
      low,
      high,
      tones: [1, 0.5].map(k => {
        const o = _audio.createOscillator();
        o.type = 'sawtooth';
        o.connect(low);
        o.start();
        return [o, k];
      }),
    };
    low.connect(engine).connect(speakers());
  }
  const gear = Math.min(3, Math.floor(pace / 7.5));
  const f = 44 + gear * 8 + (pace - gear * 7.5) * 6.4 + (van.air ? 34 : 0) + (me().boost > 0 ? 30 : 0);
  const drift = van.air ? 0 : clamp((Math.abs(slide(van)) - 2.2) / 5, 0, 1);
  const waiting = !running(race);
  for (const [o, k] of rideNoise.tones) o.frequency.setTargetAtTime((waiting ? 52 + Math.sin(t * 5) * 6 : f) * k, t, 0.04);
  rideNoise.low.frequency.setTargetAtTime(320 + pace * 14, t, 0.06);
  rideNoise.engine.gain.setTargetAtTime(on ? 0.055 : 0, t, 0.05);
  rideNoise.squeal.gain.setTargetAtTime(on ? drift * 0.34 : 0, t, 0.05);
  rideNoise.high.frequency.setTargetAtTime(760 + pace * 14, t, 0.08);
  rideNoise.iron.gain.setTargetAtTime(on && vans[seats[0].i].scrape > 0 ? 0.16 : 0, t, 0.02);
}

function hush() {
  if (rideNoise) for (const k of ['engine', 'squeal', 'iron']) rideNoise[k].gain.setTargetAtTime(0, _audio.currentTime, 0.05);
}

// ---- One picture
function draw(dt, rest = 0) {
  const going = state === 'playing';
  const title = state === 'title';
  document.body.classList.toggle('playing', going);
  // The band plays through the last moment, and always gets to its last bar.
  feed(dt, going || inEnd() || (state === 'won' && show_.done && nextAt > 0 && !ending), race.count / (tempo / 100), raceNews);
  // On the title drivers of their own go round, so that the place is seen as it is in a race.
  if (title) {
    if (race.count > 0) race.count = 0;
    tickBy += calm() ? 0 : dt;
    while (tickBy >= TICKS) {
      tickBy -= TICKS;
      stepRace(null);
      if (race.over) {
        reset();
        race.count = 0;
      }
    }
  }
  playEnd(dt);
  const live = going || title || (inEnd() && !calm());
  const step = live ? dt : 0;
  const more = going && running(race) ? left + (rest * STEP * tempo) / 100 : 0;
  race.racers.forEach((r, i) => drawVan(vans[i], r, step, more, live));
  drawGhost(going);
  drawArms(step);
  drawRings(more);
  blowDust(step);
  livePlace(
    step,
    seats.some(s => place_.under.has(s.me.at.piece.n)),
  );
  for (const s of seats) look(s, dt);
  lookEnd(seats[0]);
  aimAt(seats[0]);
  ride();
  dials(going);
}

// ---- Options that belong to this game
function gameOptions(setting) {
  const keep = (key, value) => saved.set(key, value);
  const onOff = [say('on'), say('off')];
  const again = () => {
    if (_optionsFrom !== 'title') return;
    round = preview();
    reset();
    paintMenu();
  };
  setting(say('optSteer'), [say('turnStyle'), say('pointStyle')], STYLES.indexOf(style), n => {
    style = STYLES[n];
    keep('style', style);
  });
  setting(say('optGas'), [say('byHand'), say('auto')], autoGas ? 1 : 0, n => {
    autoGas = n === 1;
    keep('autoGas', autoGas);
  });
  setting(say('optHelp'), onOff, help ? 0 : 1, n => {
    help = n === 0;
    keep('help', help);
  });
  setting(say('optClose'), onOff, closeRace ? 0 : 1, n => {
    closeRace = n === 0;
    keep('closeRace', closeRace);
  });
  setting(
    say('optSpeed'),
    SPEEDS.map(n => say('percent', { n })),
    SPEEDS.indexOf(tempo),
    n => {
      if (tempo === SPEEDS[n]) return;
      tempo = SPEEDS[n];
      keep('tempo', tempo);
      if (_optionsFrom !== 'title') {
        reset();
        _optionsFrom = 'title';
      }
      again();
    },
  );
  setting(say('optGhost'), onOff, showGhost ? 0 : 1, n => {
    showGhost = n === 0;
    keep('showGhost', showGhost);
  });
}
