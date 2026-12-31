// Drivers without hands: they drive with the same inputs as a player. Used to measure the tracks, to show the game on
// its title, and to take the wheel after the finish; later they are the rivals. No drawing in here.
import { lineAt, spot, turnTo } from './road.js';
import { spec, speedOf } from './motor.js';
import { pointOf, VIEW } from './steer.js';
import { dice } from './song.js';

// How fast the line can be driven at each of its points: as fast as the bend allows, and slow enough to brake for what comes.
const BITE = 13, BRAKES = 15;
export function planOf(road, k, nerve = 1) {
  const { line } = road, n = line.length, step = road.length / n;
  const plan = line.map(({ bend }) => { const b = Math.abs(bend) + 1e-6; return Math.min(k.top * 1.2, nerve * Math.min(k.turn / (b + 0.42 * k.turn / k.top), Math.sqrt(BITE * k.grip / 6.5 / b))); });
  for (let i = 2 * n - 1; i >= 0; i--) plan[i % n] = Math.min(plan[i % n], Math.sqrt(plan[(i + 1) % n] ** 2 + 2 * BRAKES * step));
  return plan;
}
// late: seconds between seeing and doing. rough: 0 drives the line, 1 misses it by up to two metres and misjudges corners.
// keys: only full left or right, as on a keyboard. point: steers by pointing, in the eight ways that arrow keys give.
export function newDriver(road, van, { late = 0, rough = 0, keys = false, point = false, seed = 1, nerve = 0.97 } = {}) {
  return { late, rough, keys, point, plan: planOf(road, spec(van), nerve), roll: dice(seed), queue: [], clock: 0, change: 0, miss: 0, judge: 1 };
}
export function think(driver, race, dt) {
  const { road, van, at } = race, { plan, rough, roll } = driver, pace = speedOf(van);
  driver.clock += dt;
  if (driver.clock >= driver.change) { driver.change += 0.7; driver.miss = (roll() * 2 - 1) * 2 * rough; driver.judge = 1 + (roll() * 2 - 0.8) * 0.16 * rough; }
  const far = at.s + 4 + pace * 0.36, aim = spot(road, far, lineAt(road, far).across + driver.miss), way = Math.atan2(aim.z - van.z, aim.x - van.x), off = turnTo(way - van.angle);
  const wish = plan[Math.floor((((at.s + pace * 0.06) / road.length) % 1) * plan.length)] * driver.judge, gas = pace < wish ? 1 : pace > wish + 1.5 ? -1 : 0;
  let hands;
  if (driver.point) { const eighth = Math.round((way + VIEW) / (Math.PI / 4)) * Math.PI / 4; hands = { point: gas < 0 ? null : pointOf(Math.cos(eighth), Math.sin(eighth)) }; }
  else hands = { gas, steer: driver.keys ? (Math.abs(off) > 0.09 ? Math.sign(off) : 0) : Math.max(-1, Math.min(1, off * 3)) };
  driver.queue.push({ at: driver.clock + driver.late, hands });
  let now = { gas: 0, steer: 0 };
  while (driver.queue.length && driver.queue[0].at <= driver.clock + 1e-9) now = driver.last = driver.queue.shift().hands;
  return driver.last ?? now;
}
