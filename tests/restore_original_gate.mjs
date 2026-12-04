// C2a (2026-11-06): historical decisions below use fixed menu inputs; production code still executes.
// Active-menu structural, routing-oracle and privacy checks remain separate. See docs/C2A_COVERAGE_MAP_2026-11-06.md.
// tests/restore_original_gate.mjs — putting a meal back means the meal as it was before its first change (2026-10-19).
// Jason, 2026-10-19, on what "the original" should mean: "A, go ahead and build it" (the meal before its first change).
// Revert to Original (the meal panel), Reset to Original (Edit Menu) and ↩ Undo Last deleted the change and fell back to
// the base menu. Every DOOR computer's base is the last published menu_current.json, and Make Permanent and Edit Menu's
// save publish at once, so from that computer's next load (and on every other computer) the base held the change:
// putting the meal back did nothing, the meal stopped reading as changed, and Reset's question named the changed meal on
// both sides. ↩ Undo Last cleared a legacy store the Edit Menu save no longer writes, so it never undid a meal change.
// Checks, on the published menu and overlay (Wk3 TUE dinner, Caribbean Chicken Curry, Naan):
//   1. Make Permanent keeps the meal as it was; after the publish and the next load, Revert to Original puts it all
//      back, names it, sends it, and the plating sheet prints it
//   2. the other computer, its base the published change, puts it back from the copy the overlay brought; the first
//      computer takes the restore at its next load
//   3. the banner's Make Permanent, Edit Menu's save and Edit Flags keep the copy; a later change keeps the first; a
//      meal changed back by hand drops it; Reset to Original puts it back and names it
//   4. ↩ Undo Last undoes only the latest change, from the copy saved with it; it refuses a meal that changed since,
//      and a change saved before the copies
//   5. no saved original: Revert to Original says so, changes nothing and offers Edit Menu
//   6. the copy stays DOOR's: never in menu_current.json, no publish stop, editor-only on the P4 list; the change log
//      keeps copies on its newest entries; a workbook import starts fresh
// Authored to fail on ce6a9fa (1–6). Env: RESTORE_ORIGINAL_ROOT (another checkout's directory).
// Re-pinned 2026-11-19 (Edit Menu redesign S6b, D5): the meal panel (Make Permanent, Edit Flags, Revert to Original) is
// retired. Its checks moved to the one meal view: an every-week change is Edit Menu's Save (_finishMenuSave, which keeps
// the copy with doorNoteMealChange), a tick-only change is the same Save with the dishes as they are, Revert to Original
// is the footer's "Put back the original" (revertMenuEdit -> doorRestoreMealOriginal), and a one-time swap is taken back
// from the Active Swaps banner (revertSwapFromBanner). Every assertion keeps its intent.
import test from 'node:test';
import { historical, regressionResidents, copy } from './helpers/historical_menu.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = process.env.RESTORE_ORIGINAL_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').replace(/\r\n?/g, '\n');
const json = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
function between(a, b) { const s = html.indexOf(a); assert.ok(s >= 0, 'missing ' + a); const e = html.indexOf(b, s); assert.ok(e > s, 'missing ' + b); return html.slice(s, e); }
function fn(name) { return (html.includes('async function ' + name + '(') ? 'async ' : '') + between('function ' + name + '(', '\n}\n') + '\n}\n'; }
const lineOf = (prefix) => { const s = html.indexOf(prefix); assert.ok(s >= 0, 'missing ' + prefix); return html.slice(s, html.indexOf('\n', s)) + '\n'; };
const out = (v) => JSON.parse(JSON.stringify(v));

