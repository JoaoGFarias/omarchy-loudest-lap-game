// The ghost of a lap: where the van was, a few times a second. Kept as whole numbers, so that it saves small.
export const BEAT = 1 / 15;
const FIELDS = 5;
const FINE = 100;
const LONGEST = 120 / BEAT; // x, y, z, angle, distance; centimetres; two minutes
export const newTape = () => ({ list: [], next: 0 });
// Call every step with the lap's own clock: it notes one place for each beat that has gone by.
export function note(tape, time, { x, y, z, angle }, way) {
  if (time < tape.next || tape.list.length >= LONGEST * FIELDS) return;
  tape.next += BEAT;
  tape.list.push(...[x, y, z, angle, way].map(v => Math.round(v * FINE)));
}

export const lapOf = (tape, time) => ({ time: Math.round(time * 1000) / 1000, list: tape.list });

// Where the ghost is at a time, between two of its places; past its end it stays there.
export function ghostAt(lap, time) {
  const n = lap.list.length / FIELDS;
  const k = Math.min(n - 1, Math.max(0, time / BEAT));
  const i = Math.min(n - 2, Math.floor(k));
  const f = k - i;
  const v = j => (lap.list[i * FIELDS + j] + (lap.list[(i + 1) * FIELDS + j] - lap.list[i * FIELDS + j]) * f) / FINE;
  return { x: v(0), y: v(1), z: v(2), angle: v(3), way: v(4) };
}

// When the ghost had come that far.
export function ghostTime(lap, way) {
  const { list } = lap;
  const n = list.length / FIELDS;
  const at = i => list[i * FIELDS + 4] / FINE;
  let i = 0;
  while (at(i) < way) i++;
  if (i === 0) return 0;
  if (i === n) return lap.time;
  return (i - 1 + (way - at(i - 1)) / (at(i) - at(i - 1))) * BEAT;
}

// A saved lap is only believed if every number holds up.
export const sound_ = lap =>
  !!lap &&
  Number.isFinite(lap.time) &&
  lap.time > 5 &&
  lap.time < 600 &&
  Array.isArray(lap.list) &&
  lap.list.length >= FIELDS * 2 &&
  lap.list.length % FIELDS === 0 &&
  lap.list.length <= LONGEST * FIELDS &&
  lap.list.every(Number.isInteger);
