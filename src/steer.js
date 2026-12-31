// From what the hands do to what the wheels do. Turning: left and right turn the van. Pointing: the van goes the way
// it is pointed on the screen, whichever way it looks. No page in here.
import { turnTo } from './road.js';
import { ahead, speedOf, spec } from './motor.js';

// The view looks from the south-east, so "up" on the screen is north-west. right, down: -1..1 on the screen.
export const VIEW = Math.PI / 4;
export const pointOf = (right, down) => (right || down ? turnTo(Math.atan2(down, right) - VIEW) : null);

// How far to turn for a wish that lies `off` the road's own way. Near the road's way the road wins half: a finger, or
// one arrow key for a road that runs across the screen, need not be exact. A clear wish to go elsewhere counts fully.
const NEAR = 1.05;
const FAR = 2.1;
export const along_ = off => {
  const a = Math.abs(off);
  return a < NEAR ? off * 0.45 : a < FAR ? Math.sign(off) * (NEAR * 0.45 + ((a - NEAR) * (FAR - NEAR * 0.45)) / (FAR - NEAR)) : off;
};

// point: the way to go, or null for hands off. road: the way the road goes a little ahead of the van. gas: less than
// nothing brakes, and still turns; standing, it backs away straight.
export function pointed(van, point, road, { hand = false, gas = 0 } = {}) {
  const brake = Math.min(0, gas);
  if (point === null || (brake && ahead(van) < 1)) return { gas: brake, steer: 0, hand };
  const goal = road + along_(turnTo(point - road));
  const off = turnTo(goal - van.angle);
  const wide = Math.abs(off);
  const pace = speedOf(van);
  if (wide > 2 && ahead(van) > 7) return { gas: -1, steer: 0, hand }; // pulled back: brake first
  const steer = Math.max(-1, Math.min(1, off * 3 - van.spin * 0.12));
  const ease = wide > 0.45 && pace > spec(van).top * 0.62;
  return { gas: brake || (ease ? 0 : 1), steer, hand };
}

// The hands' wish as it comes from the page -> what drive() wants. style: 'turn' or 'point'. auto: the throttle holds itself.
export function wheels(van, { gas = 0, steer = 0, hand = false, point }, road, { auto = false } = {}) {
  if (point !== undefined) return pointed(van, point, road, { hand, gas });
  return { gas: auto && gas >= 0 ? 1 : gas, steer, hand };
}