const CORE = between('/* DOOR_TESTABLE_CORE_START publish-validation */', '/* DOOR_TESTABLE_CORE_END publish-validation */');
const PARTS_SRC = lineOf('const DOOR_KITCHEN_ALT_FIELDS = ') + between('const DOOR_DISH_PART_EMPTY = ', '\nfunction doorEmptyDishParts(') + '\n';
const COPY_SRC = html.includes('const DOOR_MEAL_FIELDS = ') ? between('const DOOR_MEAL_FIELDS = ', '\nfunction doorKitchenAlternatives(') + '\n' : '';
const MENU_SRC = [CORE, PARTS_SRC, fn('doorEmptyDishParts'), fn('doorSetMealFlags'), COPY_SRC,
  fn('flagsToMenuAllergens'), fn('mergeDoorMenuDataWithOverlay'), fn('dayLabel'), between('const FLAG_DEFS = [', '\n];\n') + '\n];\n',
  fn('appendChangeLog'), fn('makeSwapPermanentFromBanner'), fn('revertSwapFromBanner'), fn('revertMenuEdit'),
  fn('doorWriteEditorMeal'), fn('_finishMenuSave'),   // 2026-11-19 (S2b): the writer moved
  // Re-pinned 2026-11-19 (Edit Menu redesign S6b, D5): makePermanent, revertMealSwap and saveEditFlags are retired; their
  // checks run on _finishMenuSave, revertMenuEdit and revertSwapFromBanner.
   fn('doorMenuSavedMessage'), fn('revertLastChange'), fn('buildMenuJSON')].join('\n');
  // 2026-11-18 (back-on-track U4): _finishMenuSave's toast now comes from doorMenuSavedMessage; the box loads it too.

const PUBLISHED = json('menu_current.json');
// 2026-12-04 (docs/DOOR_LIVE_MENU_TESTS_PLAN_2026-12-04.md M4, review P2-f): the publish check runs on the live files,
// so it edits a day the live overlay holds for this meal, not the fixed Wk3 TUE (staff can move or clear that one).
const liveOverlayDay = (ov, period) => { for (const w of Object.keys(ov).filter((k) => /^[1-4]$/.test(k))) for (const d of Object.keys(ov[w] || {})) if (ov[w][d] && ov[w][d][period]) return [w, d]; throw new Error('the live overlay holds no ' + period); };
const BASE = copy(historical.menu); // fixed incident; the real restore/export paths run on it
const OVERLAY = copy(historical.overlay);
const W = '3', D = 'TUESDAY', P = 'dinner';  // Caribbean Chicken Curry, Naan
const ORIGINAL = BASE[W][D];
const NEW = { name: 'Beef Burger, Side Salad', veg: 'Veggie Burger, Side Salad', ticks: ['hasBeef', 'hasGluten'] };
const DISH_PARTS = ['_mainItem', '_mainAlt', '_sides', '_halal', '_softAlt', '_noPorkAlt', '_gfAlt', '_altMeals', '_altMealsNone', '_slots',
  '_diabeticAlt', '_noDairyAlt', '_blandAlt', '_noEggAlt', '_anaphAlt'];

// A meal as DOOR reads it: an empty part and a missing one are both none, and only the ticks that are on count.
function reads(day) {
  const o = {};
  for (const s of ['', '_veg', '_flags', ...DISH_PARTS]) {
    const v = day[P + s];
    if (s === '_flags') { const on = Object.keys(v || {}).filter((k) => v[k]).sort(); if (on.length) o[s] = on; continue; }
    if (v === undefined || v === null || v === '' || v === false || (typeof v === 'object' && !Object.keys(v).length)) continue;
    o[s] = v;
  }
  return JSON.stringify(o);
}
const asDay = (meal) => Object.fromEntries(Object.entries(meal || {}).map(([s, v]) => [P + s, v]));

const MERGE = vm.createContext({});
vm.runInContext(fn('mergeDoorMenuDataWithOverlay'), MERGE);
const mergedOf = (store) => out(MERGE.mergeDoorMenuDataWithOverlay(store.base, store.overlay));
const mealOf = (store) => mergedOf(store)[W][D];

// One DOOR computer: its base menu, its overlay, swaps, legacy edits and change log. Every save stamps its days, as the
// real saveMenuBaseOverlay does, on one clock for all computers, so the newest edit wins at the next load.
let CLOCK = Date.now() + 1000;
const computer = (over = {}) => Object.assign({ base: out(BASE), overlay: out(OVERLAY), swaps: {}, edits: {}, log: [],
  asked: [], alerts: [], toasts: [], published: [] }, over);
