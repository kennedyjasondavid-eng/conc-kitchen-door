// F1a of the HOUSE plate final-state plan (conc-kitchen-house docs/HOUSE_PLATE_FINAL_STATE_PLAN_2026-11-30.md, §5 F1a,
// §6): from F1 on, the list boxes (platextras "Also on the plate", vegextras, halalextras) hold a LIST of items, an array or
// { items: [...] }. A DOOR page built before F1 reads each box as one record, so it would save the list away (it reads
// recipeName off an array and leaves the box out). F1a ships one release first: a page that finds a list in a meal leaves
// that meal alone. Edit Menu does not open it ("This meal was changed by a newer DOOR. Reload to edit it."), and no writer
// rebuilds its boxes: Edit Menu save and Just on, the label repair and the answers save, Sort the allergens, Rex's week
// sheet, Make Permanent, Swap two meals, Put back the first version, Undo the last save, Undo Last, and A10's merge (the
// kitchen copy stays whole). Reading and plating carry on: the plating sheet reads each item and prints a red line.
// No published meal holds a list, so every published meal opens and saves as before (the byte-identical proof on today's
// data, every meal's plating data, sheet HTML and line pieces against main, is in DOOR's CLAUDE.md Recent entry, not in
// this gate). Authored red 10/10 on main 781cdf0.
// Re-pinned 2026-11-30 (plate final-state F1, v31-standard.169): F1 reads and writes lists, so the guard now leaves alone
// only a list box in a shape this build cannot read (a list holding something that is not an item record, a string, a
// number). Every check below runs on such a shape (listDay: the two items and a stray string; the items shape: a vegan
// item and a stray number); the readable items in it are still read by the plating sheet. A readable list (an array or
// { items } of item records) is no longer refused: tests/plate_lists_f1_gate.mjs checks what F1 does with it.
// Every resident here is made up.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// F1A_HTML=<path> runs every check against another build (for example main's index.html, from git show), so the red on
// main is the readers' and writers' own, not only a missing function: see the PR body for which checks fail there and why.
const html = fs.readFileSync(process.env.F1A_HTML || new URL('../index.html', import.meta.url), 'utf8').replace(/\r\n?/g, '\n');
const MENU = JSON.parse(fs.readFileSync(new URL('../menu_current.json', import.meta.url), 'utf8')).menu;
// 2026-12-04 (docs/DOOR_LIVE_MENU_TESTS_PLAN_2026-12-04.md M4): the meal these cases start from is a frozen copy
// (Wk3 as published 2026-12-04), so staff moving or changing Wk3 SAT lunch never breaks them. Checks over every
// published meal still read the live menu.
const SEED = JSON.parse(fs.readFileSync(new URL('./fixtures/menu_seeds_2026-12-04.json', import.meta.url), 'utf8')).menu;
function between(a, b) { const s = html.indexOf(a); assert.ok(s >= 0, 'missing ' + a); const e = html.indexOf(b, s); assert.ok(e > s, 'missing ' + b); return html.slice(s, e); }
function fn(name) {
  const m = html.match(new RegExp('\\n(?:async )?function ' + name + '\\('));
  assert.ok(m, name + ' is defined');
  return between(html.slice(m.index + 1, m.index + 40), '\n}\n') + '\n}\n';
}
const lineOf = (prefix) => { const s = html.indexOf(prefix); assert.ok(s >= 0, 'missing ' + prefix); return html.slice(s, html.indexOf('\n', s)) + '\n'; };
const J = (v) => JSON.parse(JSON.stringify(v));
const COPY = 'This meal was changed by a newer DOOR. Reload to edit it.';
const PV = () => between('/* DOOR_TESTABLE_CORE_START publish-validation */', '/* DOOR_TESTABLE_CORE_END publish-validation */');
const DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
const PERIODS = ['breakfast', 'lunch', 'dinner'];
const everyMeal = (fnc) => ['1', '2', '3', '4'].forEach(w => DAYS.forEach(d => PERIODS.forEach(p => { const day = MENU[w][d]; if (day && day[p]) fnc(w, d, p, day); })));

