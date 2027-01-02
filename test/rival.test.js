import { test, assert } from '../testlib/soft.js';
import { newDriver, think, easeFor, easierThan, levelFor, DRIVERS, HABITS, SKILL, LEVELS } from '../src/rival.js';
import { newRace, tick } from '../src/race.js';
import { buildRoad, spot, onRoad, lineAt } from '../src/road.js';
import { contest, BAND } from '../testlib/drives.js';
import { TRACKS } from '../src/tracks.js';
import { PARTS } from '../src/song.js';

const DT = 1 / 120;
test('the levels, from the gentlest on, and what a new player starts with', () => {
  assert.deepEqual(SKILL, {
    easy: { nerve: 0.8, late: 0.2, rough: 0.75, follow: { likes: [0], slow: 0.12, quick: 0.05, per: 0.0025, last: false } },
    normal: {
      nerve: 0.98,
      late: 0.12,
      rough: 0.45,
      follow: { likes: [30, 10, -30, -40, -50], slow: 0.5, quick: 0.1, per: 0.02, last: true },
    },
    hard: { nerve: 1.12, late: 0.05, rough: 0.2, follow: null },
  });
  assert.equal(easierThan('hard'), 'normal');
  assert.equal(easierThan('normal'), 'easy');
  assert.deepEqual(LEVELS, ['easy', 'normal', 'hard']);
  assert.equal(levelFor(undefined, false), 'normal');
  assert.equal(levelFor(undefined, true), 'easy', 'a tour from before stays as it was');
  assert.equal(levelFor('hardest', false), 'normal');
  for (const level of LEVELS) for (const onTour of [true, false]) assert.equal(levelFor(level, onTour), level, 'what was chosen stays');
});

test('the vans and charges the rivals like', () =>
  assert.deepEqual(HABITS, {
    marla: ['nipper', 'shout', 'spill', 'overdrive'],
    dov: ['stilt', 'shout', 'spill', 'overdrive'],
    osk: ['anvil', 'blare', 'stomp', 'overdrive'],
    ines: ['longcase', 'howl', 'hum', 'overdrive'],
  }));
const road = buildRoad({ id: 'x', road: 's9 r s2 r s9 r s2 r' });
const field = (places, more = []) => {
  const race = newRace(road, { field: places.map((_, i) => ({ ...more[i] })) });
  race.count = 0;
  race.racers.forEach((r, i) => put(r, ...places[i]));
  race.order = [...race.racers].sort((a, b) => b.way - a.way).map(r => r.i);
  return race;
};

const put = (r, s, across = 0, pace = 20) => {
  const p = spot(road, s, across);
  Object.assign(r.van, { x: p.x, y: p.y, z: p.z, angle: p.angle, vx: Math.cos(p.angle) * pace, vz: Math.sin(p.angle) * pace });
  r.at = onRoad(road, p.x, p.z, p.piece.n);
  r.way = s;
};

// What a driver decides for the first van; `roll` gives always the same number.
const decide = (race, ways = {}, roll = 0) => {
  const d = newDriver(road, race.racers[0].van, { ways });
  d.roll = () => roll;
  const hands = think(d, race.racers[0], DT, race);
  const r = race.racers[0];
  return { ...hands, side: d.side, to: d.side + lineAt(road, r.at.s + Math.hypot(r.van.vx, r.van.vz) * 0.5).across };
};

test('four drivers, one for each part, all grown up', () => {
  assert.deepEqual(
    Object.values(DRIVERS)
      .map(d => d.part)
      .sort(),
    [...PARTS].sort(),
  );
  assert.ok(Object.values(DRIVERS).every(d => d.age >= 38 && d.called.includes(' ')));
});