function makeBox(store, answers = [], editor = {}) {
  const els = {};
  const el = (id) => (els[id] || (els[id] = { id, value: '', checked: false, style: {}, textContent: '' }));
  const box = {
    console, document: { getElementById: el }, location: { hash: '' }, setTimeout() {},
    mcMenuEditKey: W + '-' + D + '-' + P, _doorPlainChoiceTargets:new Map(), mealSwaps: {}, REVERTED_SWAP_KEYS: new Set(),
    MENU_DATA: {}, loadUploadedMenu: () => out(store.base), DOOR_SCHEMA_VERSIONS: { menu_current: 32 },
    getMenuData: () => mergedOf(store), guardStandardMenuWrite: () => true,
    doorAsk: async (o) => { store.asked.push(out(o)); return answers.length ? answers.shift() : true; },
    alert: (m) => { store.alerts.push(String(m)); },
    loadMenuBaseOverlay: () => out(store.overlay),
    saveMenuBaseOverlay: (o) => { store.overlay = out(box.doorStampOverlayEdits(store.overlay, box.doorNormalizeMenuOverlay(o), ++CLOCK)); },
    loadMealSwaps: () => out(store.swaps), saveMealSwaps: (s) => { store.swaps = out(s); }, doorSwapKeysForSlot: (w, d, p, swaps) => Object.keys(swaps || {}),
    loadMenuEdits: () => out(store.edits), saveMenuEdits: (e) => { store.edits = out(e); }, getMenuEdit: (w, d, p) => store.edits[w + '-' + d + '-' + p] || null,
    loadChangeLog: () => out(store.log), saveChangeLog: (l) => { store.log = out(l); },
    getSelectedSite: () => 'rexdale', getOperatorName: () => 'Jason',
    logMenuEvent() {}, showToast: (m) => { store.toasts.push(String(m)); }, renderMenuConfig() {}, closeMenuEdit() {},
    publishAndSync: (why) => { store.published.push(why); },
    nextDateForSlot: () => null, getMealForDate: () => ({ week: Number(W), day: D }),
    loadSpecialMeals: () => ({}), saveSpecialMeals() {}, doorAddKitchenPlateFlags: (f) => f,
    // Edit Menu's save, its editor holding the new dish
    buildVegAltFlags: () => ({}), flagsToAllergenStr: () => '', buildSoftAlt: () => '', buildAltMeals: () => [], ALT_MEALS_NONE: false,
    doorKitchenAltInputValues: () => ({ gfAlt: '', diabeticAlt: '', noDairyAlt: '', blandAlt: '', noEggAlt: '', anaphAlt: '' }),
    buildNoPorkAlt: () => '', buildMainItem: () => 'Beef Burger', buildMainAltItem: () => 'Halal Beef Burger', buildSides: () => 'Side Salad',
    _buildSlotSnapshot: () => ({ main: { manual: 'Beef Burger', flags: {} }, xtra: { manual: 'Side Salad', flags: {} } }),
  };
  Object.assign(box, editor);
  vm.createContext(box);
  vm.runInContext(MENU_SRC, box, { filename: 'index.html#restore-original', timeout: 10000 });
  box.__els = els;
  return box;
}
// Re-pinned 2026-11-19 (Edit Menu redesign S6b, D5): the meal panel's Make Permanent moved to Edit Menu's every-week
// Save (_finishMenuSave), the editor holding the new dish; its Edit Flags moved to the same Save with the open meal's
// dishes as they are (editorFrom) and only the ticks changed.
const allTicks = (box, on) => Object.fromEntries(vm.runInContext('FLAG_DEFS', box).map((f) => [f.key, on.includes(f.key)]));
async function makePermanentOnPanel(store) {
  const box = makeBox(store);
  box._finishMenuSave(NEW.name, NEW.veg, allTicks(box, NEW.ticks));
}
// The editor's builders reading back the meal as it is, so a Save changes only what the test changes.
function editorFrom(day) {
  const v = (s, d) => (day[P + s] === undefined || day[P + s] === null) ? d : out(day[P + s]);
  return { buildSoftAlt: () => v('_softAlt', ''), buildAltMeals: () => v('_altMeals', []), ALT_MEALS_NONE: !!day[P + '_altMealsNone'],
    doorKitchenAltInputValues: () => ({ gfAlt: v('_gfAlt', ''), diabeticAlt: v('_diabeticAlt', ''), noDairyAlt: v('_noDairyAlt', ''),
      blandAlt: v('_blandAlt', ''), noEggAlt: v('_noEggAlt', ''), anaphAlt: v('_anaphAlt', '') }),
    buildNoPorkAlt: () => v('_noPorkAlt', ''), buildMainItem: () => v('_mainItem', ''), buildMainAltItem: () => v('_mainAlt', ''),
    buildSides: () => v('_sides', ''), _buildSlotSnapshot: () => v('_slots', null) };
}
function editFlags(store, on) {
  const day = mealOf(store);
  const box = makeBox(store, [], editorFrom(day));
  box._finishMenuSave(day[P], day[P + '_veg'] || '', allTicks(box, on));
}
const ticksOn = (day) => Object.keys(day[P + '_flags'] || {}).filter((k) => day[P + '_flags'][k]);
// What a computer sends (menu_current.json from the menu export, menu_overlay.json), and what one takes at its next
// load: the overlay day by day (the newest edit wins) and the newer menu as its base.
const publish = (store) => ({ menu: out(makeBox(store).buildMenuJSON()), overlay: out(store.overlay) });
function load(store, sent) {
  store.overlay = out(makeBox(store).doorMergeMenuOverlayWithCloud(store.overlay, sent.overlay).merged);
  store.base = out(sent.menu.menu);
}