// A meal holding a list, as F1 will write it: Wk3 SAT lunch with its strips and a second item, and an items-shaped vegan box.
const STRIPS = { recipeName: 'Fajita Chicken Strips', recipeId: 'fajita-chicken-strips', inName: false, flags: { hasChicken: true, halalCertifiedMeat: true }, lines: { vegan: { mode: 'none' } } };
const BUN = { manual: 'Sesame bun', inName: false, flags: { hasGluten: true, hasSesame: true } };
function listDay(shape) {
  const d = J(SEED['3'].SATURDAY);
  if (shape === 'items') d.lunch_slots.vegextras = { items: [{ manual: 'Vegan pesto', flags: { hasTreeNuts: true } }, 7] };
  else d.lunch_slots.platextras = [J(STRIPS), J(BUN), 'Pickles'];
  return d;
}
const listMenu = (shape) => { const m = J(MENU); m['3'].SATURDAY = listDay(shape); return m; };

function writerBox(menu, extra) {
  const c = Object.assign({ console, TOASTS: [], SAVED: [], LOGS: [], SENT: [],
    getMenuData: () => menu, loadMenuBaseOverlay: () => ({}), saveMenuBaseOverlay: (o) => { c.SAVED.push(J(o)); },
    showToast: (m) => { c.TOASTS.push(String(m)); }, guardStandardMenuWrite: () => true, appendChangeLog: (e) => { c.LOGS.push(e); },
    publishAndSync: (w) => { c.SENT.push(w); }, renderMenuConfig() {}, closeMenuEdit() {}, getOperatorName: () => 'Gate',
    loadUploadedMenu: () => menu, MENU_DATA: menu, document: { getElementById: () => { c.DOM = (c.DOM || 0) + 1; return null; }, querySelector: () => null, body: null }
  }, extra || {});
  vm.createContext(c);
  return c;
}
const pvSrc = () => PV() + '\n' + ['doorCopyValue', 'doorMealCopy', 'doorStoredMenuDay', 'doorMealSig'].map(fn).join('\n') +
  lineOf('const DOOR_KITCHEN_ALT_FIELDS = ') + between('const DOOR_DISH_PART_EMPTY = ', '\nfunction ') + '\n' + lineOf('const DOOR_MEAL_FIELDS = ');

test('F1a-1 one predicate: a list box this build cannot read; never a single record or a readable list; no published meal holds one', () => {
  const c = vm.createContext({}); vm.runInContext(PV(), c);
  assert.equal(typeof c.doorMealHasListBox, 'function', 'doorMealHasListBox is defined in the publish-validation core');
  assert.equal(c.doorMealHasListBox({ platextras: [STRIPS, 'x'] }), true);
  assert.equal(c.doorMealHasListBox({ vegextras: { items: [null] } }), true);
  assert.equal(c.doorMealHasListBox({ halalextras: 'Bun' }), true);
  // F1: a readable list is read, not refused
  assert.equal(c.doorMealHasListBox({ platextras: [STRIPS, BUN] }), false);
  assert.equal(c.doorMealHasListBox({ vegextras: { items: [] } }), false);
  assert.equal(c.doorMealHasListBox({ halalextras: [] }), false);
  assert.equal(c.doorMealHasListBox({ platextras: STRIPS, vegextras: { manual: 'Bun' } }), false, 'a single record is not a list');
  assert.equal(c.doorMealHasListBox({ main: [STRIPS] }), false, 'only the list boxes are read');
  assert.equal(c.doorMealHasListBox(null), false);
  assert.equal(c.doorNewerMealCopy(), COPY);
  let n = 0;
  everyMeal((w, d, p, day) => { n++; assert.equal(c.doorDayMealHasList(day, p), false, 'Wk' + w + ' ' + d + ' ' + p + ' holds no list'); });
  assert.ok(n >= 84, 'every published meal read (' + n + ')');
  assert.equal(c.doorDayMealHasList(listDay(), 'lunch'), true);
  assert.equal(c.doorDayMealHasList(listDay('items'), 'lunch'), true);
});