test('it goes round whoever is slower, on the side with more room', () => {
  assert.ok(
    decide(
      field([
        [20, 0, 24],
        [30, 1, 12],
      ]),
    ).to < -0.9,
  );
  assert.ok(
    decide(
      field([
        [20, 0, 24],
        [30, -1, 12],
      ]),
    ).to > 0.9,
  );
  assert.equal(
    decide(
      field([
        [20, 0, 12],
        [30, 1, 24],
      ]),
    ).side,
    0,
    'not of a faster one',
  );
  assert.equal(
    decide(
      field([
        [20, 0, 24],
        [30, 4, 12],
      ]),
    ).side,
    0,
    'nor one far to the side',
  );
});

test('who rams, steers right at them; who blocks, moves in front of whoever comes', () => {
  const line = lineAt(road, 30).across;
  assert.ok(Math.abs(decide(field([[20], [27, 2, 15]]), { ram: 1 }).side - (2 - line)) < 0.4);
  assert.ok(decide(field([[40], [34, 3]]), { block: 1 }).side > 1);
  assert.equal(decide(field([[40], [34, 3]])).side, 0);
  assert.equal(decide(field([[40], [28, 3]]), { block: 1 }).side, 0, 'too far behind');
});

test('it goes round traps, unless it never looks', () => {
  const race = field([[20], [90]]);
  const line = lineAt(road, 32).across;
  const at = spot(road, 32, line + 0.4);
  race.traps.push({ kind: 'stomp', by: 1, x: at.x, y: 0, z: at.z, n: at.piece.n, age: 0 });
  assert.ok(Math.abs(decide(race).side - 0.4) > 1.5);
  assert.equal(decide(race, { blind: 1 }).side, 0);
  const left = field([[20], [90]]);
  const l = spot(road, 32, -0.4 + line);
  left.traps.push({ kind: 'spill', by: 1, x: l.x, y: 0, z: l.z, n: l.piece.n, age: 0 });
  assert.ok(Math.abs(line + decide(left).side - (line - 0.4)) > 1.5);
  race.traps[0].kind = 'hum';
  assert.equal(decide(race).side, 0);
  race.traps[0].kind = 'spill';
  put(race.racers[0], 60);
  assert.equal(decide(race).side, 0, 'behind it');
});

test('it shoots at what is in front and in line, and not when the dice say no', () => {
  const near = () => field([[20], [32, 0]]);
  assert.ok(decide(near()).front);
  assert.ok(!decide(near(), {}, 0.99).front);
  assert.ok(!decide(field([[20], [32, 4.4]]), { aim: 1 }).front);
  assert.ok(!decide(field([[32], [20]])).front);
  assert.ok(!decide(field([[20], [60]])).front);
  const empty = near();
  empty.racers[0].arms.front.left = 0;
  assert.ok(!decide(empty).front);
  const done = near();
  done.racers[1].done = 5;
  assert.ok(!decide(done).front);
});

test('howl and blare have reaches of their own', () => {
  const w = (front, s, across = 0) => decide(field([[20], [s, across]], [{ load: { front } }])).front;
  assert.ok(w('howl', 48));
  assert.ok(w('howl', 30, 4));
  assert.ok(!w('blare', 34));
  assert.ok(w('blare', 29, 3));
});

test('some shoot the leader first, some whoever shot them last', () => {
  const keen = (race, ways) => decide(race, { eager: 0.2, ...ways }, 0.16).front;
  const r = () => field([[20], [32]]);
  assert.ok(!keen(r(), {}));
  assert.ok(keen(r(), { leader: 1 }));
  const hit = r();
  hit.racers[0].from = 1;
  assert.ok(keen(hit, { revenge: 1 }));
  assert.ok(!keen(r(), { revenge: 1 }));
  const last = r();
  last.racers[0].lap = 3;
  assert.ok(keen(last, {}), 'on the last lap everyone is keener');
});

test('who is careless shoots wide when behind', () => {
  const race = () => field([[20], [32, 3.4], [50]]);
  assert.ok(!decide(race(), { aim: 0.6 }).front);
  assert.ok(decide(race(), { aim: 0.6, spend: 1 }).front);
});

