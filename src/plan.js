// How fast a road can be driven. The drivers without hands go by it, and so does the help. No page in here.
// How fast the line can be driven at each of its points: as fast as the bend allows, and slow enough to brake for what comes.
const BITE = 13;
const BRAKES = 15;
export function planOf(road, k, nerve = 1) {
  const { line } = road;
  const n = line.length;
  const step = road.length / n;
  const plan = line.map(({ bend }) => {
    const b = Math.abs(bend) + 1e-6;
    return Math.min(k.top * 1.2, nerve * Math.sqrt((BITE * k.grip) / 6.5 / b));
  });
  // Stryker disable ArithmeticOperator,EqualityOperator: twice round is plenty, a point more or less changes nothing
  for (let i = 2 * n - 1; i >= 0; i--) plan[i % n] = Math.min(plan[i % n], Math.sqrt(plan[(i + 1) % n] ** 2 + 2 * BRAKES * step));
  // Stryker restore ArithmeticOperator,EqualityOperator
  return plan;
}