test('F1a-2 Edit Menu does not open a meal holding a list, and says so; every published meal passes the guard', () => {
  const menu = listMenu();
  const c = writerBox(menu, { mcMenuEditKey: '', getMenuEdit: () => null });
  vm.runInContext(PV() + '\n' + fn('openMenuEdit'), c);
  const r = c.openMenuEdit('3', 'SATURDAY', 'lunch');
  assert.equal(r, false);
  assert.deepEqual(c.TOASTS, [COPY]);
  assert.equal(c.mcMenuEditKey, '', 'no meal is open');
  assert.equal(c.DOM || 0, 0, 'no panel is drawn');
  // The guard is the first thing openMenuEdit does with the meal: before getMenuEdit and before the panel.
  const src = fn('openMenuEdit');
  assert.ok(src.indexOf('doorRefuseNewerMeal') < src.indexOf('getMenuEdit(') && src.indexOf('doorRefuseNewerMeal') < src.indexOf('mcMenuEditKey ='));
  const g = vm.createContext({}); vm.runInContext(PV(), g);
  everyMeal((w, d, p, day) => { assert.equal(g.doorRefuseNewerMeal([[day, p]], 'gate'), false, 'Wk' + w + ' ' + d + ' ' + p + ' opens'); });
});

test('F1a-3 Edit Menu save, Just on and the editor writer leave a listed meal alone', async () => {
  const menu = listMenu();
  const c = writerBox(menu, { mcMenuEditKey: '3-SATURDAY-lunch', GUARDED: 0 });
  c.guardStandardMenuWrite = () => { c.GUARDED++; return true; };
  vm.runInContext(PV() + '\n' + fn('saveMenuEdit') + fn('doorSaveJustOn') + fn('doorWriteEditorMeal'), c);
  assert.equal(await c.saveMenuEdit(), false);
  assert.equal(c.GUARDED, 0, 'refused before anything else');
  assert.equal(await c.doorSaveJustOn('X', '', {}), false);
  assert.deepEqual(c.TOASTS, [COPY, COPY]);
  const target = listDay();
  const before = J(target);
  c.doorWriteEditorMeal(target, 'lunch', 'Rewritten', 'Rewritten veg', {});
  assert.deepEqual(J(target), before, 'the backstop writes nothing over a listed meal');
  assert.equal(c.SAVED.length, 0);
});

test('F1a-4 the label repair and the answers save leave a listed meal alone', () => {
  const menu = listMenu();
  const c = writerBox(menu, { mcMenuEditKey: '3-SATURDAY-lunch', MEAL_SLOT_STATE: {}, doorSetMealFlags: () => { throw new Error('wrote ticks'); } });
  vm.runInContext(pvSrc() + fn('doorRepairMealTicks') + fn('doorWriteAnswersOnly'), c);
  assert.equal(c.doorRepairMealTicks({ flags: {}, added: [] }), false);
  assert.equal(c.doorWriteAnswersOnly(['main']), false);
  assert.equal(c.SAVED.length, 0);
  assert.equal(c.SENT.length, 0);
});

test('F1a-5 Sort the allergens neither lists nor writes a listed meal', () => {
  const menu = listMenu();
  const c = writerBox(menu, { doorRulesWhoHere: () => ({ canEdit: true }), doorSortMeal: () => ({ held: [{}], plate: [] }) });
  vm.runInContext(pvSrc() + fn('doorSortWrite') + fn('doorSortList'), c);
  assert.equal(c.doorSortWrite('3', 'SATURDAY', 'lunch', () => true, 'done'), false);
  assert.equal(c.SAVED.length, 0);
  const list = c.doorSortList(menu);
  assert.ok(!list.some(x => x.week === '3' && x.day === 'SATURDAY' && x.period === 'lunch'), 'not offered');
  assert.ok(list.some(x => x.week === '3' && x.day === 'SATURDAY' && x.period === 'dinner'), 'the other meals are listed as before');
});

