// tests/house_storage_alarm_a1_gate.mjs — HOUSE shared storage plan, slice A1 (DOOR's copy of the storage alarm).
// (conc-kitchen-house docs/HOUSE_SHARED_STORAGE_PLAN_2026-11-30.md §8, ruling Q-H; blocks/house_storage_alarm.js,
// merged in conc-kitchen-house#155 1197a3a; Jason, 2026-11-30: "Open and merge PRs as needed to complete the work")
//
// Kitchen failure this prevents: DOOR, EXPO, HUB and CODEX share one browser allowance. It filled on Jason's Edge on
// 2026-11-30 with no warning, and a cook's Save was the first sign. The alarm says so before then, in the same words
// and numbers (characters) in all four apps:
//   1. DOOR carries HOUSE's storage-alarm block byte for byte (its pinned sha256), in a classic script above DOOR's code
//   2. a storage seeded to 60% shows nothing: no Settings line, nothing on screen
//   3. at 78%: the quiet line in DOOR Settings ("… 78% full (…). Nothing is lost yet; tell Jason."), nothing on screen
//   4. at 90%: the line on the screen in use, naming the three largest items, once a day per computer; Settings shows
//      it too; the next day it shows again
//   5. the owner table puts the door_* items HUB writes under HUB, and DOOR's own under DOOR
//   6. wiring: DOOR runs the check at boot, when Settings opens, when the tab comes back into view and hourly; the bar
//      sits under DOOR's dialogs (review fold)
// Authored to fail on main 4b4af17 (1–4, 6; 5 reads the block, so it fails there too).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace(/\r\n?/g, '\n');
const PINNED = '55eb9da2b6bfc9a296848445b870fa66eec9417fb804bd66c7746a01110c6d3d'; // conc-kitchen-house blocks/README.md
const NAME = 'storage-alarm';
const START = `/* HOUSE_TESTABLE_CORE_START ${NAME} */`, END = `/* HOUSE_TESTABLE_CORE_END ${NAME} */`;
const LIMIT = 5242880;

function block() {
  const a = html.indexOf(START), e = html.indexOf(END);
  assert.ok(a >= 0 && e > a && html.indexOf(START, a + 1) === -1, 'one storage-alarm block, with both markers');
  return html.slice(a, e + END.length);
}
function fnSrc(name) {
  const m = new RegExp('function\\s+' + name + '\\s*\\(').exec(html);
  assert.ok(m, 'missing function ' + name);
  let depth = 0, i = html.indexOf('{', m.index);
  for (; i < html.length; i++) {
    if (html[i] === '{') depth++;
    else if (html[i] === '}') { depth--; if (depth === 0) break; }
  }
  return html.slice(m.index, i + 1);
}

// A Web Storage stand-in with length and key(i), as houseStorageReading walks it.
function storage(items) {
  const store = new Map(Object.entries(items));
  return {
    get length() { return store.size; },
    key: (i) => Array.from(store.keys())[i] ?? null,
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)); },
    removeItem: (k) => { store.delete(k); },
  };
}
// Items from each app, together `pct` of the allowance in characters (key plus value).
function seeded(pct) {
  const target = Math.ceil(LIMIT * pct / 100);
  const share = { concRecipeLibrary: 0.34, concMenuChangeLog: 0.27, pp_autosave: 0.22, door_routing_cache: 0.12, conc_selected_site: 0 };
  const items = {}; let used = 0;
  for (const [k, f] of Object.entries(share)) {
    const n = f ? Math.floor(target * f) - k.length : 7;
    items[k] = f ? 'x'.repeat(n) : 'rexdale';
    used += k.length + items[k].length;
  }
  items.door_menu_rexdale_current_cache = 'y'.repeat(target - used - 'door_menu_rexdale_current_cache'.length);
  return storage(items);
}

function makeBox() {
  const els = {
    'settings-storage-note': { id: 'settings-storage-note', textContent: '', style: { display: 'none' }, setAttribute() {} },
  };
  const body = { children: [], appendChild(el) { this.children.push(el); if (el.id) els[el.id] = el; return el; } };
  const document = {
    visibilityState: 'visible', body,
    getElementById: (id) => els[id] || null,
    createElement: (tag) => {
      const el = { tagName: tag.toUpperCase(), id: '', textContent: '', innerHTML: '', style: {}, dataset: {}, children: [], attrs: {},
        setAttribute(k, v) { this.attrs[k] = v; }, appendChild(c) { this.children.push(c); return c; },
        remove() { const i = body.children.indexOf(this); if (i >= 0) body.children.splice(i, 1); delete els[this.id]; },
        querySelector() { return null; }, addEventListener() {} };
      return el;
    },
  };
  const box = { console: { log() {}, info() {}, warn() {}, error() {} }, Math, Date, String, Number, Object, Array, Promise, JSON, document };
  vm.createContext(box);
  vm.runInContext([block(), fnSrc('doorShowStorageBanner'), fnSrc('doorStorageAlarm')].join('\n'), box, { filename: 'index.html#storage-alarm' });
  box.__els = els;
  return box;
}
const banner = (box) => box.__els['door-storage-banner'] || null;
const bannerText = (box) => { const b = banner(box); if (!b) return ''; return [b.textContent, ...(b.children || []).map((c) => c.textContent || '')].join(' '); };
const NOV30 = new Date(2026, 10, 30, 9, 0, 0);
const DEC1 = new Date(2026, 11, 1, 9, 0, 0);

