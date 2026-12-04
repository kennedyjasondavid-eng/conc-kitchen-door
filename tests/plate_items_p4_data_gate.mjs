// tests/plate_items_p4_data_gate.mjs — 2026-11-30 (HOUSE plate-items plan P4, the trigger case's data;
// conc-kitchen-house docs/HOUSE_PLATE_ITEMS_PLAN_2026-11-30.md §P4). Wk3 SAT lunch reads "Chicken a la King, Sweet Potato
// Biscuit" (Rex's words), but the plate also holds bought Fajita Chicken Strips. Through Edit Menu's own path (the pick in
// Also served, then "It's part of the dish (keep Rex's words)", then Save) and one publish (W6 method):
//   - the strips are in Also on the plate (platextras), linked to CODEX fajita-chicken-strips, inName:false, off the
//     vegan plate (#314's default), with Chicken and Halal-certified meat as typed facts and label not checked (C2);
//   - the loose Chicken tick leaves the plate box ("On the plate but no dish names it", A3a);
//   - the main stays linked to Garden a la King (call C2); no word field, meal tick or routing count moves.
// Reads the published files; a later reviewed change to this meal re-pins this with a dated note. Authored red on main
// 8dcb6f9. The plating check uses made-up residents (rooms 9xxx); the published list is counted, never named.
// 2026-12-04 (docs/DOOR_LIVE_DATA_TESTS_PLAN_2026-12-04.md, Jason: "follow leans"): P4D-3 pinned the routing counts of
// the day this was published, and every later resident change turned it red. The record of publication 74 (781cdf0):
// Wk3 SAT lunch Regular 151, Vegan 12, GF 4; Chicken a la King 151, Vegan Chicken a la King 12, Sweet Potato Biscuit
// 163, the GF plate's two dishes 4 each. P4D-3 now checks how each dish is served, on any day's resident list.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { datedMealOnSlot } from './helpers/live_data.mjs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/\r\n?/g, '\n');
const json = (f) => JSON.parse(fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'));
function between(a, b) { const s = html.indexOf(a); assert.ok(s >= 0, 'missing ' + a); const e = html.indexOf(b, s); assert.ok(e > s, 'missing ' + b); return html.slice(s, e); }
function fn(name) { return between('function ' + name + '(', '\n}\n') + '\n}\n'; }
const lineOf = (prefix) => { const s = html.indexOf(prefix); assert.ok(s >= 0, 'missing ' + prefix); return html.slice(s, html.indexOf('\n', s)) + '\n'; };
const J = (v) => JSON.parse(JSON.stringify(v));
const on = (flags) => Object.keys(flags || {}).filter((k) => flags[k] === true).sort();
const core = between('/* DOOR_TESTABLE_CORE_START shared-recipes */', '/* DOOR_TESTABLE_CORE_END shared-recipes */');

const menu = json('menu_current.json').menu, overlay = json('menu_overlay.json');
const SAT = menu['3'].SATURDAY;
const MEAL_FLAGS = ['halalCertifiedMeat', 'hasChicken', 'hasDairy', 'hasGluten', 'hasMushroom', 'hasNightshades', 'hasSoy', 'hasSulphites', 'isCarb'];

test('P4D-1 the strips are Also on the plate: linked, not in the name, off the vegan plate, typed Chicken and Halal-certified, label not checked', () => {
  for (const [name, d] of [['menu_current', SAT], ['menu_overlay', overlay['3'].SATURDAY]]) {
    const s = d.lunch_slots.platextras;
    assert.ok(s, name + ': Also on the plate holds an item');
    assert.equal(s.recipeName, 'Fajita Chicken Strips', name);
    assert.equal(s.recipeId, 'fajita-chicken-strips', name);
    assert.equal(s.inName, false, name);
    assert.deepEqual(J(s.lines), { vegan: { mode: 'none' } }, name + ': the vegan plate goes without the strips');
    assert.deepEqual(on(s.flags), ['halalCertifiedMeat', 'hasChicken'], name + ': the typed facts');
    assert.equal(s.labelUnchecked, true, name + ': CODEX label not read yet (C2)');
    assert.equal(s.displayText, undefined, name);
    assert.equal(d.lunch_slots.xtra, undefined, name + ': nothing left in Also served');
    // the loose Chicken tick left the plate box; no box is left holding nothing
    assert.equal(d.lunch_slots.plate, undefined, name + ': the plate box no longer holds the loose Chicken tick');
  }
});

test('P4D-2 the main stays linked to Garden a la King; no word field and no meal tick moves; the halal plate is the regular plate as before', () => {
  assert.equal(SAT.lunch, 'Chicken a la King, Sweet Potato Biscuit');
  assert.equal(SAT.lunch_veg, 'Vegan Chicken a la King, Sweet Potato Biscuit');
  assert.equal(SAT.lunch_mainItem, 'Chicken a la King');
  assert.equal(SAT.lunch_sides, 'Sweet Potato Biscuit');
  for (const k of ['lunch_halal', 'lunch_mainAlt', 'lunch_noPorkAlt']) assert.equal(SAT[k], '', k);
  assert.equal(SAT.lunch_gfAlt, 'Plain Roasted Chicken & Veg Stirfry (no soy sauce/broccoli/cauliflower), Steamed rice');
  const m = SAT.lunch_slots.main;
  assert.equal(m.recipeName, 'Garden a la King');
  assert.equal(m.recipeId, 'garden-a-la-king');
  assert.equal(m.displayText, 'Chicken a la King');
  assert.deepEqual(Object.keys(SAT.lunch_slots).sort(), ['main', 'platextras', 'starch', 'veganalt']);
  assert.deepEqual(on(SAT.lunch_flags), MEAL_FLAGS, 'the meal ticks, Chicken and Halal-certified included, are unchanged');
  assert.equal(SAT.lunch_flags.hasPork, false, 'not a pork meal, so the halal residents eat the regular plate, as before');
  // the plate words: neither the menu name nor any line names the strips
  for (const k of Object.keys(SAT)) if (typeof SAT[k] === 'string') assert.doesNotMatch(SAT[k], /fajita|strips/i, k);
});

test('P4D-3 the strips are not a component (the words are Rex and the counts are the plating engine); each dish is counted for the plates that get it', (t) => {
  const dated = datedMealOnSlot('3', 'SATURDAY', 'lunch');
  if (dated) { t.diagnostic('Wk3 SAT lunch not checked: ' + dated + ' replaces it in the routing file'); return; }
  const r = json('routing_by_meal.json').routing['3'].SATURDAY.lunch, c = r._components;
  assert.deepEqual(Object.keys(c).filter((k) => /fajita|strips/i.test(k)), [], 'no component names the strips');
  const reg = r.Regular || 0, veg = r['Vegan / Vegetarian'] || 0;
  assert.ok(c['Chicken a la King'] >= reg && reg > 0, 'Chicken a la King ' + c['Chicken a la King'] + ' covers Regular ' + reg);
  assert.ok(c['Vegan Chicken a la King'] >= veg, 'Vegan Chicken a la King ' + c['Vegan Chicken a la King'] + ' covers Vegan ' + veg);
  assert.ok(c['Sweet Potato Biscuit'] >= reg + veg, 'the shared biscuit ' + c['Sweet Potato Biscuit'] + ' covers Regular + Vegan ' + (reg + veg));
});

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

function seatNotes(c, pd) {
  const out = {};
  pd.sections.forEach((s) => s.residents.forEach((r) => {
    out[r.room] = s.rule.key === 'regular'
      ? ((pd.regularNotes.find((n) => n.room === r.room) || {}).labelNote || '')
      : c.doorSectionLineNotes(r, s, pd.mealFlags, c.doorSectionAllergenStr(s, pd));
  }));
  return out;
}
const R = (room, tags, extra) => Object.assign({ room, rawRestriction: tags.join(', ') || 'Regular', tags }, extra || {});

test('P4D-4 the plating sheet: allergic residents on a plate holding the strips read "check label: Fajita Chicken Strips"; the vegan plate does not', () => {
  const fallback = vm.runInNewContext(lineOf('const DOOR_RECIPE_DATA_FALLBACK = ') + ';DOOR_RECIPE_DATA_FALLBACK');
  const MADE_UP = [
    R('9001', ['No Sesame']),             // allergen-restricted, regular plate
    R('9002', ['Regular']),               // no restriction
    R('9003', ['Halal', 'No Peanuts']),   // halal on a halal-certified meal: the regular plate
    R('9004', ['Vegan', 'No Sesame']),    // the vegan plate, which goes without the strips
  ];
  const c = harness(fallback, MADE_UP.map((r) => ({ ...r })), menu);
  const pd = c.computePlatingData('lunch', '3', 'SATURDAY');
  assert.deepEqual(J(pd.mealFlags._labelUnchecked.regular.map((x) => x.dish)), ['Fajita Chicken Strips']);
  assert.deepEqual(J(pd.mealFlags._labelUnchecked.vegan.map((x) => x.dish)), []);
  const notes = seatNotes(c, pd);
  assert.match(notes['9001'], /check label: Fajita Chicken Strips/);
  assert.equal(notes['9002'], '', 'an unrestricted resident gets no note');
  assert.match(notes['9003'], /check label: Fajita Chicken Strips/);
  assert.doesNotMatch(notes['9004'] || '', /Fajita/, 'the vegan plate does not hold the strips');
  // the published list (counted, never named): at least one allergic resident reads it, and no vegan-plate resident does
  const state = json('door_state.json');
  const pub = harness(fallback, state.residents.map((r) => ({ ...r })), menu);
  pub.anaphRooms.push(...(state.anaphRooms || []));
  const p = pub.computePlatingData('lunch', '3', 'SATURDAY');
  const all = seatNotes(pub, p);
  const vegRooms = new Set((p.sections.find((s) => s.rule.key === 'vegan') || { residents: [] }).residents.map((r) => r.room));
  const reading = Object.keys(all).filter((k) => /check label: Fajita Chicken Strips/.test(all[k]));
  assert.ok(reading.length > 0, 'allergic residents on the published list read the label check');
  assert.equal(reading.filter((k) => vegRooms.has(k)).length, 0);
});
