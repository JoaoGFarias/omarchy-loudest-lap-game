// How vans move, slide, fly, land and hit each other. No drawing in here. Metres, seconds and radians; angle 0 looks
// east, and angles grow clockwise as seen from above. A van is { kind, x, y, z, angle, vx, vy, vz, spin, air, ... }.
// Grown out of Write-Off's motor.js.

// push: how hard it pulls away. top: its top speed. grip: how fast it stops sliding sideways. turn: how fast it turns.
// health: the noise it can take. land: how much of a landing's loss it feels. sure: slicks and soft ground don't matter.
export const VANS = {
  stopgap: { long: 4.4, wide: 2, push: 15.5, top: 26.5, grip: 6.7, turn: 2.9, heavy: 1.3, health: 100, price: 0 },
  nipper: { long: 3.7, wide: 1.8, push: 17, top: 26, grip: 6.9, turn: 3.1, heavy: 0.9, health: 80, price: 12000 },
  longcase: { long: 5.4, wide: 2, push: 14, top: 31.5, grip: 6.4, turn: 2.7, heavy: 1.5, health: 110, price: 12000 },
  stilt: { long: 4.2, wide: 2, push: 16.5, top: 28, grip: 6.6, turn: 2.9, heavy: 1.2, health: 90, land: 0, price: 18000 },
  anvil: { long: 4.7, wide: 2.2, push: 13, top: 24.5, grip: 7.8, turn: 2.8, heavy: 2.6, health: 160, sure: true, price: 18000 },
};

export const FALL = 13;
export const SPRING = 3; // how fast things fall, and a landing nobody feels
const REVERSE = 0.35;
const FLOAT = 0.04;
// What a van is like now: `tune` stands in for its kind when parts have changed it.
export const spec = van => van.tune ?? VANS[van.kind];
export const newVan = (kind, { x, y = 0, z, angle }) => ({
  kind,
  x,
  y,
  z,
  angle,
  vx: 0,
  vy: 0,
  vz: 0,
  spin: 0,
  air: false,
  high: 0,
  loose: 0,
});

export const speedOf = van => Math.hypot(van.vx, van.vz);
// How fast it goes the way it points (negative when it goes backwards), and how fast it slides to its right.
export const ahead = van => van.vx * Math.cos(van.angle) + van.vz * Math.sin(van.angle);
export const slide = van => van.vz * Math.cos(van.angle) - van.vx * Math.sin(van.angle);

// One step over the ground. gas -1..1 (against the way it goes, it brakes), steer -1..1, hand: the handbrake.
// ground: { grip, drag } from the road, and push and top, times its own; hill: how steeply the way it points goes up.
export function drive(van, { gas = 0, steer = 0, hand = false }, dt, ground = { grip: 1, drag: 0 }, hill = 0) {
  const k = spec(van);
  const cos = Math.cos(van.angle);
  const sin = Math.sin(van.angle);
  let along = ahead(van);
  let side = slide(van);
  const pace = Math.abs(along);
  const fast = Math.min(1, pace / k.top);
  if (!van.air) {
    // Stryker disable ArithmeticOperator: only the sign counts
    const braking = gas * along < 0 && pace > 0.5;
    // Stryker restore ArithmeticOperator
    const limit = (ground.top ?? 1) * (gas > 0 ? k.top : k.top * REVERSE);
    along += (gas * (braking ? 28 : k.push * (ground.push ?? 1) * Math.max(0, 1 - (along / limit) ** 2)) - hill * FALL) * dt;
    along *= Math.exp(-(hand ? 0.9 : gas ? 0.02 : 0.5) * dt - ground.drag * fast * dt);
    // Tyres hold less the faster it goes, least with the handbrake on, and hardly just after a landing. What a slide
    // loses sideways goes partly into the way the van points, so a slide swings round instead of only stopping.
    const hold = k.grip * ground.grip * (1 - 0.4 * fast * fast) * (hand ? 0.28 : 1) * (van.loose > 0 ? 0.5 : 1);
    const left = side * Math.exp(-hold * dt);
    along = Math.sign(along) * Math.sqrt(along * along + 0.45 * (side * side - left * left));
    side = left;
  }
  van.loose = Math.max(0, van.loose - dt);
  // It turns as it rolls: hardly at a crawl, most at a middling pace, less when fast, and only a little in the air.
  const want = steer * k.turn * Math.min(1, pace / 5) * (1 - 0.42 * fast) * Math.sign(along) * (hand ? 1.3 : 1) * (van.air ? 0.3 : 1);
  van.spin += (want - van.spin) * (1 - Math.exp(-(van.air ? 4 : 14) * dt));
  van.vx = along * cos - side * sin;
  van.vz = along * sin + side * cos;
  van.angle += van.spin * dt;
  van.x += van.vx * dt;
  van.z += van.vz * dt;
}