// The plating sheet, as routing_replay_gate runs it: the real computePlatingData over a given menu.
function platingBox(menu) {
  const state = { residents: copy(regressionResidents), anaphRooms: [] };
  const c = { console, REGISTRY_LIST: state.residents.map((r) => ({ ...r })), anaphRooms: [...state.anaphRooms], DOOR_RECIPE_DATA: null,
    getMenuData: () => menu, loadSpecialMeals: () => ({}), loadMealSwaps: () => ({}) };
  vm.createContext(c);
  vm.runInContext([
    html.match(/const TAG_LABELS_MAP = \{[\s\S]*?\n\};/)[0], lineOf('const DOOR_RECIPE_DATA_FALLBACK = '),
    between('const ROUTING_TAGS = new Set([', 'function migrateResidentTiers('),
    between('const ROUTING_RULES = [', '// ============================================================') + between('function computeSections(', 'let mcWeek ='),
    between('/* DOOR_TESTABLE_CORE_START compliance-conflicts */', '/* DOOR_TESTABLE_CORE_END compliance-conflicts */'),
    fn('formatConflictNote'), fn('getRoomBase'), fn('findRoommates'), fn('doorIsAnaphResident'), fn('getAnaphConflictRooms'),
    between('const HUB_ALLERGEN_MAP = {', '\n};\n') + '\n};\n', fn('flagsToAllergenStr'), fn('emptyMealFlags'), fn('hasCarbAccommodation'),
    fn('getVegAltAllergenStr'), fn('mergeVegAltAllergenFloor'), fn('getVegAltSlotAllergenStr'),
    between('const DOOR_DECLARED_FREE = ', '\n'), fn('stripDeclaredFreeAllergens'),
    'this.doorDatedMealFor = () => null;', PARTS_SRC, fn('doorKitchenAlternatives'), fn('doorAddKitchenPlateFlags'), fn('doorRegularServiceNote'),
    fn('getAltMeal'), fn('doorPlateFacts'), fn('computePlatingData'),   // 2026-11-19 (Edit Menu redesign S2a): the plate facts moved into doorPlateFacts
   
  ].join('\n'), c, { filename: 'index.html#restore-original-plating', timeout: 30000 });
  return c;
}

test('1. Make Permanent keeps the meal as it was; after the publish and the next load, Revert to Original puts it all back', async () => {
  assert.equal(ORIGINAL[P], 'Caribbean Chicken Curry, Naan');
  const A = computer();
  await makePermanentOnPanel(A);
  assert.equal(mealOf(A)[P], NEW.name, 'the change is on the menu');
  const copy = A.overlay[W][D][P + '_original'];
  assert.ok(copy && copy.meal, 'the first change keeps the meal as it was');
  assert.equal(reads(asDay(copy.meal)), reads(ORIGINAL), 'the copy is the whole meal');
  assert.equal(copy.by, 'Jason');
  assert.equal(copy.how, 'Edit Menu');   // re-pinned 2026-11-19 (S6b, D5): the every-week change is Edit Menu's Save
  assert.ok(!isNaN(new Date(copy.at)), 'and when');
  // The change goes out, and the next load takes the published menu as the base: the base now holds the change.
  const sent = publish(A);
  load(A, sent);
  assert.equal(A.base[W][D][P], NEW.name, 'the base holds the change');
  await makeBox(A).revertMenuEdit();   // re-pinned 2026-11-19 (S6b, D5): Revert to Original is the footer's Put back the original
  const q = A.asked.at(-1);
  assert.equal(q.goLabel, 'Put it back');
  assert.match(q.lines[0], /goes back to “Caribbean Chicken Curry, Naan”, as it was before it was changed on [A-Z][a-z]{2} \d{1,2} by Jason\./, 'it names the meal');
  const day = mealOf(A);
  assert.equal(reads(day), reads(ORIGINAL), 'the whole meal is back, after the load');
  assert.equal(day['allergens_' + P], ORIGINAL['allergens_' + P], 'with its allergen line');
  assert.equal(day[P + '_original'], undefined, 'the copy is dropped');
  assert.ok(A.published.includes('menu meal reset'), 'and the restore is sent');
  const restored = platingBox(mergedOf(A)).computePlatingData(P, W, D), before = platingBox(BASE).computePlatingData(P, W, D);
  assert.equal(restored.mealName, before.mealName, 'the plating sheet prints the original meal');
  assert.equal(restored.ctx.mealHalal, before.ctx.mealHalal, 'with its halal line');
});