test('traps go down before whoever is close behind, or in bends', () => {
  assert.ok(decide(field([[40], [32]])).rear);
  assert.ok(!decide(field([[40], [20]])).rear);
  const bend = road.pieces.find(p => p.turn).s + 4;
  assert.ok(decide(field([[bend], [20]]), { corner: 1 }).rear);
  assert.ok(!decide(field([[bend], [20]])).rear);
  assert.ok(decide(field([[40, lineAt(road, 40).across], [80]]), { miner: 1 }).rear);
});

test('the boost is for straights; some save it for the last lap', () => {
  assert.ok(decide(field([[30], [80]])).boost);
  assert.ok(!decide(field([[road.pieces.find(p => p.turn).s - 6], [40]])).boost);
  const race = field([[30], [80]]);
  race.racers[0].arms.boost.left = 1;
  assert.ok(!decide(race, { last: 1 }).boost);
  race.racers[0].lap = 3;
  assert.ok(decide(race, { last: 1 }).boost);
  const hop = more => {
    const r = field([[30], [80]], [{ load: { boost: 'hop' } }]);
    more(r);
    return decide(r).boost;
  };
  const at = (s, a = 0) => {
    const p = spot(road, s, a);
    return { x: p.x, y: p.y, z: p.z, n: p.piece.n, age: 0, by: 1, angle: spot(road, 30).angle };
  };
  assert.ok(!hop(() => {}));
  assert.ok(hop(r => r.traps.push({ kind: 'stomp', ...at(35) })));
  assert.ok(hop(r => r.shots.push({ kind: 'shout', ...at(23) })));
  assert.ok(!hop(r => r.shots.push({ kind: 'shout', ...at(37) })));
});

test('without weapons, or alone, it only drives', () => {
  const race = field([[20], [32]]);
  race.arms = false;
  assert.equal(decide(race).front, undefined);
  const d = newDriver(road, race.racers[0].van, { fights: false });
  race.arms = true;
  d.roll = () => 0;
  assert.equal(think(d, race.racers[0], DT, race).front, undefined);
});

test('close racing holds back who is far ahead of the players, a little, and never on the last lap', () => {
  const race = field([[20], [90]]);
  race.racers[0].human = true;
  const [me, r] = race.racers;
  assert.ok(easeFor(race, r, SKILL.easy.follow, 0) < 0.9 && easeFor(race, r, SKILL.easy.follow, 0) >= 0.85);
  r.way = 25;
  assert.equal(easeFor(race, r, SKILL.easy.follow, 0), 1);
  r.way = -400;
  assert.equal(easeFor(race, r, SKILL.easy.follow, 0), 1.05);
  r.way = 400;
  assert.equal(easeFor(race, r, SKILL.easy.follow, 0), 0.88);
  r.lap = 3;
  assert.equal(easeFor(race, r, SKILL.easy.follow, 0), 1);
  r.lap = 0;
  me.done = 9;
  assert.equal(easeFor(race, r, SKILL.easy.follow, 0), 1);
});

test('four of them finish on every track, without getting stuck', () => {
  for (const t of TRACKS)
    for (let k = 0; k < 3; k++) {
      const o = contest(
        buildRoad(t),
        BAND.map((d, i) => ({ part: d.part, how: { nerve: 1.05, rough: 0.4, late: 0.1, seed: k * 4 + i + 1, ways: d.ways } })),
      );
      assert.ok(o.race.over, t.id);
      assert.ok(o.stuck < 4, `${t.id} ${o.stuck}`);
      assert.deepEqual([...o.race.over.order].sort(), [0, 1, 2, 3]);
    }
});