test('F1a-6 Rex week sheet builds nothing for a listed meal and its Save leaves it as it is', async () => {
  const menu = listMenu();
  const c = writerBox(menu, {
    _rexReview: { plan: { meals: [{ key: '3-SATURDAY-lunch', week: '3', day: 'SATURDAY', period: 'lunch', status: 'ask', defaultChoice: 'rotation', lines: {} }] }, rex: { week: 3 }, start: '2026-12-13' },
    doorRexReadAnswers: () => ({}), doorRexWeekCtx: () => ({}), loadMealSwaps: () => ({}), loadRexWeekAnswers: () => ({}),
    saveRexWeekAnswers() {}, saveMealSwaps: () => { throw new Error('wrote swaps'); }, logMenuEvent() {}, REVERTED_SWAP_KEYS: new Set()
  });
  vm.runInContext(pvSrc() + fn('doorRexBuildMeal') + fn('doorRexBuildDay') + fn('doorSaveRexWeek'), c);
  const built = c.doorRexBuildMeal({ period: 'lunch', lines: {} }, listDay(), {}, {});
  assert.equal(built.newerList, true);
  assert.deepEqual(J(built.fields), {});
  assert.equal(await c.doorSaveRexWeek(), true);
  assert.equal(c.SAVED.length, 0, 'nothing written');
  assert.equal(c.SENT.length, 0, 'nothing sent');
  assert.match(c.TOASTS[0], /1 meal was left as they are: changed by a newer DOOR/);
});

test('F1a-7 A10 merge keeps the kitchen copy of a listed meal whole, never box by box', () => {
  const c = vm.createContext({}); vm.runInContext(PV(), c);
  const base = J(SEED['3'].SATURDAY);
  const mine = J(base); mine.lunch_slots.starch = { manual: 'Rice' };            // an older page changed a box
  const theirs = listDay();                                                     // a newer DOOR wrote a list
  const r = J(c.doorMergeMenuDay3(base, mine, theirs));
  assert.equal(r.ok, true);
  assert.deepEqual(r.day.lunch_slots, theirs.lunch_slots, 'the kitchen copy, list and all');
  assert.equal(r.day.dinner, theirs.dinner);
  // A list this computer holds over a kitchen meal nobody changed since the base stays as it is.
  const r2 = J(c.doorMergeMenuDay3(base, listDay(), J(base)));
  assert.deepEqual(r2.day.lunch_slots, listDay().lunch_slots);
  // Unlisted meals merge as before: two boxes changed on two computers keep both.
  const a = J(base); a.dinner_slots = Object.assign({}, a.dinner_slots, { xtra: { manual: 'Bun' } });
  const b = J(base); b.lunch_slots = Object.assign({}, b.lunch_slots, { starch: { manual: 'Rice' } });
  const r3 = J(c.doorMergeMenuDay3(base, a, b));
  assert.equal(r3.ok, true);
  assert.deepEqual(r3.day.dinner_slots.xtra, { manual: 'Bun' });
  assert.deepEqual(r3.day.lunch_slots.starch, { manual: 'Rice' });
});

test('F1a-8 Make Permanent, Swap two meals, the put-backs and both undos refuse before they copy a listed meal', () => {
  const menu = listMenu();
  const c = writerBox(menu, { mealSwaps: {}, saveMealSwaps: () => { throw new Error('wrote swaps'); } });
  vm.runInContext(pvSrc() + fn('executeSlotSwap'), c);
  assert.equal(c.executeSlotSwap({ week: '3', day: 'SATURDAY', period: 'lunch' }, { week: '3', day: 'FRIDAY', period: 'lunch' }), false);
  assert.deepEqual(c.TOASTS, [COPY]);
  // the others are behind a question (doorAsk); each refuses before its doorWriteMealCopy / doorRestoreMealOriginal
  for (const [name, write] of [['makeSwapPermanentFromBanner', 'doorWriteMealCopy('], ['revertMenuEdit', 'doorRestoreMealOriginal('],
    ['undoLastSave', 'doorWriteMealCopy('], ['revertLastChange', 'doorWriteMealCopy(node']]) {
    const src = fn(name);
    const g = src.indexOf('doorRefuseNewerMeal(');
    assert.ok(g > 0, name + ' asks doorRefuseNewerMeal');
    assert.ok(g < src.indexOf(write, src.indexOf('loadMenuBaseOverlay()')), name + ' refuses before it writes');
  }
});

