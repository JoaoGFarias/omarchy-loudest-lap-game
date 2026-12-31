// Exact figures: what a rule gives today, number for number, so that no change to how the van drives goes unseen.
// After a change that is meant:  FIGURES=write node --test --test-isolation=none   and look at what changed in test/figures.json.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const file = new URL('../test/figures.json', import.meta.url);
const all = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
const plain = v =>
  typeof v === 'number'
    ? Number(v.toPrecision(9)) + 0
    : Array.isArray(v)
      ? v.map(plain)
      : v && typeof v === 'object'
        ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plain(x)]))
        : v === undefined
          ? null
          : v;
function same(a, b, where) {
  if (typeof a === 'number' && typeof b === 'number') {
    assert.ok(Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b)), `${where}: ${a}, and it was ${b}`);
    return;
  }
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    assert.deepEqual(Object.keys(a), Object.keys(b), where);
    for (const k of Object.keys(a)) same(a[k], b[k], `${where}.${k}`);
    return;
  }
  assert.equal(a, b, where);
}

export function figures(name, value) {
  const now = plain(value);
  if (process.env.FIGURES === 'write') {
    all[name] = now;
    fs.writeFileSync(
      file,
      `{\n${Object.keys(all)
        .sort()
        .map(k => `${JSON.stringify(k)}: ${JSON.stringify(all[k])}`)
        .join(',\n')}\n}\n`,
    );
    return;
  }
  assert.ok(name in all, `no figures for ${name}`);
  same(now, all[name], name);
}
