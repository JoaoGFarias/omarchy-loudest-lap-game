import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { RACES, whole } from '../testlib/whole.mjs';

// Whole races of four with every weapon, move for move as they were recorded. If one differs after a change that was
// meant to change how a race goes, look at a race in the game, then run `node testlib/whole.mjs`.
const kept = JSON.parse(fs.readFileSync(new URL('./whole.json', import.meta.url), 'utf8'));
for (const id of RACES)
  test(`a whole race on ${id} goes as it was recorded`, () => {
    assert.deepEqual(whole(id), kept[id]);
  });