// ── the plating sheet reads a list and says so ────────────────────────────────────────────────────────────────────────
function platingBox(menu, residents) {
  const c = { console, DOOR_RECIPE_DATA: [{ recipeName: 'Fajita Chicken Strips', recipeId: 'fajita-chicken-strips', allergens: [], category: 'protein', stream: 'regular' }],
    REGISTRY_LIST: residents || [], anaphRooms: [], getMenuData: () => menu,
    loadSpecialMeals: () => ({}), loadMealSwaps: () => ({}), document: { getElementById: () => null }, showToast: () => {}, doorIcon: () => '' };
  vm.createContext(c);
  vm.runInContext([
    PV(),
    html.match(/const TAG_LABELS_MAP = \{[\s\S]*?\n\};/)[0],
    between('/* DOOR_TESTABLE_CORE_START shared-recipes */', '/* DOOR_TESTABLE_CORE_END shared-recipes */'),
    between('const ROUTING_TAGS = new Set([', 'function migrateResidentTiers('),
    between('const ROUTING_RULES = [', '// ============================================================') + between('function computeSections(', 'let mcWeek ='),
    between('/* DOOR_TESTABLE_CORE_START compliance-conflicts */', '/* DOOR_TESTABLE_CORE_END compliance-conflicts */'),
    fn('formatConflictNote'), fn('getRoomBase'), fn('findRoommates'), fn('doorIsAnaphResident'), fn('getAnaphConflictRooms'),
    between('const HUB_ALLERGEN_MAP = {', '\n};\n') + '\n};\n', between('const FLAG_DEFS = [', '\n];\n') + '\n];\n',
    fn('flagsToAllergenStr'), fn('emptyMealFlags'), fn('hasCarbAccommodation'), fn('_hubAllergenResolve'), fn('hubAllergenToFlags'),
    'const _hubUnmappedLabels = new Set();',
    between('function doorSlotRecipesToday(', 'function doorLabelUncheckedTagHTML('), fn('doorText'), fn('escapeHtml'),
    lineOf('function _slotText('), between('const DOOR_LINE_SIDE_IDS', '\n') + '\n', between('const DOOR_LINE_EXTRAS', '\n') + '\n', fn('doorLinePieces'),
    fn('getVegAltAllergenStr'), fn('mergeVegAltAllergenFloor'), fn('getVegAltSlotAllergenStr'),
    between('const DOOR_DECLARED_FREE = ', '\n'), fn('stripDeclaredFreeAllergens'),
    'this.doorDatedMealFor = () => null;',
    lineOf('const DOOR_KITCHEN_ALT_FIELDS = '), fn('doorKitchenAlternatives'), fn('doorAddKitchenPlateFlags'), fn('doorRegularServiceNote'),
    between('const CONFLICT_MAP = [', '\n];\n') + '\n];\n', fn('doorAllergenStrFlags'),
    between('const DOOR_LABEL_CHECK_SKIP_TAGS', 'function doorSectionLineNotes('), fn('doorSectionLineNotes'), fn('doorSectionAllergenStr'),
    fn('doorPlateItemsLine'), fn('doorNewerMealPlatingLine'), fn('doorSplitDishes'),
    fn('doorPlateFacts'), fn('computePlatingData')
  ].join('\n'), c, { filename: 'index.html#f1a', timeout: 30000 });
  return c;
}
const RES = [{ room: '9001', rawRestriction: 'No Sesame', tags: ['No Sesame'] }, { room: '9002', rawRestriction: 'Halal', tags: ['Halal'] }, { room: '9003', rawRestriction: 'Regular', tags: ['Regular'] }];

