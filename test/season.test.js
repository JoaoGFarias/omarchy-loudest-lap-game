import { test, assert } from '../testlib/soft.js';
import {
  ENOUGH,
  GUESTS,
  UPGRADES,
  POINTS,
  PRICES,
  PRIZES,
  RACES,
  RIVALS,
  START,
  buy,
  isOpen,
  isWon,
  newSeason,
  nextRace,
  payFor,
  pointsAt,
  priceOf,
  raceAt,
  rivalParts,
  lastsAfter,
  offersEasier,
  REFUSED,
  seasonFrom,
  settleRace,
  tuned,
} from '../src/season.js';
import { STOPS } from '../src/tracks.js';
import { VANS } from '../src/motor.js';
import { DRIVERS } from '../src/rival.js';

const at = places => ({
  ...newSeason(),
  places: [...places, ...Array(5 - places.length).fill([null, null, null, null, null])].map(l => [...l]),
});

const WIN = [0, 0, null, null, null];
test('a season begins with one van, some money, and only the first stop open', () => {
  const s = newSeason();
  assert.deepEqual(
    [s.money, s.van, s.owned, s.parts, s.charges, s.told],
    [4000, 'stopgap', ['stopgap'], { engine: 0, tyres: 0, springs: 0, body: 0 }, { front: 3, rear: 3, boost: 3 }, 0],
  );
  assert.equal(s.places.flat().length, 25);
  assert.ok(s.places.flat().every(p => p === null));
  assert.notEqual(s.places[0], s.places[1]);
  assert.deepEqual(
    [0, 1, 2, 3, 4].map(i => isOpen(s, i)),
    [true, false, false, false, false],
  );
  assert.equal(isWon(s), false);
  assert.equal(START, 4000);
});

test('points come from the best places, and nine of them open the next stop', () => {
  assert.equal(ENOUGH, 9);
  assert.deepEqual(POINTS, [5, 3, 1, 0]);
  assert.equal(pointsAt(at([[0, 1, 2, 3, null]]), 0), 9);
  assert.equal(isOpen(at([[0, 1, 2, 3, null]]), 1), true);
  assert.equal(isOpen(at([[0, 1, 3, 3, null]]), 1), false);
  assert.equal(isOpen(at([[3, 3, 3, 3, 3], WIN]), 2), false);
  assert.equal(isWon(at([WIN, WIN, WIN, WIN, WIN])), true);
  assert.equal(isWon(at([WIN, WIN, WIN, WIN])), false);
});

test('the next race is the first one not driven at the last open stop, or the worst of them', () => {
  assert.deepEqual(nextRace(newSeason()), { stop: 0, n: 0 });
  assert.deepEqual(nextRace(at([WIN])), { stop: 1, n: 0 });
  assert.deepEqual(
    nextRace(
      at([
        [0, 0, 1, null, null],
        [2, null, null, null, null],
      ]),
    ),
    { stop: 1, n: 1 },
  );
  assert.deepEqual(nextRace(at([[2, 3, 1, 3, 2]])), { stop: 0, n: 1 });
  assert.deepEqual(nextRace(at([WIN, WIN, WIN, WIN, [0, 0, 0, 0, 1]])), { stop: 4, n: 4 });
});

test('the fifth race is the fourth track, changed from the start, with a guest in a rival’s place', () => {
  assert.deepEqual(raceAt(0, 0), { track: 'plughole', changed: false, guest: null });
  assert.deepEqual(raceAt(1, 3), { track: 'conveyor', changed: false, guest: null });
  assert.deepEqual(raceAt(4, 4), { track: 'sign_off', changed: true, guest: GUESTS.mast });
  for (const { id } of STOPS) {
    const g = GUESTS[id];
    assert.ok(g.instead in DRIVERS && g.kind in VANS && g.called.length > 5, id);
    assert.ok(Object.values(g.ways).every(v => v >= 0 && v <= 1));
    assert.ok(
      ['eager', 'aim', 'shy'].every(w => w in g.ways),
      id,
    );
  }
  assert.equal(new Set(Object.values(GUESTS).map(g => g.called)).size, RACES);
});

test('prizes grow by a quarter at each stop, and a race driven again pays half', () => {
  const s = newSeason();
  assert.deepEqual(
    [0, 1, 2, 3].map(p => payFor(s, 0, 0, p, 0, 0)),
    PRIZES,
  );
  assert.equal(payFor(s, 2, 0, 0, 500, 3), 7500 + 500 + 1500);
  s.places[2][0] = 3;
  assert.equal(payFor(s, 2, 0, 0, 500, 3), 4750);
  assert.deepEqual(settleRace(s, 0, 0, 1), { pay: 3500, opened: false });
  assert.equal(s.money, 7500);
  assert.equal(s.places[0][0], 1);
  settleRace(s, 0, 0, 3);
  assert.equal(s.places[0][0], 1);
  settleRace(s, 0, 0, 0, { found: 1000, kills: 1 });
  assert.equal(s.places[0][0], 0);
  assert.equal(s.money, 7500 + 750 + 3250);
  assert.equal(settleRace(s, 0, 1, 1).opened, false);
  assert.equal(settleRace(s, 0, 2, 2).opened, true);
  assert.equal(settleRace(s, 0, 3, 0).opened, false);
  const last = at([WIN, WIN, WIN, WIN, [0, null, null, null, null]]);
  assert.equal(settleRace(last, 4, 1, 0).opened, true);
  assert.ok(isWon(last));
});

