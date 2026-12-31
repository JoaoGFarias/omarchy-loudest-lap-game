// Roads: a line of letters becomes tiles, heights, gates and a racing line. No drawing in here. Metres and radians;
// angle 0 looks east, and angles grow clockwise as seen from above, so "right" is always the positive side of a road.
//   s straight   l r tight bends   L R wide bends   u up   d down   j gap   b bump   n narrow   w wide
// A number repeats a letter: "s4 r u2". The order of the letters is the order of driving, so where a van is on the
// road, which gate comes next and who leads all follow from it, and a road may cross itself on a bridge.
export const TILE = 12;
export const HALF = 5;
export const RISE = 3; // a tile, half a road's width, one level
const ROUND = 2;
const BUMP = 0.8;
const WIDTH = { n: 3.4, w: 5.8 };
const HARD = Math.PI / 2;
// What lies on a road, and what it does to a van: how much it holds, and how much it drags.
export const GROUND = {
  road: { grip: 1, drag: 0 },
  soft: { grip: 0.75, drag: 0.75 },
  slick: { grip: 0.2, drag: 0 },
  wet: { grip: 0.45, drag: 0 },
};

// Everything else that can lie or stand on a tile: see things.js.
const THINGS = ['hole', 'crust', 'belt', 'gust', 'woofer', 'rake', 'blade', 'pane', 'sprinkler', 'cash', 'dark', 'open'];
// What a careful line keeps away from, and what it looks for.
const SHUN = t => !t.last && (GROUND[t.what] || t.what === 'hole' || t.what === 'blade' || (t.push < 0 && t.what === 'belt'));
const SEEK = t => !t.last && t.what === 'belt' && t.push > 0;

export function letters(text) {
  return text
    .trim()
    .split(/\s+/)
    .flatMap(word => {
      const m = /^([slrLRudjbnw])(\d*)$/.exec(word);
      if (!m) throw Error(`can't read "${word}" in the road "${text}"`);
      return Array.from({ length: Number(m[2] || 1) }, () => m[1]);
    });
}

// { id, road, things } -> the road, ready to drive on.
export function buildRoad({ id, road: text, things = [] }) {
  const pieces = [];
  let x = 0;
  let z = 0;
  let dir = 0;
  let level = 0;
  let travelled = 0;
  for (const kind of letters(text)) {
    const angle = dir * HARD;
    const turn = 'rR'.includes(kind) ? 1 : 'lL'.includes(kind) ? -1 : 0;
    const radius = 'LR'.includes(kind) ? TILE * 1.5 : TILE / 2;
    const cos = Math.round(Math.cos(angle));
    const sin = Math.round(Math.sin(angle));
    const long = turn ? radius * HARD : TILE;
    const up = kind === 'u' ? 1 : kind === 'd' ? -1 : 0;
    const side = turn * radius;
    const p = { n: pieces.length, kind, x, z, angle, turn, radius, long, s: travelled, level, up, half: WIDTH[kind] ?? HALF, things: [] };
    if (turn) {
      p.cx = x - sin * side;
      p.cz = z + cos * side;
      x += cos * radius - sin * side;
      z += sin * radius + cos * side;
    } else {
      x += cos * TILE;
      z += sin * TILE;
    }
    pieces.push(p);
    dir = (dir + turn + 4) % 4;
    level += up;
    travelled += long;
  }
  for (const t of things) {
    if (!GROUND[t.what] && !THINGS.includes(t.what)) throw Error(`${id}: no such thing: ${t.what}`);
    for (const at of [t.at].flat()) {
      if (!pieces[at]) throw Error(`${id}: nothing can lie at ${at}`);
      pieces[at].things.push({ ...t, at });
      if (t.what === 'open') pieces[at].open = true;
    }
  }
  const road = { id, text, pieces, length: travelled, end: { x, z, dir, level } };
  road.line = racingLine(road);
  return road;
}

const mod = (a, n) => ((a % n) + n) % n;
// Stryker disable ArithmeticOperator: half a turn on or back is the same place
export const turnTo = a => mod(a + Math.PI, Math.PI * 2) - Math.PI; // the same angle, between half a turn left and half a turn right
// Stryker restore ArithmeticOperator
export const nextTo = (road, n) => road.pieces[mod(n, road.pieces.length)];

// The road at a distance from the start: where, how high, which way, how steep. across: metres right of the middle.
export function spot(road, s, across = 0) {
  s = mod(s, road.length);
  let p = road.pieces[0];
  // Stryker disable EqualityOperator: where two tiles meet, both give the same spot
  for (const q of road.pieces) if (q.s <= s) p = q;
  // Stryker restore EqualityOperator
  return { piece: p, ...along(p, s - p.s, across), ...height(road, p, s - p.s) };
}