test('the same seeds give the same race', () => {
  const once = () =>
    contest(
      buildRoad(TRACKS[0]),
      BAND.map((d, i) => ({ part: d.part, how: { nerve: 1.1, rough: 0.3, seed: i + 1, ways: d.ways } })),
      { laps: 2 },
    ).race;
  const a = once();
  const b = once();
  assert.deepEqual(a.over, b.over);
  assert.deepEqual(
    a.racers.map(r => [r.van.x, r.health]),
    b.racers.map(r => [r.van.x, r.health]),
  );
});

test('it goes as fast as it is let: an easier hand slows it', () => {
  const gas = ease => {
    const race = field([[20, 0, 24], [90]]);
    const d = newDriver(road, race.racers[0].van, {});
    d.roll = () => 0.4;
    d.ease = ease;
    return think(d, race.racers[0], DT, race).gas;
  };
  assert.equal(gas(0.5), -1);
  assert.equal(gas(2), 1);
});

test('it sees a trap beyond the starting line', () => {
  const s = road.length - 5;
  const race = field([[s], [60]]);
  const line = lineAt(road, 6).across;
  const p = spot(road, 6, line);
  race.traps.push({ kind: 'stomp', by: 1, x: p.x, y: 0, z: p.z, n: p.piece.n, age: 0 });
  assert.ok(Math.abs(decide(race).side) > 1.5);
});

test('who goes for the leader does not mind the others, and nobody hops over their own shot', () => {
  const race = field([[20], [32], [90]]);
  assert.ok(!decide(race, { eager: 0.2, leader: 1 }, 0.16).front);
  const own = field([[30], [80]], [{ load: { boost: 'hop' } }]);
  const p = spot(road, 23);
  own.shots.push({ kind: 'shout', x: p.x, y: p.y, z: p.z, n: p.piece.n, age: 0, by: 0, angle: spot(road, 30).angle });
  assert.ok(!decide(own).boost);
});

test('a miner lays traps now and then, and only on the line', () => {
  const on = lineAt(road, 40).across;
  const mine = (across, roll) => !!decide(field([[40, across], [90]]), { miner: 1 }, roll).rear;
  assert.ok(mine(on, 0.04));
  assert.ok(!mine(on, 0.1));
  assert.ok(!mine(on > 0 ? on - 2 : on + 2, 0.04));
});

test('nobody fires the boost while the last one still pushes', () => {
  const race = field([[30], [80]]);
  race.racers[0].boost = 0.5;
  assert.ok(!decide(race).boost);
});

test('close racing measures from the player in front, after twelve metres', () => {
  const race = field([[20], [90], [50]]);
  const [a, r, b] = race.racers;
  const is = (way, ease) => {
    r.way = way;
    assert.ok(Math.abs(easeFor(race, r, SKILL.easy.follow, 0) - ease) < 1e-9, `${way}: ${easeFor(race, r, SKILL.easy.follow, 0)}`);
  };
  a.human = b.human = true;
  a.way = 20;
  b.way = 50;
  is(82, 0.95);
  is(28, 1.025);
  is(61, 1);
});

test('on Normal each rival likes its own distance to the players, on the last lap too, and on Hard none does', () => {
  const race = field([[20], [50], [50], [50]]);
  const [me, ...rivals] = race.racers;
  me.human = true;
  const { follow } = SKILL.normal;
  const all = turn => rivals.map(r => Math.round(easeFor(race, r, follow, turn) * 1000) / 1000);
  assert.deepEqual(all(0), [1, 0.84, 0.5]);
  rivals[1].way = 50;
  rivals[2].way = 10;
  assert.deepEqual(all(0), [1, 0.84, 0.84]);
  assert.deepEqual(all(1), [0.84, 0.5, 0.64], 'another race, another order');
  assert.deepEqual(all(3), [0.5, 0.5, 1.1], 'and round again');
  rivals[0].lap = race.laps - 1;
  assert.equal(all(1)[0], 0.84);
  rivals[0].way = -400;
  assert.equal(all(0)[0], 1.1);
  for (const r of rivals) assert.equal(easeFor(race, r, SKILL.hard.follow, 0), 1);
});