test('2. the other computer puts it back from the copy the overlay brought; the first takes it at its next load', async () => {
  const A = computer();
  await makePermanentOnPanel(A);
  const B = computer();                    // this morning's menu and overlay
  load(B, publish(A));                     // B's next load: A's day and A's published menu
  assert.equal(mealOf(B)[P], NEW.name);
  assert.ok(B.overlay[W][D][P + '_original'], 'the copy came with the overlay');
  await makeBox(B).revertMenuEdit();
  assert.equal(reads(mealOf(B)), reads(ORIGINAL), 'B puts the whole meal back, though its base holds the change');
  const sentB = publish(B);
  assert.equal(reads(sentB.menu.menu[W][D]), reads(ORIGINAL), 'B sends it');
  load(A, sentB);
  assert.equal(reads(mealOf(A)), reads(ORIGINAL), 'A takes it at its next load');
  assert.equal(A.overlay[W][D][P + '_original'], undefined, 'without the copy');
});

test('3. the banner, Edit Menu and Edit Flags keep the copy; a later change keeps the first; Reset to Original puts it back', async () => {
  // The Active Swaps banner's Make Permanent keeps the rotation meal as it was.
  const key = '2026-11-03-' + P;
  const S = computer({ swaps: { [key]: { specialName: NEW.name, veg: NEW.veg, _flagsRaw: { hasBeef: true, hasGluten: true } } } });
  await makeBox(S).makeSwapPermanentFromBanner(key);
  const first = S.overlay[W][D][P + '_original'];
  assert.ok(first && reads(asDay(first.meal)) === reads(ORIGINAL), 'the banner keeps it');
  // A later change keeps the first copy.
  editFlags(S, [...NEW.ticks, 'hasMustard']);
  assert.ok(mealOf(S)[P + '_flags'].hasMustard, 'the tick change is saved');
  assert.deepEqual(S.overlay[W][D][P + '_original'], first, 'a later change keeps the first copy');
  // Reset to Original, after the next load: it names the original and puts it back.
  load(S, publish(S));
  await makeBox(S).revertMenuEdit();
  const q = S.asked.at(-1);
  // Re-pinned 2026-11-29 (B3): the restore to before the first change moved under the more menu as Put back the first
  // version; the footer button is now Undo the last save (the last save only).
  assert.equal(q.title, 'Put back the first version?');
  assert.match(q.lines[0], /^“Beef Burger, Side Salad” goes back to “Caribbean Chicken Curry, Naan”, as it was before it was changed/, q.lines[0]);
  assert.equal(reads(mealOf(S)), reads(ORIGINAL), 'Reset puts the whole meal back');
  assert.ok(S.published.includes('menu meal reset'), 'and sends it');
  // Edit Menu's save keeps it too.
  const E = computer();
  makeBox(E)._finishMenuSave(NEW.name, NEW.veg, { hasBeef: true, hasGluten: true });
  assert.equal(mealOf(E)[P], NEW.name);
  assert.equal(reads(asDay((E.overlay[W][D][P + '_original'] || {}).meal)), reads(ORIGINAL), 'Edit Menu keeps it');
  // So does Edit Flags alone, and a meal changed back by hand drops its copy: there is nothing to put back.
  const F = computer();
  editFlags(F, [...ticksOn(ORIGINAL), 'hasMustard']);
  assert.equal(reads(asDay((F.overlay[W][D][P + '_original'] || {}).meal)), reads(ORIGINAL), 'Edit Flags keeps it');
  editFlags(F, ticksOn(ORIGINAL));
  assert.equal(F.overlay[W][D][P + '_original'], undefined, 'back to the original by hand: no copy left');
  // Reset to Original is offered when the meal has a copy.
  // Re-pinned 2026-11-29 (B3): the first-version button (under the more menu) shows on the same condition, through hasFirst.
  assert.match(fn('openMenuEdit'), /const savedOriginal = dayData\[period \+ '_original'\];[\s\S]{0,400}const hasFirst = !!\(existing \|\| \(savedOriginal && typeof savedOriginal === 'object'\)\);\n  if \(revertBtn\) revertBtn\.style\.display = hasFirst/);
});

