// tests/browser_published_fixture_gate.mjs — 2026-12-07 (docs/DOOR_LIVE_MENU_TESTS_PLAN_2026-12-04.md §7, "Left for its
// own slice"). Node lane; no browser.
//
// The browser gates in tests/browser/ act out scenarios on named meals. They used to load the live published files
// (menu_current.json, menu_overlay.json, door_state.json, ...) into the page, so a staff menu or resident change turned
// the next app PR red with nothing broken. They now start from one frozen publication, tests/fixtures/published_<date>/,
// read through tests/helpers/published.mjs. This gate holds them to it:
//   BF-1  no browser gate reads a live root file directly (readFileSync, a J()/read() helper or a readdirSync of the
//         root), apart from the two by-hand census tools named below;
//   BF-2  live() (a live root file, for a rule over every published meal) is used only where this gate names it;
//   BF-3  the frozen files are the ones its README lists, byte for byte (never edited by hand);
//   BF-4  the frozen files are one coherent publication, by DOOR's own flow validator (scripts/check_published_flow.mjs);
//   BF-5  the helper refuses a file the frozen publication does not hold: it never falls back to the live file.
// scripts/browser_churn_rehearsal.mjs (by hand, with a browser) is the proof that the scenario gates no longer move with
// the live files: it rehearses a menu and resident day on a copy and runs every browser gate CI lists.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('../', import.meta.url));
const browserDir = path.join(repo, 'tests', 'browser');
// Whole files that read the live files on purpose: by-hand tools that describe today's publication, never run in CI.
const LIVE_TOOLS = {
  'flag_resident_census.mjs': 'a census of where meal flags come from and what the resident data says today',
  'routing_replay.mjs': 'replays today\'s publication: the page\'s routing must equal the published routing_by_meal.json',
};
// live() inside a scenario gate: a rule checked over every published meal (docs/DOOR_LIVE_MENU_TESTS_PLAN_2026-12-04.md §2).
const LIVE_RULES = {
  'halal_plate_a5.mjs': '1a to 1c: every served vegan and halal plate prints a line; every "not recorded" plate is a typed halal dish',
  'a4_sort_allergens.mjs': '1: the sort list follows the rule and names no meal mark',
};
const helper = () => import('./helpers/published.mjs');
const rootJson = () => fs.readdirSync(repo).filter((n) => n.endsWith('.json'));
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

test('BF-1 no browser gate reads a live root file directly', () => {
  const names = [...new Set([...rootJson(), 'menu_current.json', 'menu_overlay.json', 'door_state.json', 'routing_by_meal.json',
    'registry_summary.json', 'meal_swaps.json', 'special_meals.json'])];
  const named = new RegExp(String.raw`\b(?:readFileSync|J|read|sourceRead)\(\s*['"\`](?:\./)?(?:` + names.map(esc).join('|') + String.raw`)['"\`]`);
  const wholeRoot = /readdirSync\(\s*(?:root|ROOT|repo|'\.'|"\."|process\.cwd\(\))\s*\)/;
  const bad = [];
  for (const f of fs.readdirSync(browserDir).filter((n) => n.endsWith('.mjs'))) {
    if (LIVE_TOOLS[f]) continue;
    fs.readFileSync(path.join(browserDir, f), 'utf8').split('\n').forEach((line, i) => {
      // the one authoring path that rebuilds a publication from a named commit (ANAPH_BINDING_BASE_REF) is not a live read
      const l = line.replace("baseline?Object.fromEntries(fs.readdirSync(root).filter(n=>n.endsWith('.json')).map(n=>[n,sourceRead(n)])):", '');
      if (named.test(l) || wholeRoot.test(l)) bad.push(f + ':' + (i + 1) + '  ' + line.trim().slice(0, 140));
    });
  }
  assert.deepEqual(bad, [], 'a browser gate reads the live published files; start it from the frozen publication '
    + '(tests/helpers/published.mjs published()/publishedFiles()), or, for a rule over every published meal, use live() and name it in LIVE_RULES');
});

test('BF-2 live() is used only for the rules this gate names', () => {
  const bad = [];
  for (const f of fs.readdirSync(browserDir).filter((n) => n.endsWith('.mjs'))) {
    const src = fs.readFileSync(path.join(browserDir, f), 'utf8');
    if (/\blive\(\s*['"]/.test(src) && !LIVE_RULES[f] && !LIVE_TOOLS[f]) bad.push(f);
  }
  assert.deepEqual(bad, []);
  for (const f of Object.keys(LIVE_RULES)) assert.match(fs.readFileSync(path.join(browserDir, f), 'utf8'), /\blive\('menu_current\.json'\)/, f + ' reads its rule on the live menu');
});

test('BF-3 the frozen files are the ones the README lists, byte for byte', async () => {
  const { publishedDir, publishedNames } = await helper();
  const readme = fs.readFileSync(path.join(publishedDir, 'README.md'), 'utf8');
  const listed = Object.fromEntries([...readme.matchAll(/^\| `([^`]+\.json)` \| `([0-9a-f]{64})` \|$/gm)].map((m) => [m[1], m[2]]));
  assert.deepEqual(publishedNames(), Object.keys(listed).sort(), 'the folder holds exactly the files its README lists');
  for (const n of publishedNames()) {
    const sha = createHash('sha256').update(fs.readFileSync(path.join(publishedDir, n))).digest('hex');
    assert.equal(sha, listed[n], n + ' was changed by hand: a frozen publication is copied whole, never edited');
  }
  for (const n of ['menu_current.json', 'menu_overlay.json', 'door_state.json', 'routing_by_meal.json', 'registry_summary.json',
    'meal_swaps.json', 'meal_swaps_reverted.json', 'special_meals.json', 'special_meals_removed.json', 'door_flow_publication.json',
    'recent_log.json', 'learned_nr.json', 'custom_tag_rules.json']) assert.ok(listed[n], 'the frozen publication holds ' + n);
});

test('BF-4 the frozen files are one coherent publication (DOOR\'s own flow validator)', async () => {
  const { publishedFiles } = await helper();
  const { validatePublishedFlow } = await import('../scripts/check_published_flow.mjs');
  const files = publishedFiles();
  const html = fs.readFileSync(path.join(repo, 'index.html'), 'utf8').replace(/\r\n?/g, '\n');
  const exported = Date.parse(files['menu_current.json']._meta.exported);
  const r = await validatePublishedFlow(files, { html, now: exported + 3600000 });
  assert.deepEqual(r, { ok: true, mode: 'active' });
  const stamp = JSON.stringify(files['menu_current.json']._meta.flow);
  for (const n of ['menu_overlay.json', 'registry_summary.json', 'routing_by_meal.json', 'door_state.json']) {
    assert.equal(JSON.stringify(files[n]._meta.flow), stamp, n + ' carries the same flow receipt');
  }
});

test('BF-5 the helper refuses a file the frozen publication does not hold', async () => {
  const { published } = await helper();
  assert.throws(() => published('not_a_published_file.json'), /not in the frozen publication/);
  assert.throws(() => published('../../menu_current.json'), /not in the frozen publication/);
  assert.equal(typeof published('menu_current.json').menu, 'object');
});