test('the garage sells what there is money for, up to three steps of each', () => {
  const s = newSeason();
  assert.deepEqual(
    [priceOf(s, { van: 'nipper' }), priceOf(s, { van: 'stopgap' }), priceOf(s, { part: 'engine' }), priceOf(s, { charge: 'rear' })],
    [12000, null, 3000, 2500],
  );
  assert.equal(buy(s, { van: 'nipper' }), false);
  assert.equal(s.money, 4000);
  assert.equal(buy(s, { part: 'engine' }), true);
  assert.deepEqual([s.money, s.parts.engine, priceOf(s, { part: 'engine' })], [1000, 1, 6000]);
  assert.equal(buy(s, { part: 'engine' }), false);
  s.money = 50500;
  for (const what of ['engine', 'engine']) assert.ok(buy(s, { part: what }));
  assert.equal(priceOf(s, { part: 'engine' }), null);
  assert.equal(buy(s, { part: 'engine' }), false);
  assert.equal(s.money, 34500);
  for (let i = 0; i < 3; i++) assert.ok(buy(s, { charge: 'boost' }));
  assert.deepEqual([s.charges.boost, priceOf(s, { charge: 'boost' }), s.money], [6, null, 22000]);
  assert.ok(buy(s, { van: 'longcase' }));
  assert.deepEqual([s.van, s.owned, s.money], ['longcase', ['stopgap', 'longcase'], 10000]);
  s.money = PRICES.part[0];
  assert.ok(buy(s, { part: 'body' }));
  assert.equal(s.money, 0);
});

test('parts make a van better by what they say, and leave its kind alone', () => {
  const v = tuned('stopgap', { engine: 2, tyres: 1, springs: 1, body: 3 });
  const o = VANS.stopgap;
  assert.deepEqual(
    [v.push / o.push, v.top / o.top, v.grip / o.grip, v.land, v.health].map(x => Math.round(x * 1000) / 1000),
    [1.1, 1.06, 1.06, 0.7, 160],
  );
  assert.equal(o.health, 100);
  assert.equal(o.land, undefined);
  assert.equal(v.long, o.long);
  assert.equal(tuned('stilt', { springs: 3 }).land, 0);
  assert.equal(Math.round(tuned('anvil', { springs: 3 }).land * 10), 1);
  assert.equal(tuned('anvil', {}).sure, true);
  assert.deepEqual(Object.keys(UPGRADES), Object.keys(newSeason().parts));
  assert.deepEqual(
    [0, 1, 2, 3, 4].map(i => rivalParts(i)),
    RIVALS.map(n => ({ engine: n, tyres: n, springs: n, body: n })),
  );
  assert.deepEqual(RIVALS, [0, 0, 1, 1, 2]);
});

test('a season that was kept is read again, and a broken one is refused', () => {
  const good = () => JSON.parse(JSON.stringify(newSeason()));
  assert.deepEqual(seasonFrom(good()), newSeason());
  const with_ = f => {
    const s = good();
    f(s);
    return seasonFrom(s);
  };
  assert.ok(
    with_(s => {
      s.money = 0;
      s.told = 6;
      s.parts.engine = 3;
      s.charges.front = 6;
      s.places[4][4] = 3;
      s.owned.push('anvil');
      s.van = 'anvil';
    }),
  );
  for (const [i, f] of [
    s => {
      s.v = 2;
    },
    s => {
      s.money = -1;
    },
    s => {
      s.money = 1.5;
    },
    s => {
      s.told = 7;
    },
    s => {
      s.told = -1;
    },
    s => {
      s.lasts = -2;
    },
    s => {
      s.owned = 'stopgap';
    },
    s => {
      s.owned.push('bus');
    },
    s => {
      s.van = 'anvil';
    },
    s => {
      s.parts.engine = 4;
    },
    s => {
      delete s.parts;
    },
    s => {
      s.parts.body = -1;
    },
    s => {
      s.charges.rear = 2;
    },
    s => {
      s.charges.rear = 7;
    },
    s => {
      delete s.charges;
    },
    s => {
      s.places = 3;
    },
    s => {
      s.places.pop();
    },
    s => {
      s.places[1].pop();
    },
    s => {
      s.places[1] = 'abcde';
    },
    s => {
      s.places[1][1] = 4;
    },
    s => {
      s.places[1][1] = -1;
    },
  ].entries())
    assert.equal(with_(f), null, `fault ${i}`);
  for (const data of [null, undefined, 3, 'x']) assert.equal(seasonFrom(data), null);
});

test('easier rivals are offered after two last places in a row, not on Easy, and not again once refused', () => {
  const after = (list, level = 'normal', from = 0) => list.reduce((n, last) => lastsAfter(n, last, level), from);
  assert.equal(newSeason().lasts, 0);
  assert.equal(after([true]), 1);
  assert.equal(after([true, true]), 2);
  assert.equal(after([true, true, true], 'hard'), 3);
  assert.equal(after([true, false, true]), 1);
  assert.equal(after([true, true], 'easy'), 0);
  assert.equal(after([true, false, true], 'normal', REFUSED), REFUSED);
  assert.deepEqual([REFUSED, 0, 1, 2, 3].map(offersEasier), [false, false, false, true, true]);
  const old = newSeason();
  delete old.lasts;
  assert.equal(seasonFrom(old), old, 'a tour from before this was counted');
  assert.ok(seasonFrom({ ...newSeason(), lasts: REFUSED }));
});