test('4. ↩ Undo Last undoes only the latest change, from the copy saved with it', async () => {
  const U = computer();
  await makePermanentOnPanel(U);                       // change 1: the curry becomes the burger
  const afterFirst = reads(mealOf(U));
  editFlags(U, [...NEW.ticks, 'hasMustard']);          // change 2: a tick
  load(U, publish(U));
  assert.equal(U.log.filter((e) => e.type === 'permanent_edit').length, 2, 'both changes are in the change log');
  await makeBox(U).revertLastChange();
  assert.equal(reads(mealOf(U)), afterFirst, 'only the tick change is undone');
  assert.ok(U.overlay[W][D][P + '_original'], 'the meal keeps its original');
  assert.equal(U.log[0].type, 'undo');
  // The first change undone: the meal is its original again, and the copy goes.
  const V = computer();
  await makePermanentOnPanel(V);
  load(V, publish(V));
  await makeBox(V).revertLastChange();
  assert.match(V.asked.at(-1).lines.join(' '), /goes back to “Caribbean Chicken Curry, Naan”/);
  assert.equal(reads(mealOf(V)), reads(ORIGINAL), 'Undo Last puts the meal back');
  assert.equal(V.overlay[W][D][P + '_original'], undefined, 'and the copy goes');
  // The meal changed since: refused, nothing changes.
  const X = computer();
  await makePermanentOnPanel(X);
  X.overlay[W][D][P] = 'Another dinner';
  const xOverlay = out(X.overlay), xLog = out(X.log);
  await makeBox(X).revertLastChange();
  assert.equal(X.asked.at(-1).title, 'Can’t undo this change');
  assert.match(X.asked.at(-1).lines[0], /has changed since/);
  assert.deepEqual(X.overlay, xOverlay, 'the meal is left as it is');
  assert.deepEqual(X.log, xLog);
  // A change saved before DOOR kept copies: refused, nothing changes.
  const Y = computer({ log: [{ id: 1, type: 'permanent_edit', week: W, day: D, period: P, oldName: ORIGINAL[P], newName: NEW.name }] });
  const yOverlay = out(Y.overlay);
  await makeBox(Y).revertLastChange();
  assert.equal(Y.asked.at(-1).title, 'Can’t undo this change');
  assert.match(Y.asked.at(-1).lines[0], /saved before DOOR kept a copy/);
  assert.deepEqual(Y.overlay, yOverlay);
  assert.equal(Y.log.length, 1, 'nothing is logged as undone');
});