// Up and down. floor: { y, climb } is how high the road is there and how fast it rises under the van, or null when
// there is none. The van leaves it when it falls away faster than the van does. Returns how hard it landed, or 0.
export function fly(van, floor, dt) {
  van.vy -= FALL * dt;
  van.y += van.vy * dt;
  if (!floor || van.y > floor.y + FLOAT) {
    van.air = true;
    van.high += dt;
    return 0;
  }
  const hard = van.air ? floor.climb - van.vy : 0;
  van.y = Math.max(van.y, floor.y);
  if (van.vy < floor.climb) van.vy = floor.climb;
  van.air = false;
  van.high = 0;
  if (hard <= SPRING) return 0;
  const lost = 1 - Math.min(0.2, (hard - SPRING) * 0.03 * (spec(van).land ?? 1));
  van.vx *= lost;
  van.vz *= lost;
  van.loose = 0.18;
  return hard;
}

// Three circles along a van stand for its body.
export function circles(van) {
  const { long, wide } = spec(van);
  const r = wide / 2;
  const reach = long / 2 - r;
  const cos = Math.cos(van.angle);
  const sin = Math.sin(van.angle);
  return [reach, 0, -reach].map(d => ({ x: van.x + cos * d, z: van.z + sin * d, r }));
}

// A push at a point, which also turns the van.
const inertia = van => {
  const { long, wide, heavy } = spec(van);
  return (heavy * (long * long + wide * wide)) / 12;
};

export function shove(van, x, z, px, pz) {
  const { heavy } = spec(van);
  van.vx += px / heavy;
  van.vz += pz / heavy;
  van.spin += ((x - van.x) * pz - (z - van.z) * px) / inertia(van);
}

export const paceAt = (van, x, z) => [van.vx - van.spin * (z - van.z), van.vz + van.spin * (x - van.x)];
export const easeAt = (van, x, z, nx, nz) => {
  const arm = (x - van.x) * nz - (z - van.z) * nx;
  return 1 / spec(van).heavy + (arm * arm) / inertia(van);
};

// Two vans: parts them if they touch, and swaps their pushes. Returns how hard they met, or 0.
export function collide(a, b) {
  if (Math.abs(a.y - b.y) > 1.8) return 0; // one flies over the other, or a bridge is between them
  let worst = null;
  for (const p of circles(a))
    for (const q of circles(b)) {
      const dx = q.x - p.x;
      const dz = q.z - p.z;
      const d = Math.hypot(dx, dz) || 1e-6;
      const deep = p.r + q.r - d;
      if (deep > 0 && (!worst || deep > worst.deep))
        worst = { deep, nx: dx / d, nz: dz / d, x: p.x + (dx / d) * p.r, z: p.z + (dz / d) * p.r };
    }
  if (!worst) return 0;
  const { nx, nz, deep, x, z } = worst;
  const ma = spec(a).heavy;
  const mb = spec(b).heavy;
  const share = mb / (ma + mb);
  a.x -= nx * deep * share;
  a.z -= nz * deep * share;
  b.x += nx * deep * (1 - share);
  b.z += nz * deep * (1 - share);
  const [ax, az] = paceAt(a, x, z);
  const [bx, bz] = paceAt(b, x, z);
  const into = (ax - bx) * nx + (az - bz) * nz;
  // Stryker disable EqualityOperator: with no closing speed the push is nothing, and 0 is returned either way
  if (into <= 0) return 0;
  // Stryker restore EqualityOperator
  const push = (into * 1.3) / (easeAt(a, x, z, nx, nz) + easeAt(b, x, z, nx, nz));
  shove(a, x, z, -nx * push, -nz * push);
  shove(b, x, z, nx * push, nz * push);
  return into;
}
