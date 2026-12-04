// tests/menu_churn_gate.mjs — 2026-12-04 (docs/DOOR_LIVE_MENU_TESTS_PLAN_2026-12-04.md M5; Jason: "Follow lean").
// Staff change the menu through Edit Menu, Rex's week sheet, swaps and special meals, and each change publishes to main.
// A check that pins a dish to a day turned the DOOR tests check red on the next such change, though nothing was broken.
// This rehearses an ordinary menu change on a copy of today's files (tests/helpers/menu_churn.mjs says which) and runs
// every check that reads the published files. They must all stay green, so a check that pins a meal to its day fails
// here, on its own pull request, not on a publish weeks later.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { copyRepo, churnMenu, restampFlow, rehearse } from './helpers/menu_churn.mjs';

test('M-1 an ordinary menu change leaves every check on the published files green', { timeout: 320000 }, async (t) => {
  const dir = copyRepo();
  try {
    const did = churnMenu(dir);
    did.restamped = await restampFlow(dir);
    assert.ok(did.moved >= 80, 'every meal moved: ' + did.moved);
    assert.ok(did.replaced, 'the Vegetarian Chili lunch was found and replaced');
    const r = rehearse(dir);
    t.diagnostic('receipt restamped: ' + did.restamped + '; moved ' + did.moved + ' meals, replaced ' + did.replaced + ', swap ' + did.swapKey + ', special ' + did.specialKey
      + '; ' + r.files.length + ' files: ' + r.tail);
    assert.ok(r.files.length >= 50, 'the checks that read the published files were found: ' + r.files.length);
    assert.deepEqual(r.failed, [], 'these checks pin a meal to its day or a fact staff change on the menu (rule: '
      + 'docs/DOOR_LIVE_MENU_TESTS_PLAN_2026-12-04.md §2). ' + r.tail);
    assert.equal(r.status, 0, r.tail);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