test('F1a-9 the plating sheet reads every item of a list, keeps their allergens on the plates, and prints a red line', () => {
  const c = platingBox(listMenu(), RES);
  const pd = c.computePlatingData('lunch', '3', 'SATURDAY');
  assert.equal(pd.plateItems, 'Also on the plate: Fajita Chicken Strips, Sesame bun');
  assert.match(pd.newerMeal || '', /Check this meal in a newer DOOR/);
  const halal = pd.sections.find(s => /halal/i.test(s.rule.key));
  if (halal) assert.match(c.doorSectionAllergenStr(halal, pd), /SESAME/, 'the bun reaches the halal plate');
  assert.match(c.getVegAltSlotAllergenStr(listDay().lunch_slots, ['mainalt', 'starch', 'vegside', 'xtra', 'platextras'], 'halal'), /SESAME/);
  const vg = c.getVegAltSlotAllergenStr(listDay('items').lunch_slots, null, 'vegan');
  assert.match(vg, /TREE NUTS/, 'an items-shaped vegan box reaches the vegan plate');
  // The sheet (screen and print) and the workbook print the line.
  assert.match(fn('buildPlatingHtml'), /pd\.newerMeal\) h \+= `<tr><td colspan="3" class="ps-meal ps-allergen-unknown ps-newer-meal">\$\{escapeHtml\(pd\.newerMeal\)\}/);
  assert.match(html, /if \(pd\.newerMeal\) addMerged\(pd\.newerMeal, F\.redB/);
});

test('F1a-10 every published meal plates as before: no red line, the same item line', () => {
  const c = platingBox(MENU, RES);
  everyMeal((w, d, p, day) => {
    const pd = c.computePlatingData(p, w, d);
    assert.equal('newerMeal' in pd, false, 'Wk' + w + ' ' + d + ' ' + p);
    // Re-pinned 2026-11-30 (F4 data, publication 78): Wk1 THU lunch holds a list of two items (Vegan Chili, Toppings), the
    // first published list; the sheet line names each item, in order.
    const s = day[p + '_slots'] && day[p + '_slots'].platextras;
    const t = (Array.isArray(s) ? s : s ? [s] : []).map(x => String(x.displayText || x.manual || x.recipeName || '').trim()).filter(Boolean).join(', ');
    assert.equal(pd.plateItems, t ? 'Also on the plate: ' + t : '');
  });
});

// ── review fold (2026-11-30): the label check reads each item of a list ───────────────────────────────────────────────
function labelBox(recipes) {
  const c = { console, DOOR_RECIPE_DATA: recipes };
  vm.createContext(c);
  const pv = html.includes('function doorMealHasListBox(') ? PV() : '';
  vm.runInContext([pv, between('function doorSlotRecipesToday(', 'function doorLabelUncheckedTagHTML('),
    lineOf('function _slotText('), between('const DOOR_LINE_SIDE_IDS', '\n') + '\n', between('const DOOR_LINE_EXTRAS', '\n') + '\n',
    fn('doorLinePieces'), fn('doorPlatesLabelUnchecked'), fn('doorMealsToResave')].join('\n'), c, { filename: 'index.html#f1a-label' });
  return c;
}
const CHEX = { recipeName: 'Rice Chex', recipeId: 'rice-chex', allergens: null, category: 'starch_side', stream: 'regular' };
const CHEX_READ = Object.assign({}, CHEX, { allergens: ['Gluten (Oats)'] });

test('F1a-11 an unchecked-label item in a platextras list is named "check label" on the regular and no-pork plates', () => {
  const c = labelBox([CHEX]);
  const day = listDay();
  day.lunch_slots.platextras.push({ recipeName: 'Rice Chex', recipeId: 'rice-chex', labelUnchecked: true, inName: false, flags: {} });
  const plates = J(c.doorPlatesLabelUnchecked(day, 'lunch', null) || {});
  for (const k of ['regular', 'nopork']) assert.ok((plates[k] || []).some(x => x.dish === 'Rice Chex'), k + ' plate names Rice Chex');
  // the same item as a single record is read as before
  const one = J(MENU['3'].SATURDAY); one.lunch_slots.platextras = { recipeName: 'Rice Chex', recipeId: 'rice-chex', labelUnchecked: true, flags: {} };
  assert.ok((J(c.doorPlatesLabelUnchecked(one, 'lunch', null)).regular || []).some(x => x.dish === 'Rice Chex'));
});

test('F1a-12 the re-save list reads each item of a list (a label checked since)', () => {
  const c = labelBox([CHEX_READ]);
  const menu = listMenu();
  menu['3'].SATURDAY.lunch_slots.platextras.push({ recipeName: 'Rice Chex', recipeId: 'rice-chex', labelUnchecked: true, inName: false, flags: {} });
  const out = J(c.doorMealsToResave({ 3: { SATURDAY: menu['3'].SATURDAY } }));
  assert.ok(out.some(x => x.period === 'lunch' && x.dishes.indexOf('Rice Chex') >= 0), 'Wk3 SAT lunch listed for a re-save');
});

test('F1a-13 resolving a held day never rewrites a meal holding a list', () => {
  const src = fn('doorResolveHeldDay');
  const g = src.indexOf('doorDayMealHasList');
  assert.ok(g > 0 && g < src.indexOf('saveMenuBaseOverlay('), 'the list meal is put back from the kitchen copy before the write');
});
