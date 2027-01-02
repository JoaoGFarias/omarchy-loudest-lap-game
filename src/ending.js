// ---- The last moment: what is seen between the finish and the page with the places. ----
// The race is over and paid by now, so the vans may do as the picture needs. won: one's own van rolls out under confetti.
// lost: the same for whoever won. broken: last, and the van wrecked on the way: it rolls out smoking. concert: the tour is
// done, and the four play the last song side by side. In calm mode the picture stands still from the start.
const ended = { sort: null, who: null, from: null, next: 0 };
const MOMENTS = { won: 3, lost: 3.5, broken: 3, concert: 5 };
const LAST_BAR = 3; // seconds into the concert: the band ends with the bar that plays then
const lastMoment = () => (calm() ? 2 : MOMENTS[ended.sort]);
const inEnd = () => state === 'ending';

function prepareEnd(racer, place, tourWon) {
  const first = race.racers[race.over.order[0]];
  ended.sort = tourWon
    ? 'concert'
    : place === 0
      ? 'won'
      : racer.down || (racer.wrecks && place === race.racers.length - 1)
        ? 'broken'
        : 'lost';
  ended.who = ended.sort === 'lost' ? first : racer;
  ended.from = { ...seats[0].at, far: seats[0].eye?.far };
  ended.next = 0;
  if (tourWon) lineUp();
}

function clearEnd() {
  ended.sort = ended.who = ended.from = null;
}

// The four vans beside each other on the road behind the line, their loudspeakers towards whoever is looking.
function lineUp() {
  const { road } = race;
  const open = Math.PI / 4;
  race.traps.length = race.shots.length = 0;
  clearArms();
  race.racers.forEach((r, i) => {
    const p = spot(road, 6 + i * 3.4, 0);
    const across = [p.angle + Math.PI / 2, p.angle - Math.PI / 2].sort(
      (a, b) => Math.abs(turnTo(a - open)) - Math.abs(turnTo(b - open)),
    )[0];
    Object.assign(r.van, { x: p.x, y: p.y, z: p.z, angle: across, vx: 0, vz: 0, vy: 0, spin: 0, air: false, high: 0 });
    Object.assign(r, { at: onRoad(road, p.x, p.z, p.piece.n), down: 0, off: false, wrecked: false, safe: 0, boost: 0, health: r.full });
    Object.assign(vans[i], { tip: 0, lean: 0, press: 0, pushed: 0, was: 0 });
  });
  openStage(trackOf(round.track).song, 1);
  askLastLap(show_, true);
}

// Whoever is through rolls out and stops; the others still race to the line.
function rollOut(dt) {
  if (calm() || ended.sort === 'concert') return;
  left += (dt * tempo) / 100;
  while (left >= TICKS) {
    left -= TICKS;
    stepRace(
      race.racers.map(r =>
        r.done === null
          ? null
          : { ...think(drivers[r.i], r, TICKS, race), gas: ahead(r.van) > 1 ? -0.6 : 0, front: false, rear: false, boost: false },
      ),
    );
  }
}

const confetti = ({ van, part }, n) =>
  puff(van.x, van.y + 3, van.z, n, new THREE.Color(PALETTE[TINT[part]]), { speed: 6, size: 0.3, grow: 0, life: 1.6, rise: 9, fall: 9 });
// Things that happen at a second of the moment, again and again at its own pace.
function cheer() {
  const t = sinceEnd();
  if (t < ended.next) return;
  const { sort, who } = ended;
  const first = !ended.next;
  if (sort === 'broken') {
    ended.next = t + 0.09;
    if (!calm()) puff(who.van.x, who.van.y + 1.6, who.van.z, 2, SMOKE, { speed: 1, size: 0.8, life: 1.6, rise: 3 });
    if (first) for (const k of [0, 1, 2]) setTimeout(() => inEnd() && sound(105 - k * 18, 0.28, 'sawtooth', 45, 0.12), k * 420);
    return;
  }
  ended.next = t + (sort === 'concert' ? 0.5 : 0.9);
  if (first) noise(1.6, 0.16, 1500);
  if (calm()) return;
  if (sort === 'concert') for (const r of race.racers) confetti(r, 7);
  else confetti(who, sort === 'won' ? 26 : 16);
}

// Once a picture, while the moment lasts.
function playEnd(dt) {
  if (!inEnd()) return;
  rollOut(dt);
  cheer();
  if (ended.sort !== 'concert') return;
  if (sinceEnd() > LAST_BAR) show_.done = true;
  if (!calm()) race.racers.forEach((r, i) => (vans[i].press = Math.max(vans[i].press, beat[r.part] * 0.9)));
}

// The camera goes over to the van it is about, and near. It stays there behind the page.
function lookEnd(seat) {
  const { from, who, sort } = ended;
  if (!sort) return;
  const on = sort === 'concert' ? race.racers.map(r => r.van) : [who.van];
  const mid = key => on.reduce((sum, v) => sum + v[key], 0) / on.length;
  const to = { x: mid('x'), y: mid('y') + 1, z: mid('z') };
  const cut = calm() || sort === 'concert' || Math.hypot(to.x - from.x, to.z - from.z) > 70;
  const ease = (a, b) => {
    const t = inEnd() ? clamp((sinceEnd() - a) / (b - a), 0, 1) : 1;
    return t * t * (3 - 2 * t);
  };
  const k = cut ? 1 : ease(0, 1.1);
  const near = calm() ? 1 : ease(0, sort === 'concert' ? 4.5 : 1.8);
  const far = seat.eye.far * (sort === 'concert' ? 0.72 : 1);
  seat.at = { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k, z: from.z + (to.z - from.z) * k };
  seat.at.far = far + (seat.eye.far * 0.52 - far) * near;
}
