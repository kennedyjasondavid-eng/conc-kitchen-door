// tests/browser/kept_copies_k3.mjs — HOUSE shared storage plan, slice K3 (DOOR's kept copies in the shared store).
// (conc-kitchen-house docs/HOUSE_SHARED_STORAGE_PLAN_2026-11-30.md §4.3–4.4; blocks/house_kept_copies.js, #155;
// Jason, 2026-11-30: "Open and merge PRs as needed to complete the work")
//
// Kitchen failure this prevents: a full browser storage leaves a kitchen computer offline with no recipe allergens or
// shared Library, or refuses a cook's Save. DOOR kept its copies of CODEX's recipe list (door_recipe_data_cache) and
// shared Library (door_shared_library_cache) in the 5M browser storage the four HOUSE apps share. They now live in
// HOUSE's shared IndexedDB store, read live → kept copy → built-in.
//   A. a boot with the old browser copies and no network moves them into the store (the same text), leaves none in
//      browser storage, and DOOR opens on them (its recipes and the Library's record)
//   B. the next boot with no network opens on the kept copies from the store
//   C. a live fetch keeps the file verbatim in the store and writes nothing to browser storage
//   D. IndexedDB unavailable: the old browser copies stay where they are and DOOR still opens on them offline; a live
//      fetch writes nothing new to browser storage
//   E. no connection key or token appears in any stored entry's key, source or text (this computer has a saved key)
//   F. a later shared copy DOOR refuses: DOOR opens on its own last-accepted copy
// Real Chromium and IndexedDB, on DOOR's Pages address (every request routed). Authored to fail on main aef5d8e.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const HTML = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const PAGE = 'https://kennedyjasondavid-eng.github.io/conc-kitchen-door/index.html';
const RECIPES_URL = 'https://kennedyjasondavid-eng.github.io/conc-recipe-hub/DOOR_RECIPE_DATA.json';
const LIBRARY_URL = 'https://kennedyjasondavid-eng.github.io/conc-recipe-hub/library_public.json';
const TOKEN = 'ghp_K3TESTTOKENk3testtokenK3TESTTOKEN1234';

const recipes = (name) => [{ recipeName: name, allergens: ['Soy (Soy Sauce)'], category: 'Main', stream: 'regular', recipeId: 'k3-' + name.length }];
const library = (name, generated) => ({ _meta: { version: 1, generated }, recipes: [{ recipeId: 'k3-lib', recipeName: name,
  door: { recipeName: name, allergens: ['Mustard (Dijon)'], category: 'Main', stream: 'regular', recipeId: 'k3-lib' } }] });
// The old browser copies, as DOOR wrote them (JSON.stringify of the parsed file).
const OLD_RECIPES = JSON.stringify(recipes('K3 Old Base Dish'));
const OLD_LIBRARY = JSON.stringify(library('K3 Old Library Stew', '2026-11-20T10:00:00Z'));
// The live files, as Pages serves them (pretty-printed: verbatim text must be kept, not a re-serialisation).
const LIVE_RECIPES = JSON.stringify(recipes('K3 Live Base Dish'), null, 2) + '\n';
const LIVE_LIBRARY = JSON.stringify(library('K3 Live Library Stew', '2026-11-29T10:00:00Z'), null, 2) + '\n';

let failures = 0;
function check(name, ok, detail) {
  if (ok) console.log('PASS ' + name);
  else { failures++; console.log('FAIL ' + name + (detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : '')); }
}

async function boot(ctx, { live = false, noIdb = false, seed = null } = {}) {
  const page = await ctx.newPage();
  if (noIdb) await page.addInitScript(() => { Object.defineProperty(window, 'indexedDB', { get() { return undefined; }, configurable: true }); });
  await page.route(/^https?:/, (r) => {
    const u = r.request().url();
    if (u.split('?')[0] === PAGE) return r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: HTML });
    if (live && u.split('?')[0] === RECIPES_URL) return r.fulfill({ status: 200, contentType: 'application/json', body: LIVE_RECIPES });
    if (live && u.split('?')[0] === LIBRARY_URL) return r.fulfill({ status: 200, contentType: 'application/json', body: LIVE_LIBRARY });
    return r.abort();
  });
  if (seed) {
    // Seed browser storage on the address before DOOR's scripts run.
    await page.addInitScript((s) => {
      if (sessionStorage.getItem('k3-seeded')) return;
      sessionStorage.setItem('k3-seeded', '1');
      for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v);
    }, seed);
  }
  page.on('pageerror', (e) => { failures++; console.log('FAIL page error ' + e.message); });
  await page.goto(PAGE);
  await page.waitForFunction(() => typeof _doorSharedLibrarySource !== 'undefined' && _doorSharedLibraryReceipt !== null && _recipeDataSource !== undefined, null, { timeout: 30000 });
  await page.waitForTimeout(1500);   // the kept-copy writes and the move settle
  return page;
}
const state = (page) => page.evaluate(() => ({
  recipeSource: _recipeDataSource, librarySource: _doorSharedLibrarySource,
  names: DOOR_RECIPE_DATA.map((r) => r.recipeName),
  oldRecipes: localStorage.getItem('door_recipe_data_cache'), oldLibrary: localStorage.getItem('door_shared_library_cache'),
  keys: Object.keys(localStorage),
}));
// Every entry in HOUSE's store, both object stores, raw.
const store = (page) => page.evaluate(() => new Promise((resolve) => {
  if (!window.indexedDB) return resolve(null);
  const req = indexedDB.open('house-kept-copies');
  req.onerror = () => resolve(null);
  req.onsuccess = () => {
    const db = req.result, out = {};
    const names = Array.from(db.objectStoreNames);
    if (!names.length) { db.close(); return resolve({}); }
    const tx = db.transaction(names, 'readonly');
    names.forEach((n) => { const g = tx.objectStore(n).getAll(); g.onsuccess = () => { out[n] = g.result; }; });
    tx.oncomplete = () => { db.close(); resolve(out); };
  };
}));
const entry = (s, file) => (s && s.files || []).find((e) => e.file === file);