function along(p, a, across) {
  const angle = p.angle + p.turn * (p.turn ? a / p.radius : 0);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  if (!p.turn) return { x: p.x + cos * a - sin * across, z: p.z + sin * a + cos * across, angle };
  const r = p.turn * p.radius - across;
  return { x: p.cx + sin * r, z: p.cz - cos * r, angle };
}

// Slopes are straight, and rounded where one meets another, except at the lips of a gap.
export function height(road, p, a) {
  const steep = q => (q.up * RISE) / q.long;
  const own = steep(p);
  let y = p.level * RISE + own * a;
  let slope = own;
  if (p.kind === 'b') {
    const k = (Math.PI * 2) / p.long;
    return { y: y + (BUMP * (1 - Math.cos(k * a))) / 2, slope: (BUMP * k * Math.sin(k * a)) / 2 };
  }
  const before = a < p.long / 2;
  const q = nextTo(road, p.n + (before ? -1 : 1));
  const from = before ? a : p.long - a;
  if (from < ROUND && q.kind !== 'j' && p.kind !== 'j') {
    const d = before ? own - steep(q) : steep(q) - own;
    y += (d * (ROUND - from) ** 2) / (4 * ROUND);
    slope += ((before ? -1 : 1) * d * (ROUND - from)) / (2 * ROUND);
  }
  return { y, slope };
}

// Where a point is on the road: how far along, how far across, which piece. Only the pieces around `near` are
// looked at, so a van on a bridge is never taken for one below it. past: how far outside the road it is.
export function onRoad(road, x, z, near) {
  let best = null;
  for (let k = -2; k <= 2; k++) {
    const piece = nextTo(road, near + k);
    let along;
    let across;
    if (piece.turn) {
      // Stryker disable ArithmeticOperator: a turn is 1 or -1, so times and divided by are the same
      const dx = x - piece.cx;
      const dz = z - piece.cz;
      const angle = Math.atan2(dx * piece.turn, -dz * piece.turn);
      // Stryker restore ArithmeticOperator
      // Stryker disable ArithmeticOperator: as above
      along = (turnTo((angle - piece.angle) * piece.turn - HARD / 2) + HARD / 2) * piece.radius;
      across = piece.turn * (piece.radius - Math.hypot(dx, dz));
    } else {
      // Stryker restore ArithmeticOperator
      const cos = Math.cos(piece.angle);
      const sin = Math.sin(piece.angle);
      const dx = x - piece.x;
      const dz = z - piece.z;
      along = dx * cos + dz * sin;
      across = dz * cos - dx * sin;
    }
    const past = Math.max(0, -along, along - piece.long) + Math.max(0, Math.abs(across) - piece.half);
    if (!best || past < best.past - 1e-9) best = { piece: piece, a: along, across, past };
  }
  const { piece, across, past } = best;
  const a = Math.min(piece.long, Math.max(0, best.a));
  return {
    piece,
    across,
    past,
    s: piece.s + a,
    angle: piece.angle + (piece.turn ? (piece.turn * a) / piece.radius : 0),
    ...height(road, piece, a),
    hole: piece.kind === 'j',
  };
}

// A thing covers its side of the tile: side -1 left, 0 the middle, 1 right.
export const covers = (piece, side, across, spare = 0) => Math.abs(across - side * piece.half * 0.55) < piece.half * 0.45 + spare;

// The racing line, as points every few metres with how far across it runs there and how tight it is. Each point moves
// sideways until it bends as much as its neighbours do on average, again and again: so the bends grow wide and even.
const STEP_ = 4;
const SPARE = 1.9;
const bendOf = (a, b, c) =>
  (2 * ((b.x - a.x) * (c.z - b.z) - (b.z - a.z) * (c.x - b.x))) /
  (Math.hypot(b.x - a.x, b.z - a.z) * Math.hypot(c.x - b.x, c.z - b.z) * Math.hypot(c.x - a.x, c.z - a.z));
// How far left and right the line may run on a tile: not over what is bad there all the time.
function widthOf(piece) {
  const far = piece.half - SPARE;
  const edge = piece.half * 0.1 - 1.2;
  let lo = -far;
  let hi = far;
  for (const t of piece.things) {
    const side = SEEK(t) ? -t.side : SHUN(t) ? t.side : null;
    if (side === null) continue;
    if (side > 0) hi = edge;
    else if (side < 0) lo = -edge;
    else lo = Math.min(far, piece.half * 0.45 + 1.1);
  }
  return { lo, hi };
}

