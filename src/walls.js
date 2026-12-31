// The rails along a road. They hold a van in, turn it along the road, and cost it some speed. No drawing in here.
import { onRoad, turnTo } from './road.js';
import { circles, shove, paceAt, easeAt } from './motor.js';

export const RAIL = 1.1; // how high a rail stands above the road
// Keeps a van between the rails of the road near piece `near`. Returns { hard, x, z, side }: how hard it hit at the
// worst place, in metres a second, or null. A van that flies higher than the rail goes over it.
export function rails(road, van, near) {
  let worst = null;
  for (let k = 0; k < 3; k++) {
    const c = circles(van)[k];
    const at = onRoad(road, c.x, c.z, near);
    const side = Math.sign(at.across);
    const deep = Math.abs(at.across) + c.r - at.piece.half;
    if (at.hole || at.piece.open || deep <= 0 || van.y - at.y > RAIL) continue;
    // Inwards, straight across the road.
    // Stryker disable ArithmeticOperator: side is 1 or -1, so times and divided by are the same
    const nx = Math.sin(at.angle) * side;
    const nz = -Math.cos(at.angle) * side;
    const x = c.x + nx * (deep - c.r);
    const z = c.z + nz * (deep - c.r);
    // Stryker restore ArithmeticOperator
    van.x += nx * deep;
    van.z += nz * deep;
    const [vx, vz] = paceAt(van, x, z);
    const into = -(vx * nx + vz * nz);
    // Stryker disable EqualityOperator: with no closing speed the push is nothing either way
    if (into <= 0) continue;
    // Stryker restore EqualityOperator
    // Springs back a little, and rubs: a scrape along a rail costs speed, but never stops a van dead.
    const push = (into * 1.25) / easeAt(van, x, z, nx, nz);
    const tx = -nz;
    const tz = nx;
    const along = vx * tx + vz * tz;
    const rub = -Math.sign(along) * Math.min(Math.abs(along) * 0.3, push * 0.3);
    shove(van, x, z, nx * push + tx * rub, nz * push + tz * rub);
    // And it helps the nose round to the road's way, the more the harder it hit, so that nobody stays pinned to it.
    van.spin += Math.max(-1.6, Math.min(1.6, turnTo(at.angle - van.angle))) * Math.min(1, into / 5);
    if (!worst || into > worst.hard) worst = { hard: into, x, z, side };
  }
  return worst;
}
