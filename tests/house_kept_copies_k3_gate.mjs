// tests/house_kept_copies_k3_gate.mjs — HOUSE shared storage plan, slice K3 (DOOR), the parts node can check.
// (conc-kitchen-house docs/HOUSE_SHARED_STORAGE_PLAN_2026-11-30.md §4.4; blocks/house_kept_copies.js, #155)
// Kitchen failure: a full browser storage leaves a kitchen computer offline with no recipe allergens or shared
// Library, or refuses a cook's Save. The behaviour (the move, offline reads, no IndexedDB, no key stored, DOOR's own
// last-accepted copy) runs in real Chromium: tests/browser/kept_copies_k3.mjs, in CI's browser step.
//   1. DOOR carries HOUSE's kept-copies block byte for byte (its pinned sha256), in a classic script above DOOR's code
//   2. nothing writes door_recipe_data_cache or door_shared_library_cache to browser storage any more; the old keys
//      stay in DOOR_EXPENDABLE_KEYS and are never retired keys (which delete at every boot, IndexedDB or not)
//   3. working data and the small, synchronously read sites copy stay in browser storage
//   4. the browser gate runs in CI
// Authored to fail on main aef5d8e (1, 2, 4).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace(/\r\n?/g, '\n');
const PINNED = 'a8befc56656726940b4a9239d5a040be95d7a35a0a12bb001929f1588fd54501'; // conc-kitchen-house blocks/README.md
const START = '/* HOUSE_TESTABLE_CORE_START kept-copies */', END = '/* HOUSE_TESTABLE_CORE_END kept-copies */';
const MOVED = ['door_recipe_data_cache', 'door_shared_library_cache'];
const listOf = (name) => { const m = new RegExp('const ' + name + ' = \\[([\\s\\S]*?)\\];').exec(html); assert.ok(m, 'missing ' + name); return m[1]; };

test('1. DOOR carries HOUSE’s kept-copies block byte for byte, in a classic script above DOOR’s code', () => {
  const a = html.indexOf(START), e = html.indexOf(END);
  assert.ok(a >= 0 && e > a && html.indexOf(START, a + 1) === -1, 'one block, with both markers');
  assert.equal(createHash('sha256').update(html.slice(a, e + END.length), 'utf8').digest('hex'), PINNED,
    'change the block in conc-kitchen-house blocks/ and every app together');
  const open = html.lastIndexOf('<script', a);
  assert.ok(!/type=["']module/.test(html.slice(open, html.indexOf('>', open))), 'a classic script');
  assert.ok(a < html.indexOf('(async function loadRecipeData()') && a < html.indexOf('(async function loadSharedLibrary()'), 'above its callers');
});

test('2. the moved copies are never written to browser storage, freed first, never retired', () => {
  for (const k of MOVED) {
    const writes = html.match(new RegExp("(setItem|doorSetItemSafe)\\(\\s*'" + k + "'", 'g')) || [];
    assert.equal(writes.length, 0, k + ' is not written to browser storage');
    assert.ok(listOf('DOOR_EXPENDABLE_KEYS').includes("'" + k + "'"), k + ' stays in DOOR_EXPENDABLE_KEYS');
    assert.ok(!listOf('DOOR_RETIRED_KEYS').includes(k), k + ' is never a retired key');
  }
  assert.match(html, /houseKeptCopyAdoptAll\(\[\{ file: url, storageKey: key \}\], \{ app: 'DOOR', accept: ok \}\)/, 'the old copies move in with the block');
  assert.match(html, /houseKeptCopyPut\(url, text, \{ app: 'DOOR' \}\)/, 'a live file is kept with DOOR’s last-accepted copy');
  assert.match(html, /houseKeptCopyRead\('DOOR', url, ok\)/, 'offline reads go through DOOR’s check');
});

test('3. working data and the sites copy stay in browser storage', () => {
  assert.match(html, /doorSetItemSafe\(DOOR_HOUSE_SITES_CACHE_KEY, JSON\.stringify\(live\)\)/, 'sites.json’s copy stays (read synchronously)');
  for (const k of ['concMenuBase', 'concUploadedMenu', 'concMenuChangeLog', 'concRegistryState']) {
    assert.ok(!new RegExp("houseKeptCopy\\w*\\([^)]*'" + k + "'").test(html), k + ' is working data, never a kept copy');
  }
});

test('4. the browser gate runs in CI', () => {
  const wf = fs.readFileSync(path.join(root, '.github/workflows/door-tests.yml'), 'utf8');
  assert.ok(wf.includes('tests/browser/kept_copies_k3.mjs'), 'kept_copies_k3 is in the browser step');
});