const browser = await chromium.launch();
try {
  // A + B + C + E + F: one computer, one browser profile.
  const ctx = await browser.newContext();
  const seed = { door_recipe_data_cache: OLD_RECIPES, door_shared_library_cache: OLD_LIBRARY,
    'conc-door-connection-v2': JSON.stringify({ schemaVersion: 2, token: TOKEN, repo: 'kennedyjasondavid-eng/conc-kitchen-door', meta: {} }) };
  let page = await boot(ctx, { seed });
  let st = await state(page), s = await store(page);
  check('A. the old browser copies leave browser storage', st.oldRecipes === null && st.oldLibrary === null, st.keys);
  check('A. the store holds the same text', entry(s, 'conc-recipe-hub/DOOR_RECIPE_DATA.json')?.text === OLD_RECIPES &&
    entry(s, 'conc-recipe-hub/library_public.json')?.text === OLD_LIBRARY, s && Object.keys(s));
  check('A. DOOR opens on them offline', st.recipeSource === 'cached' && st.librarySource === 'cached' &&
    st.names.includes('K3 Old Base Dish') && st.names.includes('K3 Old Library Stew'), st);
  await page.close();

  page = await boot(ctx, {});
  st = await state(page);
  check('B. the next offline boot opens on the kept copies', st.recipeSource === 'cached' && st.librarySource === 'cached' &&
    st.names.includes('K3 Old Base Dish') && st.names.includes('K3 Old Library Stew') && st.oldRecipes === null && st.oldLibrary === null, st);
  await page.close();

  page = await boot(ctx, { live: true });
  st = await state(page); s = await store(page);
  check('C. live: DOOR uses the live files', st.recipeSource === 'live' && st.librarySource === 'live' &&
    st.names.includes('K3 Live Base Dish') && st.names.includes('K3 Live Library Stew'), st);
  check('C. live: the store keeps each file verbatim', entry(s, 'conc-recipe-hub/DOOR_RECIPE_DATA.json')?.text === LIVE_RECIPES &&
    entry(s, 'conc-recipe-hub/library_public.json')?.text === LIVE_LIBRARY);
  check('C. live: nothing written to browser storage', st.oldRecipes === null && st.oldLibrary === null, st.keys);
  const all = JSON.stringify(s);
  check('E. no key or token in any stored entry', !/ghp_|github_pat_|Bearer|token=|GHSAT/i.test(all) && !all.includes(TOKEN));
  check('E. sources carry no query', (s.files || []).concat(s.accepted || []).every((e) => !String(e.source || '').includes('?')),
    (s.files || []).map((e) => e.source));
  check('C. DOOR keeps its own last-accepted copy', (s.accepted || []).some((e) => e.app === 'DOOR' && e.file === 'conc-recipe-hub/library_public.json' && e.text === LIVE_LIBRARY));

  // F. another app stores a later Library DOOR can't read (no recipes list): DOOR opens on its own last-accepted copy.
  await page.evaluate((u) => houseKeptCopyPut(u, JSON.stringify({ _meta: { version: 2, generated: '2026-12-30T10:00:00Z' }, records: [] })), LIBRARY_URL);
  await page.close();
  page = await boot(ctx, {});
  st = await state(page); s = await store(page);
  check('F. the store holds the later copy DOOR refuses', /"records"/.test(entry(s, 'conc-recipe-hub/library_public.json')?.text || ''));
  check('F. DOOR opens on its own last-accepted Library', st.librarySource === 'cached' && st.names.includes('K3 Live Library Stew'), st);
  await page.close();
  await ctx.close();

  // D. IndexedDB unavailable.
  const ctx2 = await browser.newContext();
  page = await boot(ctx2, { noIdb: true, seed: { door_recipe_data_cache: OLD_RECIPES, door_shared_library_cache: OLD_LIBRARY } });
  st = await state(page);
  check('D. no IndexedDB: the old copies stay', st.oldRecipes === OLD_RECIPES && st.oldLibrary === OLD_LIBRARY);
  check('D. no IndexedDB: DOOR still opens on them offline', st.recipeSource === 'cached' && st.librarySource === 'cached' &&
    st.names.includes('K3 Old Base Dish') && st.names.includes('K3 Old Library Stew'), st);
  await page.close();
  await ctx2.close();
  const ctx3 = await browser.newContext();
  page = await boot(ctx3, { noIdb: true, live: true });
  st = await state(page);
  check('D. no IndexedDB: a live fetch writes nothing new to browser storage', st.recipeSource === 'live' && st.oldRecipes === null && st.oldLibrary === null, st.keys);
  await page.close();
  await ctx3.close();
} finally {
  await browser.close();
}
if (failures) { console.log(failures + ' failed'); process.exit(1); }
console.log('all passed');
