// tests/label_unchecked_gate.mjs — a recipe whose label is not checked is unknown, never safe (C2 DOOR half, 2026-11-18).
// Jason, 2026-11-18 ("follow lean"): CODEX bought items (Rice Chex, Silk coconut yogurt, Kirkland oat and soy drinks)
// arrive as Library records with allergens null until someone reads the package. DOOR keeps null as null, a slot linked
// to such a recipe brings no flags and is marked labelUnchecked, the editor says "label not checked", and on the plating
// sheet every resident with an allergen restriction on a plate holding it reads "check label: <dish>" (an anaphylactic
// resident in red, ANAPHYLACTIC). Nothing changes on today's data: no recipe carries null today (CODEX turns null into []
// until its own PR, after this one). Plan: docs/DOOR_BACK_ON_TRACK_PLAN_2026-11-18.md §5 U3, §9 C2.
// Authored red on main 1faaca8 (the helpers do not exist there). Every resident here is made up.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { servedSlots, byWords, byDish, whileServed, where, plateOf } from './helpers/served_dish.mjs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/\r\n?/g, '\n');
const json = (f) => JSON.parse(fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'));
function between(a, b) { const s = html.indexOf(a); assert.ok(s >= 0, 'missing ' + a); const e = html.indexOf(b, s); assert.ok(e > s, 'missing ' + b); return html.slice(s, e); }
function fn(name) { return between('function ' + name + '(', '\n}\n') + '\n}\n'; }
const fnOpt = (name) => (html.includes('function ' + name + '(') ? fn(name) : '');
const lineOf = (prefix) => { const s = html.indexOf(prefix); assert.ok(s >= 0, 'missing ' + prefix); return html.slice(s, html.indexOf('\n', s)) + '\n'; };
const J = (v) => JSON.parse(JSON.stringify(v));

// ── 1. the shared Library overlay keeps null ─────────────────────────────────────────────────────────────────────────
const core = between('/* DOOR_TESTABLE_CORE_START shared-recipes */', '/* DOOR_TESTABLE_CORE_END shared-recipes */');
const sb = vm.createContext({});
vm.runInContext(core + '\nglobalThis.overlay = doorOverlaySharedRecipes; globalThis.one = doorSharedDoorRecord; globalThis.unchecked = typeof doorRecipeLabelUnchecked === "function" ? doorRecipeLabelUnchecked : undefined;', sb);
const BASE = [
  { recipeName: 'Granola', allergens: ['Gluten (Oats)', 'Tree Nuts (Almonds)'], category: 'breakfast', stream: 'regular', recipeId: 'granola' },
  { recipeName: 'Plain Rice', allergens: [], category: 'starch_side', stream: 'vegan', recipeId: 'plain-rice' },
  { recipeName: 'Oat Drink', allergens: null, category: 'breakfast', stream: 'vegan', recipeId: 'oat-drink' }
];
const door = (recipeName, extra) => Object.assign({ recipeName, allergens: null, category: 'breakfast', stream: 'regular' }, extra || {});

test('the shared Library keeps allergens null as not checked, never [] or None', () => {
  const rec = { recipeName: 'Rice Chex', door: door('Rice Chex', { recipeId: 'rice-chex' }) };
  const d = J(sb.one(rec));
  assert.equal(d.allergens, null, 'null stays null');
  const out = J(sb.overlay(BASE, { recipes: [rec] }));
  const chex = out.list.find((r) => r.recipeName === 'Rice Chex');
  assert.equal(chex.allergens, null);
  assert.equal(sb.unchecked(chex), true);
  assert.deepEqual(out.receipt.added, ['Rice Chex']);
  assert.deepEqual(out.receipt.labelUnchecked, ['Rice Chex']);
  assert.deepEqual(out.receipt.skipped, [], 'a null record is read, not left out');
  // the one rule: checked lists are checked, [] included; null and not-a-list are not
  assert.equal(sb.unchecked(BASE[0]), false);
  assert.equal(sb.unchecked(BASE[1]), false, '[] is checked, none');
  assert.equal(sb.unchecked(BASE[2]), true);
  assert.equal(sb.unchecked({ recipeName: 'X' }), true, 'no allergens at all is not checked');
  // malformed lists are still refused
  assert.equal(sb.one({ recipeName: 'X', door: door('X', { allergens: 'Gluten' }) }), null);
  assert.equal(sb.one({ recipeName: 'X', door: door('X', { allergens: [1] }) }), null);
});

test('Option C: a shared copy not checked is never a removal and never none', () => {
  // over a CODEX list with real allergens: the list stays, marked not checked
  const out = J(sb.overlay(BASE, { recipes: [{ recipeName: 'Granola', door: door('Granola') }] }));
  const g = out.list.find((r) => r.recipeName === 'Granola');
  assert.deepEqual(g.allergens, ['Gluten (Oats)', 'Tree Nuts (Almonds)'], 'no warning comes off');
  assert.equal(g.labelUnchecked, true);
  assert.equal(sb.unchecked(g), true);
  assert.equal(g.recipeId, 'granola');
  assert.deepEqual(out.receipt.replaced, ['Granola']);
  // a confirmed removal does not apply to a list nobody checked
  const conf = J(sb.overlay(BASE, { recipes: [{ recipeName: 'Granola', door: door('Granola', { removedAllergens: ['Tree Nuts'] }) }] }));
  assert.deepEqual(conf.list.find((r) => r.recipeName === 'Granola').allergens, ['Gluten (Oats)', 'Tree Nuts (Almonds)']);
  // over a checked-none list: not checked, null (never read as none)
  const rice = J(sb.overlay(BASE, { recipes: [{ recipeName: 'Plain Rice', door: door('Plain Rice', { stream: 'vegan' }) }] })).list.find((r) => r.recipeName === 'Plain Rice');
  assert.equal(rice.allergens, null);
  // a checked shared list over a null base is checked, with nothing kept from null
  const read = J(sb.overlay(BASE, { recipes: [{ recipeName: 'Oat Drink', door: door('Oat Drink', { allergens: ['Gluten (Oats)'], stream: 'vegan' }) }] })).list.find((r) => r.recipeName === 'Oat Drink');
  assert.deepEqual(read.allergens, ['Gluten (Oats)']);
  assert.equal(sb.unchecked(read), false);
  // vegan-friendly is never kept on a kept Milk label
  const milk = J(sb.overlay([{ recipeName: 'Yogurt', allergens: ['Milk (Milk)'], category: 'breakfast', stream: 'regular' }],
    { recipes: [{ recipeName: 'Yogurt', door: door('Yogurt', { veganFriendly: true }) }] })).list[0];
  assert.equal(milk.veganFriendly, false);
});

test('the flow block reads a recipe not checked as unknown', () => {
  const src = fn('doorFlowRecipeInput');
  assert.match(src, /allergens:Array\.isArray\(r\.allergens\) && r\.labelUnchecked !== true \? r\.allergens\.slice\(\) : null/);
});

// ── the slot and plate helpers in a vm ───────────────────────────────────────────────────────────────────────────────
const RECIPES = [
  { recipeName: 'Rice Chex', allergens: null, category: 'starch_side', stream: 'regular', recipeId: 'rice-chex' },
  { recipeName: 'Silk Coconut Yogurt', allergens: null, category: 'veg_side', stream: 'vegan', recipeId: 'silk-coconut-yogurt' },
  { recipeName: 'Soy Glazed Chicken', allergens: ['Soy (Soy Sauce)'], category: 'protein', stream: 'regular', recipeId: 'soy-glazed-chicken' },
  { recipeName: 'Baked Tofu', allergens: ['Soy (Tofu)'], category: 'protein', stream: 'vegan', recipeId: 'baked-tofu' },
  { recipeName: 'Steamed Rice', allergens: [], category: 'starch_side', stream: 'vegan', recipeId: 'steamed-rice' }
];
function harness(recipes, residents, menu) {
  const c = { console, DOOR_RECIPE_DATA: recipes, REGISTRY_LIST: residents || [], anaphRooms: [], getMenuData: () => menu || {},
    loadSpecialMeals: () => ({}), loadMealSwaps: () => ({}), document: { getElementById: () => null }, showToast: () => {},
    renderSlots() {}, renderSmSlots() {}, updateSlotSummary() {}, updateSmSlotSummary() {}, MEAL_SLOT_STATE: {}, SM_SLOT_STATE: {},
    SLOT_HELD: {}, SLOT_OFFERED: {}, _slotRenderDepth: 0, doorIcon: () => '' };
  vm.createContext(c);
  vm.runInContext([
    html.match(/const TAG_LABELS_MAP = \{[\s\S]*?\n\};/)[0],
    core,
    between('const ROUTING_TAGS = new Set([', 'function migrateResidentTiers('),
    between('const ROUTING_RULES = [', '// ============================================================') + between('function computeSections(', 'let mcWeek ='),
    between('/* DOOR_TESTABLE_CORE_START compliance-conflicts */', '/* DOOR_TESTABLE_CORE_END compliance-conflicts */'),
    fn('formatConflictNote'), fn('getRoomBase'), fn('findRoommates'), fn('doorIsAnaphResident'), fn('getAnaphConflictRooms'),
    between('const HUB_ALLERGEN_MAP = {', '\n};\n') + '\n};\n', between('const FLAG_DEFS = [', '\n];\n') + '\n];\n',
    fn('flagsToAllergenStr'), fn('emptyMealFlags'), fn('hasCarbAccommodation'), fn('_hubAllergenResolve'), fn('hubAllergenToFlags'),
    'const _hubUnmappedLabels = new Set();', between('const DOOR_NON_CODEX_TICKS', '\n') + '\n', fn('doorLinkFlags'),
    between(html.includes('function doorSlotRecipesToday(') ? 'function doorSlotRecipesToday(' : 'function doorSlotRecipeToday(', 'function doorLabelUncheckedTagHTML('),
    fn('doorLabelUncheckedTagHTML'), fn('doorLabelUncheckedLinesHTML'), fn('doorText'), fn('escapeHtml'),
    lineOf('function _slotText('), between('const DOOR_LINE_SIDE_IDS', '\n') + '\n', between('const DOOR_LINE_EXTRAS', '\n') + '\n', fn('doorLinePieces'),
    // 2026-11-30 (F4 data, #327 review fold): the published menu holds a list box (Wk1 THU lunch), so the list helpers
    // the plate readers call are loaded too.
    fn('doorListBoxIds'), fn('doorSlotIsList'), fn('doorListBoxItems'), fn('doorListItemKey'), fn('doorListItemBase'), fn('doorBaseSlotId'),
    fn('doorSlotsFlat'), fn('doorIdsFor'), fn('doorSlotsAt'),
    fn('getVegAltAllergenStr'), fn('mergeVegAltAllergenFloor'), fn('getVegAltSlotAllergenStr'),
    between('const DOOR_DECLARED_FREE = ', '\n'), fn('stripDeclaredFreeAllergens'),
    'this.doorDatedMealFor = () => null;',
    lineOf('const DOOR_KITCHEN_ALT_FIELDS = '), fn('doorKitchenAlternatives'), fn('doorAddKitchenPlateFlags'), fn('doorRegularServiceNote'),
    between('const CONFLICT_MAP = [', '\n];\n') + '\n];\n', fn('doorAllergenStrFlags'),
    between('const DOOR_LABEL_CHECK_SKIP_TAGS', 'function doorSectionLineNotes('), fn('doorSectionLineNotes'), fn('doorSectionAllergenStr'),
    fn('doorPlateFacts'), fn('computePlatingData'),   // 2026-11-19 (Edit Menu redesign S2a): the plate facts moved into doorPlateFacts
   
    between('const MEAL_SLOT_DEFS = [', '\n];\n') + '\n];\n', fn('recipeMatchesSlotDef'), fn('doorKeepCapturedFlags'),
    fn('slotSelect'), fn('slotAutoSave'), fn('_buildSlotSnapshot'), fn('doorMakeLineVersion'),
    // review fold (2026-11-18): the name-read dishes, the Special Meal blur, the search preview, the re-save list
    fn('doorSplitDishes'), fn('_allergenPreview'),   // 2026-11-29 (A8): smSlotSelect / smSlotAutoSave retired with the Special Meal editor
    'function isHubLoaded() { return true; }'
  ].join('\n'), c, { filename: 'index.html#label-unchecked', timeout: 30000 });
  return c;
}

test('linking a recipe not checked sets no flags and marks the slot; a checked one is as before', () => {
  const c = harness(RECIPES);
  c.slotSelect('starch', 'Rice Chex');
  const s = J(c.MEAL_SLOT_STATE.starch);
  assert.equal(s.labelUnchecked, true);
  assert.equal(s.recipeId, 'rice-chex');
  assert.deepEqual(Object.keys(s.flags).filter((k) => s.flags[k]), [], 'no allergen flag from a label nobody read');
  c.slotSelect('main', 'Soy Glazed Chicken');
  const m = J(c.MEAL_SLOT_STATE.main);
  assert.equal('labelUnchecked' in m, false, 'a checked recipe carries no mark (byte-identical slot)');
  assert.equal(m.flags.hasSoy, true);
  // typed and committed with Enter, and on the Special Meal editor. Re-pinned 2026-11-19 (Edit Menu redesign S1): a
  // click away from a recipe name links nothing (held, Save asks); Enter on the exact name still links it.
  c.MEAL_SLOT_STATE.vegside = null;
  c.slotAutoSave('vegside', 'Silk Coconut Yogurt');
  assert.equal(c.MEAL_SLOT_STATE.vegside, null, 'a blur on the name links nothing');
  assert.equal(c.SLOT_HELD.vegside.kind, 'exact');
  c.slotAutoSave('vegside', 'Silk Coconut Yogurt', 'enter');
  assert.equal(c.MEAL_SLOT_STATE.vegside.labelUnchecked, true);
  // Re-pinned 2026-11-29 (A8): the Special Meal editor folded into Edit Menu's Just on <date>; its checks are retired.
  // a line version too
  assert.equal(J(c.doorMakeLineVersion('Rice Chex')).labelUnchecked, true);
  // the saved slots carry the mark; a checked slot gains no key
  const snap = J(c._buildSlotSnapshot());
  assert.equal(snap.starch.labelUnchecked, true);
  assert.equal('labelUnchecked' in snap.main, false);
});

test('read again from today: a later label check clears the mark and brings the flags', () => {
  const recipes = J(RECIPES);
  const c = harness(recipes);
  c.slotSelect('starch', 'Rice Chex');
  c.MEAL_SLOT_STATE.starch.flags.hasCorn = true;   // a tick set by hand
  assert.equal(c.doorSlotLabelUnchecked(c.MEAL_SLOT_STATE.starch), true);
  recipes[0].allergens = ['Gluten (Barley Malt)'];   // the package is read
  // until the editor shows it, plating reads it as checked since, naming what the label holds (review fold P2-2)
  assert.deepEqual(J(c.doorSlotLabelState(c.MEAL_SLOT_STATE.starch)), { checkedSince: true, known: ['Gluten'] });
  c.doorRefreshLabelChecks(c.MEAL_SLOT_STATE);
  const s = J(c.MEAL_SLOT_STATE.starch);
  assert.equal('labelUnchecked' in s, false);
  assert.equal(s.flags.hasGluten, true, 'the checked label brings its allergens');
  assert.equal(s.flags.hasCorn, true, 'a tick set by hand stays');
  // a re-confirm of the same recipe takes the checked flags, not the empty ones captured before
  const c2 = harness(J(RECIPES));
  c2.slotSelect('starch', 'Rice Chex');
  c2.DOOR_RECIPE_DATA[0].allergens = ['Gluten (Barley Malt)'];
  c2.slotSelect('starch', 'Rice Chex');
  assert.equal(c2.MEAL_SLOT_STATE.starch.flags.hasGluten, true);
  assert.equal('labelUnchecked' in c2.MEAL_SLOT_STATE.starch, false);
  // and a recipe that turns not checked marks a slot linked while it was checked
  const c3 = harness(J(RECIPES));
  c3.slotSelect('main', 'Soy Glazed Chicken');
  c3.DOOR_RECIPE_DATA[2].allergens = null;
  assert.equal(c3.doorSlotLabelUnchecked(c3.MEAL_SLOT_STATE.main), true);
});

test('the editor shows an amber "label not checked" tag and a preview line; Save is never blocked by it', () => {
  const c = harness(RECIPES);
  assert.match(c.doorLabelUncheckedTagHTML(), /label not checked/);
  assert.match(c.doorLabelUncheckedTagHTML(), /amber-pale/);
  const lines = c.doorLabelUncheckedLinesHTML(['Rice Chex', '<b>x</b>']);
  assert.match(lines, /Rice Chex: label not checked/);
  assert.match(lines, /&lt;b&gt;x&lt;\/b&gt;: label not checked/, 'the dish name is escaped');
  c.slotSelect('starch', 'Rice Chex');
  c.slotSelect('main', 'Soy Glazed Chicken');
  assert.deepEqual(J(c.doorUncheckedSlotDishes(c.MEAL_SLOT_STATE)), ['Rice Chex']);
  // wired: both slot cards, both summaries
  // Re-pinned 2026-11-29 (A5 data): a typed dish can carry the mark too, so the tag line breaks before Label read.
  assert.match(fn('renderSlotCard'), /doorSlotLabelUnchecked\(state\)\s*\? doorLabelUncheckedTagHTML\(\)/);
  // Re-pinned 2026-11-19 (U2): the badge's Add them button sits between the badge and the label tag.
  assert.match(fn('renderSlotCard'), /\$\{matchBadge\}\$\{changedBtn\}\$\{labelTag\}/);
  assert.match(fn('updateSlotSummary'), /doorLabelUncheckedLinesHTML\(doorUncheckedSlotDishes\(MEAL_SLOT_STATE\)\)/);
  assert.match(fn('renderSlots'), /doorRefreshLabelChecks\(MEAL_SLOT_STATE\)/);
  // no save path reads the mark to hold or refuse
  for (const name of ['saveMenuEdit', 'doorSaveJustOn']) assert.doesNotMatch(fn(name), /labelUnchecked[^\n]*(return|throw|doorAsk)/, name);   // 2026-11-29 (A8): the dated save replaced saveSpecialMeal
});

// ── 3. the plating sheet ─────────────────────────────────────────────────────────────────────────────────────────────
const R = (room, tags, extra) => Object.assign({ room, rawRestriction: tags.join(', ') || 'Regular', tags }, extra || {});
const RESIDENTS = [
  R('9001', ['No Soy']),                              // allergen-restricted, regular plate
  R('9002', ['Regular']),                             // no restriction
  R('9003', ['Regular'], { isAnaph: true, anaphTags: ['peanuts'] }),   // anaphylactic, not contained by this meal
  R('9004', ['Vegan', 'No Sesame']),                  // vegan plate, allergen-restricted
  R('9005', ['Vegan'])                                // vegan plate, no restriction
];
function menuWith(starchRecipe) {
  return { 1: { MONDAY: {
    lunch: 'Soy Glazed Chicken, ' + starchRecipe, lunch_veg: 'Baked Tofu, ' + starchRecipe,
    lunch_flags: { hasSoy: true, hasChicken: true },
    lunch_slots: {
      main: { recipeName: 'Soy Glazed Chicken', recipeId: 'soy-glazed-chicken', flags: { hasSoy: true, hasChicken: true } },
      starch: { recipeName: starchRecipe, flags: {} },
      veganalt: { recipeName: 'Baked Tofu', recipeId: 'baked-tofu', flags: { hasSoy: true } }
    } } } };
}
function seatNotes(c, pd) {
  const out = {};
  pd.sections.forEach((s) => s.residents.forEach((r) => {
    out[r.room] = s.rule.key === 'regular'
      ? ((pd.regularNotes.find((n) => n.room === r.room) || {}).labelNote || '')
      : c.doorSectionLineNotes(r, s, pd.mealFlags, c.doorSectionAllergenStr(s, pd));
  }));
  return out;
}

test('a plate holding a dish not checked: "check label" for allergen-restricted residents, none for others, red for anaphylactic', () => {
  const c = harness(RECIPES, RESIDENTS.map((r) => ({ ...r })), menuWith('Rice Chex'));
  const pd = c.computePlatingData('lunch', '1', 'MONDAY');
  const notes = seatNotes(c, pd);
  assert.match(notes['9001'], /check label: Rice Chex/);
  assert.equal(notes['9002'], '', 'an unrestricted resident gets no note');
  assert.equal(notes['9003'], 'ANAPHYLACTIC: check label: Rice Chex');
  const anaphRow = pd.regularNotes.find((n) => n.room === '9003');
  assert.equal(anaphRow.labelRed, true, 'drawn red');
  assert.equal(pd.regularNotes.find((n) => n.room === '9001').labelRed, false);
  assert.match(notes['9004'], /check label: Rice Chex/, 'the vegan plate shares the side');
  assert.doesNotMatch(notes['9005'] || '', /check label/);
  // never enumerable: no copy, count or published file carries it
  assert.equal(Object.keys(pd.mealFlags).includes('_labelUnchecked'), false);
  assert.doesNotMatch(JSON.stringify(pd.mealFlags), /labelUnchecked/);
  // routing counts are the same as with the label checked
  const c2 = harness(RECIPES.map((r) => (r.recipeName === 'Rice Chex' ? { ...r, allergens: [] } : r)), RESIDENTS.map((r) => ({ ...r })), menuWith('Rice Chex'));
  const pd2 = c2.computePlatingData('lunch', '1', 'MONDAY');
  const seats = (p) => p.sections.map((s) => s.rule.key + ':' + s.residents.map((r) => r.room).join(','));
  assert.deepEqual(J(seats(pd)), J(seats(pd2)));
  assert.equal(pd.regCount, pd2.regCount);
  assert.deepEqual(seatNotes(c2, pd2), { '9001': '', '9002': '', '9003': '', '9004': '', '9005': '' });
  // a dish only on the vegan line marks the vegan plate only
  const veganOnly = { slots: { main: { recipeName: 'Soy Glazed Chicken' }, veganalt: { recipeName: 'Silk Coconut Yogurt' } } };
  const plates = J(c.doorPlatesLabelUnchecked({ lunch_slots: veganOnly.slots }, 'lunch', null));
  const names = (o) => Object.fromEntries(Object.keys(o).map((k) => [k, o[k].map((x) => x.dish)]));
  // Re-pinned 2026-11-19 (call 3, Jason: "Yes follow lean"): the alternative plates are listed too; with no kitchen dish
  // named each is the regular plate it is made from, and the anaphylactic plate is empty.
  assert.deepEqual(names(plates), { regular: [], vegan: ['Silk Coconut Yogurt'], halal: [], nopork: [], gf: [], diabetic: [], nodairy: [], noegg: [], bland: [], soft: [] });
  // a typed special meal: its linked recipes and the marks saved with it
  const sp = J(c.doorPlatesLabelUnchecked({}, 'lunch', { entry: { linkedRecipes: { main: 'Gone Bar' }, labelUnchecked: ['main'] } }));
  assert.deepEqual(sp.regular.map((x) => x.dish), ['Gone Bar']);
});

test('both renderers draw the note through the one owner, red for an anaphylactic resident; no new block', () => {
  const sheet = fn('buildDaySheet'), preview = fn('buildPlatingHtml');
  for (const [name, src] of [['xlsx', sheet], ['preview', preview]]) {
    assert.match(src, /doorSectionLineNotes\(r, s, mealFlags, sectionAllergenStr\)/, name);
    assert.match(src, /doorLabelCheckNote\(r, doorSectionLabelPlate\(s, mealFlags\), mealFlags\)\.red/, name);
    assert.match(src, /r\.conflictNote, r\.serviceNote, r\.labelNote/, name);
  }
  assert.match(sheet, /F\.noteRed,'F2DCDC',B\.anaph/);
  assert.match(preview, /ps-anaph-row/);
  assert.match(fn('doorSectionLineNotes'), /doorLabelCheckNote\(r, doorSectionLabelPlate\(section, f\), f\)\.note/);
});

// ── 4. today's data: the mark is checked by its effect ───────────────────────────────────────────────────────────────
// 2026-12-04 (docs/DOOR_LIVE_MENU_TESTS_PLAN_2026-12-04.md M3; Jason: "Follow lean"): this test pinned the exact list of
// labelUnchecked marks on today's menu, so it went red whenever staff moved a marked meal or read a label. Recorded
// 2026-12-04 from publication 2026-12-04T14:18:08.992Z (menu_current.json _meta.exported), no longer re-checked: the
// marks were .1.THURSDAY.lunch_slots.platextras.1 (typed Toppings, listed on the regular, vegan and halal plates),
// .2.THURSDAY.dinner_slots.mainalt (typed Halal beef sausages, the halal plate only) and .3.SATURDAY.lunch_slots.platextras
// (Fajita Chicken Strips, the regular plate, never the vegan plate). What stays live: every marked item reads
// "check label: <dish>" on each plate that serves it (made-up allergic residents), a plate without a marked item reads as
// it would without the mark, and the three confirmed marks, while served, keep the mark or have an answer. Clearing a mark
// through "Label read" is a staff answer, not a fault.
const fallbackRecipes = () => vm.runInNewContext(lineOf('const DOOR_RECIPE_DATA_FALLBACK = ') + ';DOOR_RECIPE_DATA_FALLBACK');
const siblingFeed = new URL('../../conc-recipe-hub/DOOR_RECIPE_DATA.json', import.meta.url);
const MEAL_KEYS = [];
for (const wk of ['1', '2', '3', '4']) for (const day of ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']) for (const period of ['breakfast', 'lunch', 'dinner']) MEAL_KEYS.push([wk, day, period]);
const marked = (menu) => servedSlots(menu, (it) => it.labelUnchecked === true);
const hitWords = (h) => h.item.displayText || h.item.recipeName || h.item.manual || '';

test('today: no recipe is unchecked (the C2 bought items list their allergens since CODEX #384), and a meal with no marked item plates exactly as without the label check', () => {
  const fallback = fallbackRecipes();
  assert.deepEqual(J(fallback.filter((r) => sb.unchecked(r)).map((r) => r.recipeName)), []);
  // Re-pinned 2026-11-18 (CODEX #383, call C2): CODEX now lists four bought items whose label is not checked yet. DOOR reads
  // them by exact name in the regular, vegan and halal texts; today no such text names one, so every meal plates as before.
  // Re-pinned 2026-11-19 (CODEX #384, Jason: "follow lean"): the four now list their published allergens, so none is unchecked.
  // Re-pinned 2026-11-30 (CODEX #442, plate-items P3): Fajita Chicken Strips is a bought item whose label is not read yet, so its
  // allergens are null by design. It is the one recipe allowed to be unchecked; any other unchecked recipe still fails here.
  if (fs.existsSync(siblingFeed)) assert.deepEqual(JSON.parse(fs.readFileSync(siblingFeed, 'utf8')).filter((r) => sb.unchecked(r)).map((r) => r.recipeName).sort().filter((n) => n !== 'Fajita Chicken Strips'), []);
  const menu = json('menu_current.json').menu, state = json('door_state.json');
  const hits = marked(menu);
  const withCheck = harness(fallback, state.residents.map((r) => ({ ...r })), menu);
  const without = harness(fallback, state.residents.map((r) => ({ ...r })), menu);
  without.doorPlatesLabelUnchecked = () => null;   // the build before this slice
  withCheck.anaphRooms.push(...state.anaphRooms); without.anaphRooms.push(...state.anaphRooms);
  let meals = 0;
  for (const [wk, day, period] of MEAL_KEYS) {
    const a = withCheck.computePlatingData(period, wk, day), b = without.computePlatingData(period, wk, day);
    if (!a) { assert.equal(b, null); continue; }
    meals++;
    const here = hits.filter((h) => h.week === wk && h.day === day && h.period === period);
    const at = 'W' + wk + ' ' + day + ' ' + period;
    if (here.length) {
      // only the marked dishes are listed, each on its own plate; the seats do not move
      const words = here.map((h) => hitWords(h).toLowerCase());
      for (const [plate, list] of Object.entries(a.mealFlags._labelUnchecked || {})) for (const dish of dishesOf(list)) assert.ok(words.includes(String(dish).toLowerCase()), at + ': ' + plate + ' lists unmarked ' + dish);
      for (const h of here) assert.ok(dishesOf(a.mealFlags._labelUnchecked[plateOf(h)]).some((d) => d.toLowerCase() === hitWords(h).toLowerCase()), where(h) + ': its plate does not list it');
      const seats = (p) => p.sections.map((s) => s.rule.key + ':' + s.residents.map((r) => r.room).join(','));
      assert.deepEqual(J(seats(a)), J(seats(b)), at + ': the seats do not move');
      continue;
    }
    assert.equal(a.mealFlags._labelUnchecked, undefined, at);
    assert.equal(JSON.stringify([a.sections, a.regularNotes, a.anaphSect, a.allergenStr, a.vegAllergenStr]), JSON.stringify([b.sections, b.regularNotes, b.anaphSect, b.allergenStr, b.vegAllergenStr]), at);
    assert.deepEqual(seatNotes(withCheck, a), seatNotes(without, b), at);
  }
  assert.equal(meals, 84);
});

test('today: every marked item reads "check label: <dish>" for an allergic resident on each plate that serves it', (t) => {
  const menu = json('menu_current.json').menu;
  const hits = marked(menu);
  // made-up residents: one allergen-restricted resident for the regular, vegan and halal plates, one unrestricted
  const people = () => [R('9101', ['No Sesame']), R('9102', ['Vegan', 'No Sesame']), R('9103', ['Halal', 'No Sesame']), R('9104', ['Regular'])];
  const c = harness(fallbackRecipes(), people(), menu);
  whileServed(t, 'items marked label not checked', hits, (h) => {
    const pd = c.computePlatingData(h.period, h.week, h.day);
    const notes = {};
    let named = false;
    pd.sections.forEach((s) => s.residents.forEach((r) => {
      const note = s.rule.key === 'regular' ? ((pd.regularNotes.find((n) => n.room === r.room) || {}).labelNote || '') : c.doorSectionLineNotes(r, s, pd.mealFlags, c.doorSectionAllergenStr(s, pd));
      notes[r.room] = note;
      const plate = c.doorSectionLabelPlate(s, pd.mealFlags);
      const listed = (pd.mealFlags._labelUnchecked[plate] || []).filter((x) => !x.known).map((x) => x.dish);
      if (r.room === '9104') { assert.doesNotMatch(note, /check label/, where(h) + ': an unrestricted resident gets no note'); return; }
      if (!listed.length) assert.doesNotMatch(note, /check label/, where(h) + ': ' + plate + ' plate holds no marked item');
      for (const d of listed) assert.ok(note.includes('check label: ') && note.includes(d), where(h) + ': ' + r.room + ' on the ' + plate + ' plate reads ' + JSON.stringify(note));
      if (listed.some((d) => d.toLowerCase() === hitWords(h).toLowerCase())) named = true;
    }));
    assert.ok(named, where(h) + ': no allergic resident reads check label: ' + hitWords(h) + ' ' + JSON.stringify(notes));
  });
});

test('the confirmed marks: while served, each keeps label not checked or has an answer', (t) => {
  const menu = json('menu_current.json').menu;
  const recipes = fallbackRecipes().concat(fs.existsSync(siblingFeed) ? JSON.parse(fs.readFileSync(siblingFeed, 'utf8')) : []);
  const labelChecked = (item) => {
    const rs = recipes.filter((r) => (item.recipeId && r.recipeId === item.recipeId) || (item.recipeName && String(r.recipeName).toLowerCase() === String(item.recipeName).toLowerCase()));
    return rs.length > 0 && rs.every((r) => !sb.unchecked(r));
  };
  const DISHES = [
    // generic words: also the box (Also on the plate) and a word of its meal (the chili cheese dogs)
    ['Toppings', (h) => byWords('Toppings')(h.item) && h.box === 'platextras' && /chili|hot ?dog/i.test(String(h.meal[h.period] || ''))],
    ['Halal beef sausages', (h) => byWords('Halal beef sausages')(h.item)],
    ['Fajita Chicken Strips', (h) => byDish({ recipeId: 'fajita-chicken-strips', words: 'Fajita Chicken Strips' })(h.item)],
  ];
  const all = servedSlots(menu, () => true);
  for (const [label, match] of DISHES) {
    whileServed(t, label, all.filter(match), (h) => {
      const answered = h.item.declared === true || labelChecked(h.item);
      assert.ok(h.item.labelUnchecked === true || answered, where(h) + ': lost its label-not-checked mark with no answer');
    });
  }
});

// ── review fold (2026-11-18): the independent food-safety review of 8c07d54 said FIX FIRST ───────────────────────────
const dishesOf = (list) => (list || []).map((x) => x.dish);
function breakfastMenu(reg, veg) {
  return { 1: { MONDAY: { breakfast: reg, breakfast_veg: veg, breakfast_flags: { hasGluten: true } } } };
}
function seatOf(pd, room) { for (const s of pd.sections) if (s.residents.some((r) => r.room === room)) return s; return null; }
function noteOf(c, pd, room) {
  const s = seatOf(pd, room);
  if (!s) return null;
  if (s.rule.key === 'regular') { const n = pd.regularNotes.find((x) => x.room === room); return n ? n.labelNote || '' : ''; }
  return c.doorSectionLineNotes(s.residents.find((r) => r.room === room), s, pd.mealFlags, c.doorSectionAllergenStr(s, pd));
}

test('P1: a breakfast with no slots reads a bought item by its name, on the vegan and the regular plate', () => {
  const res = [R('9101', ['Vegan', 'No Coconut']), R('9102', ['Vegan'], { isAnaph: true, anaphTags: ['soy'] }), R('9103', ['Vegan']),
    R('9104', ['No Soy']), R('9105', ['No Eggs'])];
  const c = harness(RECIPES, res.map((r) => ({ ...r })), breakfastMenu('Rice Chex, Milk', 'Toast, Silk Coconut Yogurt'));
  const pd = c.computePlatingData('breakfast', '1', 'MONDAY');
  assert.match(noteOf(c, pd, '9101'), /check label: Silk Coconut Yogurt/);
  assert.equal(noteOf(c, pd, '9102'), 'ANAPHYLACTIC: check label: Silk Coconut Yogurt');
  assert.doesNotMatch(noteOf(c, pd, '9103') || '', /check label/);
  assert.match(noteOf(c, pd, '9104'), /check label: Rice Chex/, 'an exact name on the regular text');
  assert.equal(pd.mealFlags._vegAltSafe, false, 'unknown is not safe: no one joins the vegan plate for it');
  // the name lookup hands back what it matched without a checked label
  const out = [];
  c.getVegAltAllergenStr('Toast, Silk Coconut Yogurt', out);
  assert.deepEqual(J(out), ['Silk Coconut Yogurt']);
  assert.deepEqual(J(c.doorTextUncheckedDishes('Rice Chex, milk')), ['Rice Chex']);
  assert.deepEqual(J(c.doorTextUncheckedDishes('rice chex')), ['rice chex'], 'any case');
});

test('P2-1: two records of one name, any case, or a marked recipe that left the list read as not checked', () => {
  const dup = RECIPES.concat([{ recipeName: 'Soy Glazed Chicken', allergens: null, category: 'protein', stream: 'regular' }]);
  const c = harness(dup);
  assert.equal(c.doorSlotLabelUnchecked({ recipeName: 'Soy Glazed Chicken' }), true, 'one of two is not checked');
  assert.equal(c.doorSlotLabelUnchecked({ recipeName: 'rice chex' }), true, 'any case');
  assert.equal(c.doorSlotLabelUnchecked({ recipeName: 'Gone Bar', labelUnchecked: true }), true);
  // a linked recipe that is not on this list, with no mark, stays as before (offline lists lack many recipes)
  assert.equal(c.doorSlotLabelUnchecked({ recipeName: 'Gone Bar' }), false);
});

test('P2-2: a label checked since names its allergens and asks for a re-save; published flags do not move', () => {
  const recipes = J(RECIPES);
  recipes[0].allergens = ['Gluten (Barley Malt)'];
  const menu = menuWith('Rice Chex');
  menu[1].MONDAY.lunch_slots.starch.labelUnchecked = true;
  const c = harness(recipes, RESIDENTS.map((r) => ({ ...r })), menu);
  assert.deepEqual(J(c.doorSlotLabelState(menu[1].MONDAY.lunch_slots.starch)), { checkedSince: true, known: ['Gluten'] });
  const pd = c.computePlatingData('lunch', '1', 'MONDAY');
  assert.equal(noteOf(c, pd, '9001'), 'Rice Chex label checked since: contains Gluten, re-save the meal');
  assert.notEqual(pd.mealFlags.hasGluten, true, 'the meal flags are the saved ones');
  assert.deepEqual(J(c.doorMealsToResave(menu)), [{ week: '1', day: 'MONDAY', period: 'lunch', dishes: ['Rice Chex'] }]);
  assert.match(html, /id="mc-label-resave-banner"/);
  assert.match(fn('renderLabelResaveBanner'), /escapeHtml/);
});

test('P2-3: an anaphylactic resident on an alternative plate gets every unchecked dish, in red', () => {
  const menu = menuWith('Rice Chex');
  menu[1].MONDAY.lunch_flags.hasGluten = true;
  const res = [R('9201', ['GF'], { isAnaph: true, anaphTags: ['peanuts'] }), R('9202', ['GF'])];
  const c = harness(RECIPES, res.map((r) => ({ ...r })), menu);
  const pd = c.computePlatingData('lunch', '1', 'MONDAY');
  assert.equal(seatOf(pd, '9201').rule.key, 'gf');
  assert.match(noteOf(c, pd, '9201'), /ANAPHYLACTIC: check label: Rice Chex$/);
  assert.equal(c.doorLabelCheckNote(res[0], null, pd.mealFlags).red, true);
  // Re-pinned 2026-11-19 (call 3): the gluten-free plate is read now. With no kitchen GF dish it is the regular plate,
  // which holds the bought item, so a GF resident on it gets the note too.
  assert.match(noteOf(c, pd, '9202') || '', /check label: Rice Chex/, 'the gluten-free plate is read');
});

test('P3: halal and no-pork plates, the list-only anaphylactic room, anaphTags, and every link path marks', () => {
  const c = harness(RECIPES);
  const slots = { main: { recipeName: 'Soy Glazed Chicken' }, mainalt: { recipeName: 'Rice Chex' }, noporkalt: { recipeName: 'Silk Coconut Yogurt' } };
  const p = J(c.doorPlatesLabelUnchecked({ lunch_slots: slots }, 'lunch', null));
  assert.deepEqual(dishesOf(p.halal), ['Rice Chex']);
  assert.deepEqual(dishesOf(p.nopork), ['Silk Coconut Yogurt']);
  assert.deepEqual(dishesOf(p.regular), []);
  assert.equal(c.doorSectionLabelPlate({ rule: { key: 'halal', altType: 'halal_alt' } }, {}), 'halal');
  const f = {}; Object.defineProperty(f, '_labelUnchecked', { value: p });
  // a room only on the anaphylactic list, with no flag and no allergen tag
  c.anaphRooms.push('9301');
  assert.deepEqual(J(c.doorLabelCheckNote(R('9301', ['Halal']), 'halal', f)), { note: 'ANAPHYLACTIC: check label: Rice Chex', red: true });
  assert.equal(c.doorResidentAllergenRestricted(R('9302', ['Regular'], { anaphTags: ['soy'] })), true);
  assert.equal(c.doorResidentAllergenRestricted(R('9303', ['Halal', 'Soft Meals'])), false);
  // the search preview names an unchecked label (Re-pinned 2026-11-29 (A8): the Special Meal editor folded into Edit Menu's Just on <date>; its checks are retired.)
  assert.match(c._allergenPreview(null, true), /label not checked/);
  assert.equal(c._allergenPreview(['Soy (Tofu)'], false).includes('label not checked'), false);
  for (const site of ['slotSearch']) assert.match(fn(site), /_allergenPreview\(r\.allergens, typeof doorRecipeLabelUnchecked === 'function' && doorRecipeLabelUnchecked\(r\)\)/, site);
  // Rex import, special-meal save, openMenuEdit restore
  assert.match(between('/* DOOR_TESTABLE_CORE_START rex-week */', '/* DOOR_TESTABLE_CORE_END rex-week */'), /doorRecipeLabelUnchecked\(r\)\) s\.labelUnchecked = true/);
  // 2026-11-29 (A8): a dated save carries the slots whole in _meal, each with its own label mark (no separate list)
  assert.match(fn('doorSaveJustOn'), /_meal: meal/);
  assert.match(fn('openMenuEdit'), /doorMarkLabelUnchecked : \(x => x\)\)\(\{ recipeName, flags: hubAllergenToFlags\(recipe\.allergens\) \}, recipe\)/);
  // the red XLSX row in both note paths
  assert.match(fn('buildDaySheet'), /if \(r\.labelRed\) addRow\(xCell\(r\.rawRestriction, F\.anaph, 'F2DCDC', B\.anaph\)/);
});

// ── 5. call 3 (2026-11-19, Jason: "Yes follow lean"): the alternative plates are read too ────────────────────────────
// A plate the kitchen names (gluten free, diabetic, no dairy, no egg / mustard, bland, soft, anaphylactic) is read from
// its own text by exact recipe name; one it does not name is the regular plate it is made from. Authored red on main
// f89e9a8 (the alternative plates are not read there).
test('call 3: an unchecked bought item on an alternative plate reaches the residents who eat it', () => {
  const menu = { 1: { MONDAY: {
    lunch: 'Soy Glazed Chicken, Steamed Rice', lunch_veg: 'Baked Tofu, Steamed Rice',
    lunch_flags: { hasSoy: true, hasChicken: true, hasGluten: true, isCarb: true, isSpicy: true },
    lunch_gfAlt: 'Soy Glazed Chicken, Rice Chex', lunch_diabeticAlt: 'Soy Glazed Chicken, Rice Chex',
    lunch_blandAlt: 'Plain Chicken, Rice Chex',
    lunch_altMeals: [{ type: 'soft', text: 'Soft Chicken, Silk Coconut Yogurt', flags: {} }],
    lunch_anaphAlt: 'Plain Chicken, Silk Coconut Yogurt',
    lunch_slots: { main: { recipeName: 'Soy Glazed Chicken' }, starch: { recipeName: 'Steamed Rice' }, veganalt: { recipeName: 'Baked Tofu' } }
  } } };
  const res = [
    R('9401', ['GF']), R('9402', ['Diabetic', 'No Sesame']), R('9403', ['No Spicy', 'No Sesame']),
    R('9404', ['Soft Meals', 'No Dairy']), R('9405', ['No Sesame']), R('9406', ['Soft Meals']),
    R('9407', ['Regular'], { isAnaph: true, anaphTags: ['sesame'] })
  ];
  const c = harness(RECIPES, res.map((r) => ({ ...r })), menu);
  const pd = c.computePlatingData('lunch', '1', 'MONDAY');
  const p = J(pd.mealFlags._labelUnchecked);
  assert.ok(p, 'the meal has plates with an unchecked dish');
  assert.deepEqual(dishesOf(p.gf), ['Rice Chex']);
  assert.deepEqual(dishesOf(p.diabetic), ['Rice Chex']);
  assert.deepEqual(dishesOf(p.bland), ['Rice Chex']);
  assert.deepEqual(dishesOf(p.soft), ['Silk Coconut Yogurt']);
  assert.deepEqual(dishesOf(p.anaph), ['Silk Coconut Yogurt']);
  assert.deepEqual(dishesOf(p.regular), [], 'the regular plate holds no unchecked dish');
  assert.equal(seatOf(pd, '9401').rule.key, 'gf');
  assert.match(noteOf(c, pd, '9401'), /check label: Rice Chex/);
  assert.equal(seatOf(pd, '9402').rule.key, 'diabetic');
  assert.match(noteOf(c, pd, '9402'), /check label: Rice Chex/);
  assert.equal(seatOf(pd, '9403').rule.key, 'bland');
  assert.match(noteOf(c, pd, '9403'), /check label: Rice Chex/);
  assert.equal(seatOf(pd, '9404').rule.key, 'soft');
  assert.match(noteOf(c, pd, '9404'), /check label: Silk Coconut Yogurt/);
  assert.doesNotMatch(noteOf(c, pd, '9405') || '', /check label/, 'the regular plate holds none');
  assert.doesNotMatch(noteOf(c, pd, '9406') || '', /check label/, 'no allergen restriction, no note');
  // an anaphylactic resident is checked against every plate of the meal, the anaphylactic plate included
  const an = c.doorLabelCheckNote(res[6], null, pd.mealFlags);
  assert.equal(an.red, true);
  assert.match(an.note, /^ANAPHYLACTIC: check label: .*Rice Chex/);
  assert.match(an.note, /Silk Coconut Yogurt/);
  // with no kitchen dish named, an alternative plate is the regular plate it is made from
  const plain = harness(RECIPES, [], { 1: { MONDAY: { lunch: 'Soy Glazed Chicken, Rice Chex', lunch_flags: { hasSoy: true },
    lunch_slots: { main: { recipeName: 'Soy Glazed Chicken' }, starch: { recipeName: 'Rice Chex' } } } } });
  const q = J(plain.computePlatingData("lunch", "1", "MONDAY").mealFlags._labelUnchecked);
  for (const k of ['gf', 'diabetic', 'nodairy', 'noegg', 'bland', 'soft']) assert.deepEqual(dishesOf(q[k]), ['Rice Chex'], k);
  assert.equal(q.anaph, undefined, 'no anaphylactic plate named, none listed');
  // each alternative section reads its own plate
  for (const [at, key] of [['gf_alt', 'gf'], ['diabetic_alt', 'diabetic'], ['nodairy_alt', 'nodairy'], ['modified_main', 'noegg'], ['bland_alt', 'bland'], ['soft', 'soft']]) {
    assert.equal(c.doorSectionLabelPlate({ rule: { key: 'x', altType: at } }, {}), key, at);
  }
});

// 2026-11-20 (`v31-standard.126`, the No Processed Food plate; independent review P1-1): a named No Processed Food plate
// is read like the other alternative plates, so an unchecked bought item on it reaches the residents who eat it. With no
// plate named the section reads no plate, as before (an anaphylactic resident still gets every plate's unchecked dishes).
test('no processed: an unchecked bought item on a named No Processed Food plate reaches the residents who eat it', () => {
  const menu = { 1: { MONDAY: {
    lunch: 'Turkey Deli Sandwich, Steamed Rice', lunch_veg: 'Baked Tofu, Steamed Rice',
    lunch_flags: { hasProcessedMeat: true, hasTurkey: true, hasGluten: true },
    lunch_noProcessedAlt: 'Plain Chicken, Rice Chex',
    lunch_slots: { main: { recipeName: 'Soy Glazed Chicken' }, starch: { recipeName: 'Steamed Rice' }, veganalt: { recipeName: 'Baked Tofu' } }
  } } };
  const res = [R('9410', ['No Processed Food', 'No Sesame']), R('9411', ['Regular'], { isAnaph: true, anaphTags: ['sesame'] })];
  const c = harness(RECIPES, res.map((r) => ({ ...r })), menu);
  const pd = c.computePlatingData('lunch', '1', 'MONDAY');
  const p = J(pd.mealFlags._labelUnchecked);
  assert.ok(p, 'the meal has a plate with an unchecked dish');
  assert.deepEqual(dishesOf(p.noproc), ['Rice Chex'], 'the named plate is read');
  assert.equal(seatOf(pd, '9410').rule.key, 'no_processed');
  assert.match(noteOf(c, pd, '9410'), /check label: Rice Chex/, 'the resident on the plate gets the note');
  const an = c.doorLabelCheckNote(res[1], null, pd.mealFlags);
  assert.equal(an.red, true);
  assert.match(an.note, /^ANAPHYLACTIC: check label: .*Rice Chex/, 'an anaphylactic resident is checked against it too');
  assert.equal(c.doorSectionLabelPlate({ rule: { key: 'no_processed', altType: 'noproc_alt' } }, { _noProcessedAlt: 'x' }), 'noproc');
  assert.equal(c.doorSectionLabelPlate({ rule: { key: 'no_processed', altType: 'noproc_alt' } }, {}), null, 'no plate named: no plate, as before');
});