// Re-pinned 2026-11-19 (Edit Menu redesign S6b, D5): Revert to Original is the footer's Put back the original, already
// inside the meal view, so it points at the open meal instead of a link to Edit Menu; a one-time swap is taken back from
// the Active Swaps banner (revertSwapFromBanner), which leaves the every-week change as it is.
test('5. no saved original: Put back the original says so, changes nothing and points at the open meal', async () => {
  // The published Wk3 TUE dinner: its ticks and alternatives were changed before DOOR kept copies (its name never was,
  // so the panel's old check, the name alone, skipped it without a word).
  const N = computer();
  assert.ok(Object.keys(N.overlay[W][D]).some((k) => k.startsWith(P + '_')) && !N.overlay[W][D][P + '_original'], 'changed, with no copy');
  const before = out(N.overlay);
  await makeBox(N, [false]).revertMenuEdit();
  const q = N.asked.at(-1);
  assert.ok(q, 'Put back the original says something, not nothing');
  assert.equal(q.title, 'No saved original');
  assert.match(q.lines[0], /^DOOR has no copy of Wk3 Tuesday dinner from before it was changed, so it can’t put it back\./);
  assert.equal(q.lines[1], 'To change the meal, edit it here.');
  assert.equal(q.goLabel, 'OK');
  assert.deepEqual(N.overlay, before, 'nothing changes');
  const box = makeBox(N, [true]);
  await box.revertMenuEdit();
  assert.equal(box.location.hash, '', 'the meal is already open: no link away');
  assert.deepEqual(N.overlay, before);
  assert.deepEqual(N.published, [], 'nothing is sent');
  // With a one-time swap on the meal: the banner's Revert takes the swap away and the every-week change stays.
  const key = '2026-11-03-' + P;
  const M = computer({ swaps: { [key]: { specialName: 'Pizza Lunch' } } });
  const mBefore = out(M.overlay);
  const mb = makeBox(M);
  mb.revertSwapFromBanner(key);
  assert.deepEqual(M.swaps, {}, 'the swap goes');
  assert.ok(mb.REVERTED_SWAP_KEYS.has(key), 'and stays gone at the next sync');
  assert.deepEqual(M.overlay, mBefore, 'the permanent change stays');
});

test('6. the copy stays DOOR\'s: not in menu_current.json, no publish stop, editor-only on the P4 list; the change log keeps copies on its newest entries', () => {
  const copy = { meal: { '': ORIGINAL[P], _flags: out(ORIGINAL[P + '_flags']) }, at: '2026-10-19T14:00:00.000Z', by: 'Jason', how: 'Make Permanent' };
  const withCopy = out(OVERLAY);
  withCopy[W][D][P + '_original'] = copy;
  const S = computer({ overlay: withCopy });
  const box = makeBox(S);
  const built = out(box.buildMenuJSON());
  for (const wk of Object.keys(built.menu)) for (const d of Object.keys(built.menu[wk]))
    assert.deepEqual(Object.keys(built.menu[wk][d]).filter((k) => /_original$/.test(k)), [], 'menu_current.json carries no copy (' + wk + ' ' + d + ')');
  // The publish check: the copy in the overlay is no contradiction.
  const liveWithCopy = out(json('menu_overlay.json'));
  const [LW, LD] = liveOverlayDay(liveWithCopy, P);
  liveWithCopy[LW][LD][P + '_original'] = copy;
  const res = box.validateDoorPublishArtifacts({ 'menu_current.json': PUBLISHED, 'registry_summary.json': json('registry_summary.json'),
    'routing_by_meal.json': json('routing_by_meal.json'), 'door_state.json': json('door_state.json'), 'menu_overlay.json': liveWithCopy });
  assert.deepEqual(out(res.stop), [], 'no publish stop');
  // The P4 "what's different" list: a copy on one computer only is an editor detail, named by its meal.
  assert.deepEqual(out(box.doorOverlayDayDifferences(withCopy[W][D], OVERLAY[W][D], {})),
    [{ meal: P, staffSees: false, what: 'Saved original (Revert to Original)', here: ORIGINAL[P], published: '(none)' }]);
  // The change log keeps the meal copies on its newest entries only: ↩ Undo Last only undoes the newest.
  const L = computer();
  const lb = makeBox(L);
  for (let i = 0; i < 12; i++) lb.appendChangeLog({ type: 'permanent_edit', week: W, day: D, period: P, oldName: 'a', newName: 'b', before: { '': 'x' + i } });
  assert.deepEqual(L.log.map((e) => !!e.before), [...Array(10).fill(true), false, false]);
  // A workbook import starts fresh: the overlay goes, copies and all.
  // Re-pinned 2026-11-13 (v31-standard.70): the write moved into doorApplyMenuUpload. A 4-week workbook still clears the
  // whole overlay; a one-week file clears only its week's days (tests/one_week_upload_merge_gate.mjs).
  // Re-pinned 2026-11-13 (v31-standard.71): the cleared overlay now also stamps all four weeks as replaced, so every
  // computer drops its copies (upload_week_takeback_gate); the overlay still holds no meal, so no copy survives.
  assert.match(html, /saveUploadedMenu\(fileMenu\);\s*\n\s*\/\/ Clear the base overlay[^\n]*\n[^\n]*\n\s*saveMenuBaseOverlay\(doorOverlayWithoutWeeks\(\{\}, \[1, 2, 3, 4\], Date\.now\(\)\)\);/);
});
