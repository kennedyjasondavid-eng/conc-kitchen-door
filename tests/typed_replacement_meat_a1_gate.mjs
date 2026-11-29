// tests/typed_replacement_meat_a1_gate.mjs — a dish typed over another drops the old dish meat marks (A1, 2026-11-28).
// HOUSE walkthrough fix plan (conc-kitchen-house docs/HOUSE_WALKTHROUGH_FIX_PLAN_2026-11-28.md §3 A1, P1-2; friction log
// 23–25, 90). Wk3 MON lunch "Pulled Pork Sandwich" replaced in Edit Menu by a typed "Suya Chicken Skewers": the main box
// kept the old dish Pork (the S3 carry) and the meal grid added it back at Save, so Pork never read as the old dish and
// Save asked nothing. The meal stayed a pork day; EXPO and HUB showed the carried Pork unquestioned.
//   1. doorDropOldMeatMarks: the old dish meat and routing marks come off unless the new words name them; allergens stay
//   2. typing the new dish over the old (slotAutoSave): the box opens without Pork, Gluten/Dairy/Egg kept; the grid loses Pork
//   3. Save offers Pork off (a different dish, Take them off first); taking it off saves no Pork; allergens unchanged
//   4. "New dish: you'll say what it contains next" replaces "no allergen data"; shared-word mains with another meat differ
//   5. review fold: a respelling, a non-main box, Processed Meat and Carb-swap keep every mark; a halal box's meat is never
//      defaulted off by the shared-word override
// Frozen fixture: Wk3 MON lunch as published in menu_current.json on 2026-11-28 (DOOR main 1985fdb). Authored to fail on
// main d0bf522 (1–4). Env: A1_HTML (another index.html).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(process.env.A1_HTML || new URL('../index.html', import.meta.url), 'utf8');
function between(a, b) { const s = html.indexOf(a); assert.ok(s >= 0, 'missing ' + a); const e = html.indexOf(b, s); assert.ok(e > s, 'missing ' + b); return html.slice(s, e); }
function fn(name) { return between('function ' + name + '(', '\n}\n') + '\n}\n'; }
const has = (name) => html.includes('function ' + name + '(');
const out = (v) => JSON.parse(JSON.stringify(v));

// Wk3 MON lunch, menu_current.json 2026-11-28 (frozen).
const WK3_MON_LUNCH_FLAGS = { hasGluten: true, hasDairy: true, hasEgg: true, hasFish: false, hasPeanuts: false, hasSoy: false,
  hasTreeNuts: false, hasSesame: false, hasMustard: false, hasShellfish: false, hasSulphites: true, hasPork: true, hasBeef: false,
  hasChicken: false, hasTurkey: false, isSpicy: false, isCarb: false, halalCertifiedMeat: false, hasProcessedMeat: false,
  hasCoconut: false, hasMushroom: false, hasBrassicas: true, hasCorn: false, hasNightshades: false, hasBeans: false };
const WK3_MON = { lunch: 'Pulled Pork Sandwich, Creamy Coleslaw', lunch_mainItem: 'Pulled Pork Sandwich', lunch_flags: WK3_MON_LUNCH_FLAGS };
const on = (f) => Object.keys(f || {}).filter((k) => f[k] === true).sort();

function box(gridTicked) {
  const grid = {};
  Object.keys(WK3_MON_LUNCH_FLAGS).forEach((k) => { grid['mc-edit-flag-' + k] = { checked: !!gridTicked[k] }; });
  const sb = { console, SLOT_HELD: {}, MEAL_SLOT_STATE: {}, DOOR_RECIPE_DATA: [],
    MEAL_SLOT_DEFS: [{ id: 'main' }, { id: 'starch' }], DOOR_REGULAR_SLOT_IDS: ['main', 'starch'],
    document: { getElementById: (id) => grid[id] || null }, showToast() {}, renderSlots() {}, updateSlotSummary() {},
    isHubLoaded: () => false, recipeMatchesSlotDef: () => true,
    getMenuData: () => ({ 3: { MONDAY: WK3_MON } }),
    FLAG_DEFS: [{ key: 'hasPork', label: 'Pork' }, { key: 'isCarb', label: 'Carb-swap' }] };
  // The union of the regular boxes, as buildUnionFlags reads it (review fold: never the alternative boxes).
  sb.buildUnionFlags = () => { const u = {}; ['main', 'starch', 'vegside', 'xtra', 'extras'].forEach((id) => Object.entries(((sb.MEAL_SLOT_STATE[id]) || {}).flags || {}).forEach(([k, v]) => { if (v) u[k] = true; })); return u; };
  vm.createContext(sb);
  const src = [between('const DOOR_EDITOR_MEAT_DETECT = [', '\nfunction doorEditorDetectMeat('), fn('doorEditorDetectMeat'),
    between('const DOOR_MEAT_MARKS = [', '\nfunction doorClearGridMarks('), fn('doorClearGridMarks'), fn('doorCarriedTicks'), fn('doorTicksQuestion'), fn('slotAutoSave'), fn('slotSaveManual')];
  vm.runInContext(src.join('\n'), sb, { filename: 'index.html#a1', timeout: 5000 });
  sb.__grid = grid;
  return sb;
}

