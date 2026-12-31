import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BEAT, newTape, note, lapOf, ghostAt, ghostTime, sound_ } from '../src/ghost.js';

const close = (a, b, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);
const DT = 1 / 120;
// Ten metres a second to the east, for six seconds.
const ride = (seconds = 6) => {
  const tape = newTape();
  for (let i = 0; i * DT < seconds; i++) note(tape, i * DT, { x: i * DT * 10, y: 1, z: -2, angle: 0.5 }, i * DT * 10);
  return lapOf(tape, seconds);
};

test('it notes a place for every beat, as whole numbers', () => {
  const lap = ride();
  assert.equal(lap.time, 6);
  assert.equal(lap.list.length / 5, 6 / BEAT);
  assert.deepEqual(lap.list.slice(0, 5), [0, 100, -200, 50, 0]);
  assert.ok(lap.list.every(Number.isInteger));
});

test('between two places it is somewhere between, and past the end it waits', () => {
  const lap = ride();
  const p = ghostAt(lap, 2.03);
  close(p.x, 20.3, 0.1);
  close(p.y, 1);
  close(p.z, -2);
  close(p.angle, 0.5);
  close(p.way, 20.3, 0.1);
  close(ghostAt(lap, 99).x, 6 * 10 - BEAT * 10, 0.1);
  close(ghostAt(lap, -1).x, 0);
});

test('it knows when the ghost had come how far', () => {
  const lap = ride();
  close(ghostTime(lap, 31), 3.1, 0.02);
  assert.equal(ghostTime(lap, 0), 0);
  assert.equal(ghostTime(lap, -3), 0);
  assert.equal(ghostTime(lap, 59.9), 6);
});

test('a tape has an end', () => {
  const tape = newTape();
  for (let t = 0; t < 130; t += BEAT) note(tape, t + 1e-9, { x: 0, y: 0, z: 0, angle: 0 }, 0);
  assert.equal(tape.list.length, (120 / BEAT) * 5);
  assert.ok(sound_(lapOf(tape, 130)));
});

test('a saved lap is believed only if every number holds up', () => {
  const lap = ride();
  assert.ok(sound_(lap));
  for (const bad of [
    null,
    {},
    { ...lap, time: 'x' },
    { ...lap, time: 5 },
    { ...lap, time: 600 },
    { ...lap, list: 'x' },
    { ...lap, list: lap.list.slice(0, 5) },
    { ...lap, list: lap.list.slice(0, 12) },
    { ...lap, list: [...lap.list.slice(0, 9), 0.5] },
    { ...lap, list: Array((120 / BEAT) * 5 + 5).fill(1) },
  ])
    assert.ok(!sound_(bad), JSON.stringify(bad)?.slice(0, 60));
});

test("ten numbers are enough for a lap, and at a place itself the time is that place's", () => {
  assert.ok(sound_({ time: 6, list: Array(10).fill(1) }));
  const lap = { time: 6, list: [0, 0, 0, 0, 100, 0, 0, 0, 0, 200, 0, 0, 0, 0, 300] };
  close(ghostTime(lap, 2), BEAT);
  close(ghostTime(lap, 3), BEAT * 2);
  assert.equal(ghostTime(lap, 3.01), 6);
});
