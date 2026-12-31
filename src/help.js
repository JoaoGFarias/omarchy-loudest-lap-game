// Gentle help for whoever is new to it: before a bend it eases off, it nudges the nose along the road, and away from a
// rail it is about to hit. Whoever drives well hardly meets it: it steps in only when the van is far too fast for
// what comes, or turned well away from the road. No page in here.
import { onRoad, spot, lineAt, turnTo } from './road.js';
import { spec, speedOf, ahead } from './motor.js';

const OVER = 1.35;
const PANIC = 4; // so much faster than the careful plan: ease off (the best drivers stay below it); so many metres a second more: brake
const CALM = 0.1;
const WIDE = 0.25;
const AROUND = 1.4; // radians off the road's way: left alone, helped fully, and clearly meant
const SOON = 0.42;
const SIDE = 1.5;
const FIRM = 0.9; // seconds looked ahead for a rail; metres kept from it; steer for each metre too far
const cap = v => Math.max(-1, Math.min(1, v));
// wish: { gas, steer, hand } as drive() wants it. plan: how fast the road can be driven, from planOf().
export function helped(van, at, road, wish, plan) {
  const pace = speedOf(van);
  if (van.air || at.hole || wish.hand || ahead(van) < 4) return wish;
  let { gas, steer } = wish;
  const limit = plan[Math.floor((((at.s + pace * 0.06) / road.length) % 1) * plan.length)] * OVER;
  if (gas > 0 && pace > limit) gas = pace > limit + PANIC ? -1 : 0;
  // Half towards the racing line, half along where it already is.
  const far = at.s + 4 + pace * 0.36;
  const goal = spot(road, far, (lineAt(road, far).across + cap(at.across / 3) * 3) / 2);
  const off = turnTo(Math.atan2(goal.z - van.z, goal.x - van.x) - van.angle);
  const wide = Math.abs(off);
  const soon = onRoad(road, van.x + van.vx * SOON, van.z + van.vz * SOON, at.piece.n);
  const deep = Math.max(0, Math.abs(soon.across) + SIDE - soon.piece.half);
  const much = wide < AROUND ? Math.min(1, Math.max(0, wide - CALM) / WIDE) : 0;
  const push = Math.min(1, deep * FIRM);
  // Steering the wrong way counts for less and the right way for more. Without a hand on the wheel it does nothing.
  // Stryker disable ArithmeticOperator: way is 1 or -1, so times and divided by are the same
  for (const [way, by] of [
    [Math.sign(off), much],
    [-Math.sign(soon.across), push],
  ])
    if (steer) steer = steer * way < 0 ? steer * (1 - by) : cap(steer + way * by);
  // Stryker restore ArithmeticOperator
  return { ...wish, gas, steer };
}