test('1. doorDropOldMeatMarks: old meat and routing marks come off unless the new words name them; allergens stay', () => {
  assert.ok(has('doorDropOldMeatMarks'), 'doorDropOldMeatMarks');
  const sb = box({});
  const r = out(vm.runInContext('doorDropOldMeatMarks(' + JSON.stringify(WK3_MON_LUNCH_FLAGS) + ', "Suya Chicken Skewers")', sb));
  assert.deepEqual(r.dropped, ['hasPork']);
  assert.deepEqual(on(r.flags), ['hasBrassicas', 'hasDairy', 'hasEgg', 'hasGluten', 'hasSulphites']);
  const kept = out(vm.runInContext('doorDropOldMeatMarks({ hasPork: true, isCarb: true, hasProcessedMeat: true, hasGluten: true }, "Pork Carnitas Tacos")', sb));
  assert.deepEqual(on(kept.flags), ['hasGluten', 'hasPork', 'hasProcessedMeat', 'isCarb'], 'a mark the new words name stays; Processed Meat and Carb-swap are never dropped by words');
  const tb = out(vm.runInContext('doorDropOldMeatMarks({ hasPork: true }, "Turkey bacon wrap")', sb));
  assert.deepEqual(tb.dropped, ['hasPork'], 'turkey bacon is not pork');
});

test('2. typing the new dish over the old: the box opens without Pork, allergens kept; the grid loses Pork', () => {
  const sb = box(WK3_MON_LUNCH_FLAGS);
  sb.MEAL_SLOT_STATE.main = { manual: 'Pulled Pork Sandwich', flags: { ...WK3_MON_LUNCH_FLAGS } };   // the main carries the meal on open
  vm.runInContext('slotAutoSave("main", "Suya Chicken Skewers")', sb);
  const m = out(sb.MEAL_SLOT_STATE.main);
  assert.equal(m.manual, 'Suya Chicken Skewers');
  assert.ok(!m.flags.hasPork, 'the box opens without Pork');
  for (const k of ['hasGluten', 'hasDairy', 'hasEgg']) assert.equal(m.flags[k], true, k + ' kept for A2');
  assert.equal(sb.__grid['mc-edit-flag-hasPork'].checked, false, 'the grid loses Pork');
  assert.equal(sb.__grid['mc-edit-flag-hasGluten'].checked, true, 'the grid keeps Gluten');
  // The dropdown path ("New dish: ...") clears the grid the same way.
  const sb2 = box(WK3_MON_LUNCH_FLAGS);
  sb2.MEAL_SLOT_STATE.main = { manual: 'Pulled Pork Sandwich', flags: { ...WK3_MON_LUNCH_FLAGS } };
  vm.runInContext('slotSaveManual("main", "Suya Chicken Skewers")', sb2);
  assert.equal(sb2.__grid['mc-edit-flag-hasPork'].checked, false);
});

test('3. Save offers Pork off, Take them off first; taking it off saves no Pork; allergens unchanged', () => {
  const sb = box(WK3_MON_LUNCH_FLAGS);
  sb.MEAL_SLOT_STATE.main = { manual: 'Pulled Pork Sandwich', flags: { ...WK3_MON_LUNCH_FLAGS } };
  vm.runInContext('slotAutoSave("main", "Suya Chicken Skewers")', sb);
  // The meal as Save builds it: the box union, then every ticked grid box (saveMenuEdit), then the meat the words name.
  const flags = { ...sb.buildUnionFlags() };
  Object.keys(WK3_MON_LUNCH_FLAGS).forEach((k) => { flags[k] = !!(flags[k] || sb.__grid['mc-edit-flag-' + k].checked); });
  flags.hasChicken = true;
  const c = out(vm.runInContext('doorCarriedTicks("3-MONDAY-lunch", ' + JSON.stringify(flags) + ', buildUnionFlags(), ["hasChicken"])', sb));
  const off = [...new Set([...c.list, ...c.dropped])].filter((k) => ['hasPork', 'hasBeef', 'hasChicken', 'hasTurkey', 'hasProcessedMeat', 'isCarb'].includes(k));
  assert.deepEqual(off, ['hasPork'], 'Save asks about Pork');
  assert.equal(c.sameDish, false);
  const q = out(vm.runInContext('doorTicksQuestion(' + JSON.stringify(c) + ', ["hasPork"])', sb));
  assert.equal(q.goLabel, 'Take them off', 'off by default');
  off.forEach((k) => { flags[k] = false; });   // Take them off
  assert.ok(!flags.hasPork, 'the saved meal has no Pork');
  for (const k of ['hasGluten', 'hasDairy', 'hasEgg', 'hasSulphites', 'hasBrassicas']) assert.equal(flags[k], true, k + ' unchanged');
});

