// Public transport gate: exercise the actual boot loader without credentials/network.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const declaration = html.match(/^const DOOR_SHARED_LIBRARY_URL = .+;$/m)[0];
const start = html.indexOf('(async function loadSharedLibrary()');
assert.ok(start >= 0);
const loader = html.slice(start, html.indexOf('})();', start) + 5);
const expected = 'https://kennedyjasondavid-eng.github.io/conc-recipe-hub/library_public.json';
const sample = { _meta: { version: 1 }, recipes: [{ recipeName: 'Corn rice', door: { recipeName: 'Corn rice', category: 'starch_side', stream: 'vegan', allergens: ['Corn'], veganFriendly: null, removedAllergens: ['Milk'] } }, { recipeName: 'Old mix', removed: true }] };
const plain = x => JSON.parse(JSON.stringify(x));
// Re-pinned 2026-11-30 (K3, HOUSE shared storage plan §4.4): the live file is kept verbatim in HOUSE's shared store
// (houseKeptCopyPut, DOOR's last-accepted copy too), never in browser storage; offline, the kept copy is read first,
// then an old browser copy that hasn't moved. DOOR's helpers run as written; the store is a stand-in map here (the
// real IndexedDB path runs in tests/browser/kept_copies_k3.mjs).
const helperStart = html.indexOf('function doorKeptParse(');
const helpers = html.slice(helperStart, html.indexOf('/* DOOR_TESTABLE_CORE_START shared-recipes */', helperStart));
async function boot(fetch, cached = null, kept = null) {
  const saved = new Map(cached ? [['door_shared_library_cache', JSON.stringify(cached)]] : []);
  const store = new Map(kept ? [[expected, JSON.stringify(kept)]] : []);
  const c = vm.createContext({ fetch, AbortController, setTimeout, clearTimeout, console: { info() {} },
    localStorage: { getItem: k => saved.get(k) || null, setItem: (k, v) => saved.set(k, v), removeItem: k => saved.delete(k) },
    houseKeptCopyPut: async (url, text) => { store.set(url, text); return 'stored'; },
    houseKeptCopyRead: async (app, url, ok) => (store.has(url) && ok(store.get(url)) ? { text: store.get(url), from: 'shared' } : null),
    houseKeptCopyAdoptAll: async () => ['none'],
    _doorSharedLibrary: null, _doorSharedLibrarySource: 'none', _doorApplySharedRecipes() { c.applied++; }, applied: 0 });
  await vm.runInContext(declaration + '\nconst DOOR_RECIPE_DATA_URL = "x";\n' + helpers + '\n' + loader, c);
  await new Promise(r => setTimeout(r, 20));   // the kept-copy write settles
  return { c, saved, store };
}
test('DOOR points to the public recipe projection on existing Pages', () => {
  assert.equal(vm.runInNewContext(declaration + '\nDOOR_SHARED_LIBRARY_URL'), expected);
});
test('anonymous boot reads and caches all projected safety fields, without a key', async () => {
  const calls = [];
  const { c, saved, store } = await boot(async (url, init) => { calls.push({ url, init }); return { ok: true, text: async () => JSON.stringify(sample, null, 2) }; });
  assert.equal(calls.length, 1);
  assert.equal(new URL(calls[0].url).pathname.split('/').pop(), 'library_public.json');
  assert.equal(calls[0].init.cache, 'no-store');
  assert.equal(calls[0].init.headers, undefined);
  assert.deepEqual(plain(c._doorSharedLibrary), sample);
  assert.equal(store.get(expected), JSON.stringify(sample, null, 2), 'kept verbatim in the shared store');
  assert.equal(saved.get('door_shared_library_cache'), undefined, 'nothing written to browser storage');
  assert.equal(c._doorSharedLibrarySource, 'live');
  assert.equal(c.applied, 1);
});
test('an unavailable public file keeps the last shared copy and reapplies it', async () => {
  for (const [cached, kept] of [[null, sample], [sample, null]]) {   // the kept copy, or an old browser copy not yet moved
    const { c } = await boot(async () => ({ ok: false, status: 503 }), cached, kept);
    assert.deepEqual(plain(c._doorSharedLibrary), sample);
    assert.equal(c._doorSharedLibrarySource, 'cached');
    assert.equal(c.applied, 1);
  }
});
