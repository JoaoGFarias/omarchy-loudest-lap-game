import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../src/motor.js';

const DT = 1 / 120, close = (a, b, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`), at = (more = {}) => Object.assign(M.newVan('stopgap', { x: 0, z: 0, angle: 0 }), more), K = M.VANS.stopgap;
const go = (van, how, seconds, ...rest) => { for (let t = 0; t < seconds - 1e-9; t += DT) M.drive(van, how, DT, ...rest); return van; }, energy = v => K.heavy * (v.vx ** 2 + v.vz ** 2 + v.spin ** 2 * (K.long ** 2 + K.wide ** 2) / 12);

test('a new van stands still where it was put', () => assert.deepEqual(M.newVan('stopgap', { x: 1, y: 2, z: 3, angle: 4 }), { kind: 'stopgap', x: 1, y: 2, z: 3, angle: 4, vx: 0, vy: 0, vz: 0, spin: 0, air: false, high: 0, loose: 0 }));
test('it gets close to its top speed and never past it', () => { const v = go(at(), { gas: 1 }, 12); assert.ok(M.speedOf(v) > K.top * 0.95 && M.speedOf(v) <= K.top, `${M.speedOf(v)}`); close(v.z, 0); });
test('it pulls away at once: half its top speed within a second', () => assert.ok(M.ahead(go(at(), { gas: 1 }, 1)) > K.top / 2));
test('it brakes much faster than it rolls to a stop, and backs up slowly', () => { assert.ok(M.ahead(go(at({ vx: 20 }), {}, 1)) > 11); assert.ok(M.ahead(go(at({ vx: 20 }), { gas: -1 }, 0.6)) < 3.5); const back = M.ahead(go(at(), { gas: -1 }, 6)); assert.ok(back < -K.top * 0.3 && back >= -K.top * 0.35, `${back}`); });
test('from reverse, the throttle brakes first', () => assert.ok(M.ahead(go(at({ vx: -6 }), { gas: 1 }, 0.2)) > -0.5));
test('steering answers at once: most of the turn is there within a tenth of a second', () => { const v = go(at({ vx: 15 }), { gas: 1, steer: 1 }, 0.1), full = go(at({ vx: 15 }), { gas: 1, steer: 1 }, 0.6); assert.ok(v.spin > full.spin * 0.7, `${v.spin} ${full.spin}`); });
test('it turns only while it rolls, right for right, and the other way in reverse', () => { assert.equal(go(at(), { steer: 1 }, 1).angle, 0); assert.ok(go(at(), { gas: 1, steer: 1 }, 1).angle > 0.5); assert.ok(go(at(), { gas: 1, steer: -1 }, 1).angle < -0.5); assert.ok(go(at(), { gas: -1, steer: 1 }, 2).angle < -0.3); });
test('let go of the wheel and it stops turning, so a slide can always be caught', () => { const v = go(at({ vx: 20 }), { gas: 1, steer: 1, hand: true }, 0.5); assert.ok(M.slide(v) < -3); go(v, { gas: 1 }, 0.6); close(v.spin, 0, 0.01); assert.ok(Math.abs(M.slide(v)) < 1, `${M.slide(v)}`); });
test('the handbrake makes it slide and turn in more', () => { const [grip, hand] = [false, true].map(hand => go(at({ vx: 20 }), { gas: 1, steer: 1, hand }, 0.5)); assert.ok(-M.slide(hand) > -M.slide(grip) * 1.5, `${M.slide(hand)} ${M.slide(grip)}`); assert.ok(hand.angle > grip.angle * 1.1); });
test('a slide swings round: part of what it loses sideways goes on forwards, and none is made up', () => { const v = at({ vx: 10, vz: 10 }), before = M.speedOf(v); go(v, {}, 0.5); assert.ok(v.vx > go(at({ vx: 10 }), {}, 0.5).vx + 1.5, `${v.vx}`); assert.ok(M.speedOf(v) < before); });
test('faster means less hold', () => { const left = vx => { const v = at({ vx, vz: 5 }); M.drive(v, {}, DT); return v.vz; }; assert.ok(left(24) > left(8)); });
test('slick ground holds less, soft ground drags, and a hill pulls', () => {
  const left = (grip, more = {}) => { const v = at({ vx: 10, vz: 5, ...more }); M.drive(v, {}, 0.05, { grip, drag: 0 }); return v.vz; }; assert.ok(left(0.2) > left(1)); assert.ok(left(1, { loose: 0.2 }) > left(1), 'just landed');
  assert.ok(go(at({ vx: 20 }), { gas: 1 }, 1, { grip: 1, drag: 0.75 }).vx < go(at({ vx: 20 }), { gas: 1 }, 1).vx - 3); assert.ok(go(at({ vx: 20 }), { gas: 1 }, 1, undefined, 0.25).vx < go(at({ vx: 20 }), { gas: 1 }, 1).vx - 1); assert.ok(go(at({ vx: 20 }), { gas: 1 }, 1, undefined, -0.25).vx > go(at({ vx: 20 }), { gas: 1 }, 1).vx + 1);
});
test('in the air neither brakes nor tyres do anything, and it turns only a little', () => { const v = go(at({ vx: 15, vz: 3, air: true }), { gas: -1, steer: 1 }, 0.4), down = go(at({ vx: 15, vz: 3 }), { gas: 1, steer: 1 }, 0.4); close(v.vx, 15); close(v.vz, 3); assert.ok(v.angle > 0.05 && v.angle < down.angle / 2); });
test('what a van is like now stands in for its kind', () => { const v = at(); assert.equal(M.spec(v), K); v.tune = { ...K, top: 5 }; assert.ok(M.speedOf(go(v, { gas: 1 }, 5)) <= 5); });

test('on a flat road it stays down', () => { const v = at(); for (let k = 0; k < 50; k++) assert.equal(M.fly(v, { y: 0, climb: 0 }, DT), 0); assert.equal(v.y, 0); assert.equal(v.air, false); });
test('it follows a road that climbs, and flies on when the road stops climbing', () => {
  const v = at(); for (let k = 0; k < 60; k++) M.fly(v, { y: k * DT * 5, climb: 5 }, DT); assert.equal(v.air, false); close(v.vy, 5); const top = v.y; let seconds = 0; while (true) { M.fly(v, { y: top, climb: 0 }, DT); if (!v.air) break; seconds += DT; } close(seconds, 2 * 5 / M.FALL, 0.03); assert.equal(v.high, 0);
});
test('landing has weight: the harder, the more speed is lost and the less the tyres hold', () => {
  const drop = (vy, more) => { const v = at({ vx: 20, y: 0.05, vy, air: true, high: 1, ...more }), hard = M.fly(v, { y: 0, climb: 0 }, 0.05); return { hard, v }; }; const soft = drop(-2), firm = drop(-8), worst = drop(-40);
  assert.equal(soft.hard, 0); assert.equal(soft.v.vx, 20); assert.equal(soft.v.loose, 0); close(firm.hard, 8 + M.FALL * 0.05); close(firm.v.vx, 20 * (1 - (firm.hard - 3) * 0.03)); close(firm.v.loose, 0.18); close(worst.v.vx, 16); assert.equal(firm.v.y, 0); assert.equal(firm.v.vy, 0); close(drop(-8, { tune: { ...K, land: 0.5 } }).v.vx, 20 * (1 - (firm.hard - 3) * 0.015));
  const slope = at({ vx: 20, y: 0.05, vy: -8, air: true }); assert.equal(M.fly(slope, { y: 0, climb: -6 }, 0.05), 0, 'a slope that falls away takes it gently');
});
test('a dip in the road is no landing', () => { const v = at({ vx: 20, vy: -5 }); assert.equal(M.fly(v, { y: 0, climb: 0 }, DT), 0); assert.equal(v.vx, 20); });
test('without a floor it falls', () => { const v = at(); for (let k = 0; k < 120; k++) M.fly(v, null, DT); close(v.vy, -M.FALL, 1e-6); assert.ok(v.y < -6); assert.ok(v.air); close(v.high, 1); });

const pair = more => [at(), at({ x: 4, ...more })];
test('two vans part, keep their common push, and gain no strength from it', () => {
  for (const more of [{}, { x: 2.6, z: 1.2, angle: 2 }, { x: 1, z: 1.5, angle: 1 }]) { const [a, b] = pair(more); a.vx = 20; const before = energy(a) + energy(b); assert.ok(M.collide(a, b) > 0); close(a.vx + b.vx, 20); close(a.vz + b.vz, 0); assert.ok(energy(a) + energy(b) <= before + 1e-6); assert.ok(b.vx > 0); }
});
test('the heavier van moves the other', () => { const [a, b] = pair({}); b.tune = { ...K, heavy: K.heavy * 4 }; a.vx = 10; M.collide(a, b); assert.ok(a.vx < 0 && b.vx < 5); close(a.x, -0.4 * 0.8); });
test('vans that are apart, one above the other, or already parting, do nothing to each other', () => { const none = more => { const [a, b] = pair(more); a.vx = 5; return M.collide(a, b); }; assert.equal(none({ x: 9 }), 0); assert.equal(none({ y: 2 }), 0); assert.ok(none({ y: 1.7 }) > 0); assert.equal(none({ vx: 9 }), 0); assert.equal(M.collide(at(), at()), 0); });