test('4. the dropdown says what happens next; a shared-word main with another meat is not the same dish', () => {
  const search = fn('slotSearch');
  assert.doesNotMatch(search, /no allergen data/, 'the Edit Menu dropdown no longer says "no allergen data"');
  assert.match(search, /say what it contains next/);
  const save = between('async function saveMenuEdit(', '\n}\n');
  assert.match(save, /_carried\.sameDish && _namedMeat\.length && _offTicks\.some\(/, 'Pulled Pork / Pulled Chicken differ');
});

test('5. review fold: a respelling, a non-main box, Processed Meat and Carb-swap keep every mark; a halal meat is never defaulted off', () => {
  const sb = box({ hasChicken: true, hasProcessedMeat: true });
  // A respelling of the main keeps its meat (the same dish).
  sb.MEAL_SLOT_STATE.main = { manual: 'Jerk Chicken', flags: { hasChicken: true, hasGluten: true } };
  vm.runInContext('slotAutoSave("main", "Jerk Chiken")', sb);
  assert.equal(sb.MEAL_SLOT_STATE.main.flags.hasChicken, true, 'a typo fix keeps Chicken');
  // A non-main box retyped keeps Processed Meat (Wk1 THU lunch's vegan hot dog, Wk2 SUN dinner's halal turkey sausage).
  sb.MEAL_SLOT_STATE.veganalt = { manual: 'Vegan Chili Cheese Hotdog', flags: { hasProcessedMeat: true, hasSoy: true } };
  vm.runInContext('slotAutoSave("veganalt", "Vegan Chili Cheese Hot Dogs")', sb);
  assert.equal(sb.MEAL_SLOT_STATE.veganalt.flags.hasProcessedMeat, true, 'the vegan box keeps Processed Meat');
  sb.MEAL_SLOT_STATE.mainalt = { manual: 'Halal Turkey Sausage', flags: { hasTurkey: true, hasProcessedMeat: true } };
  vm.runInContext('slotAutoSave("mainalt", "Halal Chicken Kebab")', sb);
  // Re-pinned 2026-11-29 (A5 data review fold P2): a halal box holds one dish whose words name its meat, so words naming
  // another meat drop the old one (Turkey off for a chicken kebab); Processed Meat stays, and a respelling keeps every mark.
  assert.deepEqual(on(sb.MEAL_SLOT_STATE.mainalt.flags), ['hasProcessedMeat'], 'another meat named: the old one comes off');
  sb.MEAL_SLOT_STATE.mainalt = { manual: 'Halal Turkey Sausage', flags: { hasTurkey: true, hasProcessedMeat: true } };
  vm.runInContext('slotAutoSave("mainalt", "Halal Turky Sausage")', sb);
  assert.deepEqual(on(sb.MEAL_SLOT_STATE.mainalt.flags), ['hasProcessedMeat', 'hasTurkey'], 'a respelling naming no meat keeps it');
  assert.equal(sb.__grid['mc-edit-flag-hasChicken'].checked, true, 'an alternative box edit clears nothing in the grid');
  // Carb-swap stays with a different main (the diabetic plate is not dropped by words).
  sb.MEAL_SLOT_STATE.main = { manual: 'Beef Burger', flags: { hasBeef: true, isCarb: true, hasGluten: true } };
  vm.runInContext('slotAutoSave("main", "Jerk Chicken Sandwich")', sb);
  assert.deepEqual(on(sb.MEAL_SLOT_STATE.main.flags), ['hasGluten', 'isCarb'], 'Beef off, Carb-swap kept');
  // The shared-word override never defaults off a meat an alternative box carries.
  const save = between('async function saveMenuEdit(', '\n}\n');
  assert.match(save, /_altCarries\(k\)/, 'the override leaves out marks the halal, no-pork and vegan boxes carry');
});