export function racingLine(road) {
  const n = Math.round(road.length / STEP_);
  const points = Array.from({ length: n }, (_, i) => {
    const s = (i / n) * road.length;
    const { piece, x, z, angle } = spot(road, s);
    return { s, x, z, mx: x, mz: z, nx: -Math.sin(angle), nz: Math.cos(angle), ...widthOf(piece), across: 0 };
  });
  const at = i => points[mod(i, n)];
  const move = (p, across) => {
    p.across = Math.min(p.hi, Math.max(p.lo, across));
    p.x = p.mx + p.nx * p.across;
    p.z = p.mz + p.nz * p.across;
  };
  const NUDGE = 0.01;
  for (let turn = 0; turn < 400; turn++)
    for (let i = 0; i < n; i++) {
      const [a, b, p, c, d] = [at(i - 2), at(i - 1), points[i], at(i + 1), at(i + 2)];
      const goal = (bendOf(a, b, p) + bendOf(p, c, d)) / 2;
      const now = bendOf(b, p, c);
      const from = p.across;
      const more = bendOf(b, { x: p.x + p.nx * NUDGE, z: p.z + p.nz * NUDGE }, c);
      move(p, from + ((goal - now) / (more - now)) * NUDGE * 0.8);
    }
  return points.map((p, i) => ({ s: p.s, across: p.across, bend: bendOf(at(i - 1), p, at(i + 1)) }));
}

// The line at a distance from the start, between two of its points.
export function lineAt(road, s) {
  const { line } = road;
  const k = (mod(s, road.length) / road.length) * line.length;
  const i = Math.floor(k) % line.length;
  const a = line[i];
  const b = line[(i + 1) % line.length];
  const f = k - Math.floor(k);
  return { across: a.across + (b.across - a.across) * f, bend: a.bend + (b.bend - a.bend) * f };
}

// What is wrong with a road, as a list of plain sentences; an empty list means it holds together.
export function faults(road) {
  const { pieces, end } = road;
  const wrong = [];
  const cells = new Map();
  if (pieces.length < 16 || pieces.length > 60) wrong.push(`${pieces.length} tiles, not 16 to 60`);
  if (end.x || end.z) wrong.push(`ends ${end.x / TILE} east and ${end.z / TILE} south of the start`);
  if (end.dir) wrong.push('ends looking another way');
  if (end.level) wrong.push(`ends ${end.level} levels up`);
  if (pieces.some(p => p.level + p.up < 0)) wrong.push('goes below the ground');
  if (pieces[0].kind !== 's' || pieces.at(-1).kind !== 's') wrong.push('the start line needs a straight on both sides');
  pieces.forEach((p, i) => {
    if (p.kind === 'j' && nextTo(road, i + 1).kind === 'j' && nextTo(road, i + 2).kind === 'j') wrong.push(`the gap at ${i} is too long`);
  });
  for (const p of pieces)
    for (const key of cellsOf(p)) {
      const low = Math.min(p.level, p.level + p.up);
      const high = Math.max(p.level, p.level + p.up);
      // Stryker disable ArrayDeclaration: what is not a tile runs into nothing
      for (const q of cells.get(key) ?? [])
        if (Math.max(low - q.high, q.low - high) < 2) wrong.push(`tiles ${q.n} and ${p.n} run into each other`);
      // Stryker restore ArrayDeclaration
      // Stryker disable ArrayDeclaration: the same
      cells.set(key, [...(cells.get(key) ?? []), { n: p.n, low, high }]);
    }
  // Stryker restore ArrayDeclaration
  return wrong;
}

// The squares of the plan a piece stands on.
export function cellsOf(p) {
  const cos = Math.round(Math.cos(p.angle));
  const sin = Math.round(Math.sin(p.angle));
  const wide = p.radius > TILE ? [0, 1] : [0];
  const out = [];
  for (const f of wide)
    for (const r of wide)
      out.push(
        `${Math.floor((p.x + (cos * (f + 0.5) - sin * p.turn * r) * TILE) / TILE)},${Math.floor((p.z + (sin * (f + 0.5) + cos * p.turn * r) * TILE) / TILE)}`,
      );
  return out;
}

// A short mark of a road, kept with its best laps: a changed road starts new ones.
export const markOf = ({ road, things = [] }) => {
  let h = 5381;
  for (const c of road + JSON.stringify(things)) h = (h * 33 + c.charCodeAt(0)) >>> 0;
  return h.toString(36);
};