test('1. DOOR carries HOUSE’s storage-alarm block byte for byte, in a classic script above DOOR’s code', () => {
  const b = block();
  assert.equal(createHash('sha256').update(b, 'utf8').digest('hex'), PINNED, 'change the block in conc-kitchen-house blocks/ and every app together');
  const at = html.indexOf(START);
  const scriptOpen = html.lastIndexOf('<script', at);
  assert.ok(!/type=["']module/.test(html.slice(scriptOpen, html.indexOf('>', scriptOpen))), 'a classic script, not a module');
  assert.ok(at < html.indexOf("const DOOR_APP_VERSION = "), 'the block comes before DOOR’s own code');
});

test('2. at 60%: nothing in Settings, nothing on screen', () => {
  const box = makeBox();
  const r = box.doorStorageAlarm({ storage: seeded(60), now: NOV30 });
  assert.equal(r.level, 'none');
  assert.equal(Math.floor(r.percent), 60);
  assert.equal(box.__els['settings-storage-note'].style.display, 'none');
  assert.equal(box.__els['settings-storage-note'].textContent, '');
  assert.equal(banner(box), null);
});

test('3. at 78%: the quiet line in DOOR Settings, nothing on screen', () => {
  const box = makeBox();
  const ls = seeded(78);
  const r = box.doorStorageAlarm({ storage: ls, now: NOV30 });
  assert.equal(r.level, 'quiet');
  const note = box.__els['settings-storage-note'];
  assert.notEqual(note.style.display, 'none', 'the Settings line shows');
  assert.match(note.textContent, /^Browser storage on this computer is 78% full \(CODEX 26%, DOOR 21%, EXPO 17%, HUB 1[34]%\)\. Nothing is lost yet; tell Jason\.$/);
  assert.doesNotMatch(note.textContent, /Largest:/);
  assert.equal(banner(box), null, 'nothing on the screen in use');
  assert.equal(ls.getItem('house_storage_alarm_shown'), null, 'the day is not used up');
});

test('4. at 90%: the line on the screen in use, naming the three largest items, once a day per computer', () => {
  const box = makeBox();
  const ls = seeded(90);
  const r = box.doorStorageAlarm({ storage: ls, now: NOV30 });
  assert.equal(r.level, 'screen');
  assert.ok(banner(box), 'the on-screen line shows');
  const t = bannerText(box);
  assert.match(t, /Browser storage on this computer is 90% full \(.*\)\. Nothing is lost yet; tell Jason\. Largest: concRecipeLibrary \(CODEX, [\d,]+ characters\), concMenuChangeLog \(DOOR, [\d,]+ characters\), pp_autosave \(EXPO, [\d,]+ characters\)\./);
  assert.equal(banner(box).attrs.role, 'alert');
  assert.match(box.__els['settings-storage-note'].textContent, /90% full/, 'Settings shows it too');
  // the same day, on this computer: nothing more on screen (another app or tab already showed it)
  banner(box).remove();
  const again = box.doorStorageAlarm({ storage: ls, now: NOV30 });
  assert.equal(again.onScreen, false);
  assert.equal(banner(box), null, 'once a day per computer');
  assert.match(box.__els['settings-storage-note'].textContent, /90% full/, 'Settings keeps the line');
  // the next day it shows again
  box.doorStorageAlarm({ storage: ls, now: DEC1 });
  assert.ok(banner(box), 'the next day it shows again');
  // falling back under 70% clears Settings
  box.doorStorageAlarm({ storage: seeded(60), now: DEC1 });
  assert.equal(box.__els['settings-storage-note'].style.display, 'none');
});

test('5. the owner table puts the door_* items HUB writes under HUB, and DOOR’s own under DOOR', () => {
  const box = makeBox();
  const own = (k) => box.houseStorageOwner(k);
  for (const k of ['door_routing_cache', 'door_routing_cache_at', 'door_registry_cache', 'door_recipe_prod_cache',
    'door_recipe_prod_records_cache', 'door_menu_rexdale_current_cache']) assert.equal(own(k), 'HUB', k);
  for (const k of ['door_recipe_data_cache', 'door_house_sites_cache', 'door_shared_library_cache', 'concMenuChangeLog',
    'concMenuBase', 'concRegistryState', 'concPublishOutbox', 'conc-door-settings', 'conc_selected_site']) assert.equal(own(k), 'DOOR', k);
  assert.equal(own('house_storage_alarm_shown'), 'HOUSE');
});

test('6. wiring: DOOR runs the check at boot and when Settings opens; Settings has the line’s place', () => {
  assert.match(html, /<div id="settings-storage-note"[^>]*role="status"/, 'the Settings line’s place, announced politely');
  assert.match(html, /window\.addEventListener\('DOMContentLoaded', \(\) => setTimeout\(doorStorageAlarm, \d+\)\);/, 'the check runs at boot');
  assert.match(fnSrc('loadSettings'), /doorStorageAlarm\(\)/, 'and when Settings opens');
  // Review fold: a long-open tab checks again when it comes back into view and hourly; the bar sits under DOOR's dialogs.
  assert.match(html, /document\.addEventListener\('visibilitychange', function\(\) \{ if \(document\.visibilityState === 'visible'\) doorStorageAlarm\(\); \}\);/, 'again when the tab is in view');
  assert.match(html, /setInterval\(doorStorageAlarm, 3600000\);/, 'and once an hour');
  assert.match(fnSrc('doorShowStorageBanner'), /z-index:150;/, 'under DOOR’s dialogs (z-index 200)');
});
