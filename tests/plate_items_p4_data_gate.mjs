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
// 2026-12-04 (docs/DOOR_LIVE_MENU_TESTS_PLAN_2026-12-04.md M2, Jason: "Follow lean"): this protects the dish, not the
// day. The strips are found by recipe ID wherever they are served now; P4D-3 reads that meal's routing and P4D-4 plates
// that meal. A dish no longer served is reported and checked no further (C1b). While served, the strips keep their
// label-not-checked mark or have an answer (plan §2, P2-c); their plates read "not recorded", so their ticks are not
// plate-checked here.
// Recorded 2026-12-04 from publication 74 (as still published in menu_current.json of 2026-12-04T14:18:08Z), checked
// no longer: Wk3 SAT lunch, lunch_slots.platextras (the same in menu_overlay.json) recipeName "Fajita Chicken Strips",
// recipeId fajita-chicken-strips, inName false, lines {vegan: {mode: none}}, ticks halal-certified and Chicken,
// labelUnchecked, no displayText; no xtra box and no plate box; words "Chicken a la King, Sweet Potato Biscuit" / "Vegan
// Chicken a la King, Sweet Potato Biscuit", lunch_mainItem "Chicken a la King", lunch_sides "Sweet Potato Biscuit",
// lunch_halal, lunch_mainAlt and lunch_noPorkAlt empty, lunch_gfAlt "Plain Roasted Chicken & Veg Stirfry (no soy
// sauce/broccoli/cauliflower), Steamed rice"; main linked garden-a-la-king "Garden a la King" showing "Chicken a la
// King"; slot keys main, platextras, starch, veganalt; meal ticks halal-certified, Chicken, Dairy, Gluten, Mushroom,
// Nightshades, Soy, Sulphites, Carb-swap, Pork false; no word field names the strips; plated, _labelUnchecked.regular was
// exactly [Fajita Chicken Strips]. Moved there: P4D-1's box fields, all of P4D-2, P4D-4's exact unchecked list and its
// "at least one published resident reads it" (a count of today's residents; now a diagnostic).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { datedMealOnSlot } from './helpers/live_data.mjs';
import { servedSlots, byRecipeId, whileServed, plateWarnings, plateOf, where, MEAL_MARKS } from './helpers/served_dish.mjs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/\r\n?/g, '\n');
const json = (f) => JSON.parse(fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'));
function between(a, b) { const s = html.indexOf(a); assert.ok(s >= 0, 'missing ' + a); const e = html.indexOf(b, s); assert.ok(e > s, 'missing ' + b); return html.slice(s, e); }
function fn(name) { return between('function ' + name + '(', '\n}\n') + '\n}\n'; }
const lineOf = (prefix) => { const s = html.indexOf(prefix); assert.ok(s >= 0, 'missing ' + prefix); return html.slice(s, html.indexOf('\n', s)) + '\n'; };
const J = (v) => JSON.parse(JSON.stringify(v));
const on = (flags) => Object.keys(flags || {}).filter((k) => flags[k] === true).sort();
const core = between('/* DOOR_TESTABLE_CORE_START shared-recipes */', '/* DOOR_TESTABLE_CORE_END shared-recipes */');

const menu = json('menu_current.json').menu;
const pw = plateWarnings(menu);
// Local readers (2026-12-04, live-menu plan M2). A vegan or halal CONTAINS line prints Gluten as WHEAT (the floor copied
// from the meal, flagsToAllergenStr) or GLUTEN (a dish's own CODEX list), so either word counts. Chicken, Turkey and the
// meal marks print no word on those plates (pw.word is ''), so they are checked on the regular plate only.
const SHARED_BOXES = new Set(['starch', 'vegside', 'xtra', 'platextras']);
function plateNames(pw, h, plate, flag) {
  const p = pw.plates[h.week + '|' + h.day + '|' + h.period];
  if (!p) return false;
  if (plate === 'regular') return p.regular[flag] === true;
  const words = flag === 'hasGluten' ? ['WHEAT', 'GLUTEN'] : [pw.word(flag)];
  const got = String(p[plate] || '').toUpperCase().split(/\s*,\s*/);
  return words.some((w) => w && got.includes(w));
}
// The plates a hit is served on: its own plate, and for a shared side or an Also-on-the-plate item with no line version
// of its own, the vegan plate and (when the meal makes one) the halal plate too.
function platesServed(pw, h) {
  const own = plateOf(h);
  if (own !== 'regular' || !SHARED_BOXES.has(h.box)) return [own];
  const p = pw.plates[h.week + '|' + h.day + '|' + h.period] || {};
  const out = ['regular'];
  for (const l of ['vegan', 'halal']) {
    if (h.item.lines && h.item.lines[l]) continue;   // none: not served there; swap: that plate gets another dish
    if (l === 'halal' && !p.halal) continue;          // no halal plate on this meal (halal residents eat the regular plate)
    out.push(l);
  }
  return out;
}
// Every confirmed family is warned on every plate the dish is served on (at least these; more only over-warns).
function assertWarned(pw, h, flags, label) {
  for (const plate of platesServed(pw, h)) for (const f of flags) {
    if (MEAL_MARKS.has(f)) throw new Error('a meal mark is never checked as at least: ' + f);
    if (plate !== 'regular' && !pw.word(f)) continue;
    assert.ok(plateNames(pw, h, plate, f), label + ' at ' + where(h) + ': the ' + plate + ' plate warns ' + f);
  }
}
const norm = (x) => String(x == null ? '' : x).replace(/\s+/g, ' ').trim().toLowerCase();
const strips = () => servedSlots(menu, byRecipeId('fajita-chicken-strips'));
const html0 = html;
const RECIPES = (() => { const a = html0.indexOf('const DOOR_RECIPE_DATA_FALLBACK = '); return vm.runInNewContext(html0.slice(a, html0.indexOf('\n', a)) + ';DOOR_RECIPE_DATA_FALLBACK'); })();
const checkedRecipe = (it) => RECIPES.some((r) => ((it.recipeId && r.recipeId === it.recipeId) || (it.recipeName && norm(r.recipeName) === norm(it.recipeName)))
  && Array.isArray(r.allergens) && !r.labelUnchecked);
const keptOrAnswered = (it) => it.labelUnchecked === true || it.declared === true || checkedRecipe(it);

test('P4D-1 the strips, wherever served, keep their label-not-checked mark or have an answer, and never reach the vegan plate', (t) => {
  whileServed(t, 'Fajita Chicken Strips', strips(), (h) => {
    assert.ok(keptOrAnswered(h.item), where(h) + ': the strips lost their label-not-checked mark with no answer');
    assert.ok(!platesServed(pw, h).includes('vegan'), where(h) + ': the vegan plate goes without the strips');
  });
});

test('P4D-3 the strips are not a component (the words are Rex and the counts are the plating engine); each dish is counted for the plates that get it', (t) => {
  const routing = json('routing_by_meal.json').routing;
  whileServed(t, 'Fajita Chicken Strips', strips(), (h) => {
    const dated = datedMealOnSlot(h.week, h.day, h.period);
    if (dated) { t.diagnostic(where(h) + ' not checked: ' + dated + ' replaces it in the routing file'); return; }
    const r = routing[h.week][h.day][h.period], c = r._components || {};
    assert.deepEqual(Object.keys(c).filter((k) => /fajita|strips/i.test(k)), [], where(h) + ': no component names the strips');
    const reg = r.Regular || 0, veg = r['Vegan / Vegetarian'] || 0;
    const slots = h.meal[h.period + '_slots'] || {};
    const count = (it) => { const w = it && (it.displayText || it.manual || it.recipeName); const k = Object.keys(c).find((x) => norm(x) === norm(w)); return k ? c[k] : undefined; };
    const main = slots.main && count(slots.main);
    if (main !== undefined) assert.ok(main >= reg && reg > 0, where(h) + ': the main ' + main + ' covers Regular ' + reg);
    const vmain = slots.veganalt && count(slots.veganalt);
    if (vmain !== undefined) assert.ok(vmain >= veg, where(h) + ': the vegan main ' + vmain + ' covers Vegan ' + veg);
    const starch = slots.starch && !slots.starch.lines && count(slots.starch);
    if (starch !== undefined && starch !== false) assert.ok(starch >= reg + veg, where(h) + ': the shared starch ' + starch + ' covers Regular + Vegan ' + (reg + veg));
  });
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

test('P4D-4 the plating sheet: wherever the strips are served unchecked, allergic residents on a plate holding them read "check label: Fajita Chicken Strips"; the vegan plate does not', (t) => {
  const MADE_UP = [
    R('9001', ['No Sesame']),             // allergen-restricted, regular plate
    R('9002', ['Regular']),               // no restriction
    R('9003', ['Halal', 'No Peanuts']),   // halal on a halal-certified meal: the regular plate
    R('9004', ['Vegan', 'No Sesame']),    // the vegan plate, which goes without the strips
  ];
  const state = json('door_state.json');
  whileServed(t, 'Fajita Chicken Strips', strips(), (h) => {
    if (h.item.labelUnchecked !== true) { t.diagnostic(where(h) + ': the label is answered, so there is no label check to print'); return; }
    const c = harness(RECIPES, MADE_UP.map((r) => ({ ...r })), menu);
    const pd = c.computePlatingData(h.period, h.week, h.day);
    assert.ok(J(pd.mealFlags._labelUnchecked.regular.map((x) => x.dish)).includes('Fajita Chicken Strips'), where(h));
    assert.ok(!J(pd.mealFlags._labelUnchecked.vegan.map((x) => x.dish)).includes('Fajita Chicken Strips'), where(h));
    const notes = seatNotes(c, pd);
    const halalOnRegular = !(h.meal[h.period + '_flags'] || {}).hasPork && (h.meal[h.period + '_flags'] || {}).halalCertifiedMeat;
    assert.match(notes['9001'], /check label: Fajita Chicken Strips/, where(h));
    assert.doesNotMatch(notes['9002'] || '', /Fajita/, where(h) + ': an unrestricted resident gets no strips note');
    if (halalOnRegular) assert.match(notes['9003'], /check label: Fajita Chicken Strips/, where(h));
    assert.doesNotMatch(notes['9004'] || '', /Fajita/, where(h) + ': the vegan plate does not hold the strips');
    // the published list (counted, never named): no vegan-plate resident reads it; how many read it is a diagnostic
    const pub = harness(RECIPES, state.residents.map((r) => ({ ...r })), menu);
    pub.anaphRooms.push(...(state.anaphRooms || []));
    const p = pub.computePlatingData(h.period, h.week, h.day);
    const all = seatNotes(pub, p);
    const vegRooms = new Set((p.sections.find((s) => s.rule.key === 'vegan') || { residents: [] }).residents.map((r) => r.room));
    const reading = Object.keys(all).filter((k) => /check label: Fajita Chicken Strips/.test(all[k]));
    t.diagnostic(where(h) + ': ' + reading.length + ' published residents read the label check');
    assert.equal(reading.filter((k) => vegRooms.has(k)).length, 0, where(h));
  });
});
