// tests/browser_published_fixture_gate.mjs — 2026-12-07 (docs/DOOR_LIVE_MENU_TESTS_PLAN_2026-12-04.md §7, "Left for its
// own slice"). Node lane; no browser.
//
// The browser gates in tests/browser/ act out scenarios on named meals. They used to load the live published files
// (menu_current.json, menu_overlay.json, door_state.json, ...) into the page, so a staff menu or resident change turned
// the next app PR red with nothing broken. They now start from one frozen publication, tests/fixtures/published_<date>/,
// read through tests/helpers/published.mjs. This gate holds them to it:
//   BF-1  every filesystem read in the browser gates, and in the local modules they import, is on a reviewed list
//         (ALLOWED_READS, each with its reason), so a new read of a live root file cannot slip in under another spelling;
//   BF-1b and none reaches a root file through a generic reader (J(), read()), a JSON import or a readdir of the root.
//         The two by-hand census tools named below are left out of both;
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
  'a3a_dish_owns_allergens.mjs': '1a, 2a, 2b: what Save would write loses no allergen on any published meal; the boxes hold the meal ticks',
};
const helper = () => import('./helpers/published.mjs');
const rootJson = () => fs.readdirSync(repo).filter((n) => n.endsWith('.json'));
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Every filesystem read in the browser gates and the helpers they import, by its argument as written (whitespace
// folded), with why it is not a live published file. A new read fails BF-1 until it is added here, with its reason.
const ALLOWED_READS = {
  "readFileSync(XLSX_JS, 'utf8')": 'B30b: the pinned workbook library from node_modules, served for the CDN',
  "readFileSync(JSZIP_JS, 'utf8')": 'B30b: the pinned zip library from node_modules, served for the CDN',
  'readFileSync(wbFile)': 'B30b: the workbook the page just downloaded (invented residents)',
  'readFileSync(zipFile)': 'B30b: the zip the page just downloaded (invented residents)',
  "readFileSync('index.html')": 'the app under test',
  "readFileSync(new URL('index.html', ROOT), 'utf8')": 'the app under test',
  "readFileSync(path.join(ROOT, 'index.html'), 'utf8')": 'the app under test',
  "readFileSync(new URL(FILE),'utf8')": 'the app under test (HOUSE_FLOW_HTML or the pre-activation copy)',
  "readFileSync(new URL(file),'utf8')": 'the app under test (HOUSE_FLOW_HTML or the pre-activation copy)',
  "readFileSync(process.env.DOOR_GATE_HTML || path.join(root, 'index.html'), 'utf8')": 'the app under test',
  "readFileSync(source, 'utf8')": 'the app under test (DOOR_GATE_HTML or index.html; two_lists_m reads its words)',
  "readFileSync(resolve(root, 'index.html'), 'utf8')": 'the app under test (copied with activation blanked)',
  "readFileSync(smokeFile, 'utf8')": 'tests/door-smoke.mjs, for its extractor',
  "readFileSync(path.resolve('../conc-kitchen-expo/index.html'), 'utf8')": 'EXPO, beside DOOR',
  "readFileSync(new URL('../conc-recipe-hub/DOOR_RECIPE_DATA.json', ROOT), 'utf8')": 'CODEX, beside DOOR (by-hand tool)',
  "readFileSync(resolve(root,'.github/workflows/pages.yml'),'utf8')": 'the Pages workflow',
  "readFileSync(resolve(libs,'jszip.min.js'),'utf8')": 'a library the page loads',
  "readFileSync(resolve(libs,'xlsx.bundle.min.js'),'utf8')": 'a library the page loads',
  "readFileSync(process.env.REX_XLSX_JS, 'utf8')": 'a library the page loads',
  "readFileSync('tests/fixtures/codex_door_recipe_data_2026-11-29_184c0a6.json', 'utf8')": 'a fixture',
  "readFileSync('tests/fixtures/manual_alt_lookup_2026-11-17.json','utf8')": 'a fixture',
  "readFileSync('tests/fixtures/plain_plate_roster_2026-11-17.json','utf8')": 'a fixture',
  "readFileSync('tests/fixtures/house_plates_library_2026-12-08.json','utf8')": 'a fixture',   // 2026-12-08 (two lists s2): the frozen Library house plates
  "readFileSync(new URL(f, ROOT), 'utf8')": 'J(f): fixtures only here; a root name through J() fails the name check below',
  "readFileSync(path.join(root,n),'utf8')": 'read(n): fixtures only here; a root name through read() fails the name check below',
  "readFileSync(path.join(captured,'current-DOOR_RECIPE_DATA.json'),'utf8')": 'a captured CODEX catalogue (authoring env)',
  "readFileSync(path.join(captured,'current-library_public.json'))": 'a captured CODEX catalogue (authoring env)',
  "readFileSync(path.join(captured,'current-library_public.json'),'utf8')": 'a captured CODEX catalogue (authoring env)',
  "readFileSync(path.join(captured,'current-pages_provenance.json'),'utf8')": 'a captured CODEX catalogue (authoring env)',
  "readFileSync(path.join(dir,'current-DOOR_RECIPE_DATA.json'),'utf8')": 'a captured CODEX catalogue (authoring env)',
  "readFileSync(path.join(dir,'current-library_public.json'))": 'a captured CODEX catalogue (authoring env)',
  "readFileSync(path.join(dir,'current-pages_provenance.json'),'utf8')": 'a captured CODEX catalogue (authoring env)',
  'readdirSync(root)': 'only on the ANAPH_BINDING_BASE_REF authoring path, checked line by line below',
};
const READ_CALL = /\b(readFileSync|readFile|readdirSync|readdir|createReadStream|openSync|existsSync|statSync|cpSync|copyFileSync|opendirSync)\s*\(/g;
// Each read call with its whole argument, across lines; line comments are left out.
function readsIn(src) {
  const code = src.replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1');
  const out = [];
  for (const m of code.matchAll(READ_CALL)) {
    let i = m.index + m[0].length, depth = 1, q = null;
    for (; i < code.length && depth > 0; i++) {
      const c = code[i];
      if (q) { if (c === '\\') i++; else if (c === q) q = null; continue; }
      if (c === "'" || c === '"' || c === '`') q = c; else if (c === '(') depth++; else if (c === ')') depth--;
    }
    out.push(m[1] + '(' + code.slice(m.index + m[0].length, i - 1).replace(/\s+/g, ' ').trim() + ')');
  }
  return out;
}
// The browser gates (not the by-hand tools) and every local module they import, followed through.
function scanned() {
  const seen = new Set(), queue = fs.readdirSync(browserDir).filter((n) => n.endsWith('.mjs') && !LIVE_TOOLS[n]).map((n) => path.join(browserDir, n));
  while (queue.length) {
    const file = queue.shift();
    if (seen.has(file) || file === path.join(repo, 'tests', 'helpers', 'published.mjs')) continue;
    seen.add(file);
    const src = fs.readFileSync(file, 'utf8');
    for (const m of src.matchAll(/(?:from\s*|import\(\s*)['"](\.{1,2}\/[^'"?]+\.mjs)/g)) queue.push(path.resolve(path.dirname(file), m[1]));
  }
  return [...seen].sort();
}

test('BF-1 every read in the browser gates and their helpers is one this gate knows, and none is a live root file', () => {
  const files = scanned();
  assert.ok(files.length > 70, 'the browser gates and their helpers were found: ' + files.length);
  const unknown = [];
  for (const f of files) for (const r of readsIn(fs.readFileSync(f, 'utf8'))) if (!ALLOWED_READS[r]) unknown.push(path.relative(repo, f) + '  ' + r.slice(0, 160));
  assert.deepEqual(unknown, [], 'a browser gate reads a file this gate does not know; a live published file must come from '
    + 'tests/helpers/published.mjs (published()/publishedFiles(), or live() for a rule named in LIVE_RULES); anything else goes in ALLOWED_READS with its reason');
});

test('BF-1b no root file through a generic reader, a JSON import or a readdir of the root', () => {
  const names = [...new Set([...rootJson(), 'menu_current.json', 'menu_overlay.json', 'door_state.json', 'routing_by_meal.json',
    'registry_summary.json', 'meal_swaps.json', 'special_meals.json'])];
  const named = new RegExp(String.raw`\b(?:readFileSync|readFile|J|read|sourceRead)\(\s*(?:new URL\(\s*|path\.(?:join|resolve)\([^,]*,\s*)?['"\`](?:\.{0,2}/)*(?:` + names.map(esc).join('|') + String.raw`)['"\`]`);
  const jsonImport = new RegExp(String.raw`(?:from|import\()\s*['"](?:\.{1,2}/)+(?:` + names.map(esc).join('|') + String.raw`)['"]`);
  const bad = [];
  for (const f of scanned()) {
    const code = fs.readFileSync(f, 'utf8').replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1').replace(/\s*\n\s*/g, ' ');
    // the one authoring path that rebuilds a publication from a named commit (ANAPH_BINDING_BASE_REF) is not a live read
    const c = code.replace("baseline?Object.fromEntries(fs.readdirSync(root).filter(n=>n.endsWith('.json')).map(n=>[n,sourceRead(n)])):", '');
    if (named.test(c) || jsonImport.test(c) || /readdirSync\(\s*root\s*\)/.test(c)) bad.push(path.relative(repo, f));
  }
  assert.deepEqual(bad, [], 'these read a live root file; start them from tests/helpers/published.mjs');
});

test('BF-2 live() is used only for the rules this gate names', () => {
  const bad = [];
  for (const f of fs.readdirSync(browserDir).filter((n) => n.endsWith('.mjs'))) {
    const src = fs.readFileSync(path.join(browserDir, f), 'utf8');
    if (/\blive\(/.test(src.replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1')) && !LIVE_RULES[f] && !LIVE_TOOLS[f]) bad.push(f);
  }
  assert.deepEqual(bad, []);
  for (const f of Object.keys(LIVE_RULES)) {
    const src = fs.readFileSync(path.join(browserDir, f), 'utf8');
    assert.match(src, /\blive\('menu_current\.json'\)/, f + ' reads its rule on the live menu');
    // the live page (today) runs the named rule only, once; every scenario runs on the frozen page
    const onLive = (src.match(/\btoday\.(\w+)/g) || []).filter((x) => x !== 'today.close');
    assert.equal(onLive.length, 1, f + ': the live page runs one block, the rule; a scenario on it would move with the live files');
  }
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
  // now is the publication time: the validator stamps a live read with it, so any finite time gives the same answer,
  // and a fixed one keeps the check independent of the clock.
  const r = await validatePublishedFlow(files, { html, now: Date.parse(files['menu_current.json']._meta.exported) });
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
