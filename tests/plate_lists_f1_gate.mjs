// F1 of the HOUSE plate final-state plan (conc-kitchen-house docs/HOUSE_PLATE_FINAL_STATE_PLAN_2026-11-30.md, §5 F1,
// §6): the list boxes (platextras "Also on the plate", vegextras, halalextras) hold a LIST of item records. A single stored
// record reads as a list of one; Save writes the items (one item stays one record, as every published meal holds it; two
// or more are a list). The editor holds each item under its own key (platextras, platextras_2, ...), each asks P1's
// question once and has its own vegan and halal line version (#314's defaults). Every reader reads each item: allergens,
// plate facts, the label check, typed answers, the sort, A7's lead, A2's owners, A10's merge (item by item), Rex's import
// and the plating sheet line. F1a's guard now leaves alone only a shape this build cannot read. A linked item whose recipe
// left today's list is named on the meal. No published meal carries a list, so every published meal opens and saves as it
// was. Authored red on main 823800d (v31-standard.168).
// Every resident here is made up.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(process.env.F1_HTML || path.join(ROOT, 'index.html'), 'utf8').replace(/\r\n?/g, '\n');
const MENU = JSON.parse(fs.readFileSync(path.join(ROOT, 'menu_current.json'), 'utf8')).menu;
const J = (x) => JSON.parse(JSON.stringify(x));
const fn = (name) => {
  const m = html.match(new RegExp('\\n(?:async )?function ' + name + '\\('));
  assert.ok(m, name + ' is defined');
  const s = m.index + 1;
  let depth = 0, i = html.indexOf('{', s);
  for (; i < html.length; i++) {
    if (html[i] === '{') depth++;
    else if (html[i] === '}') { depth--; if (depth === 0) { i++; break; } }
  }
  return html.slice(s, i) + '\n';
};
const line = (prefix) => { const s = html.indexOf(prefix); assert.ok(s >= 0, prefix); return html.slice(s, html.indexOf('\n', s)) + '\n'; };
const between = (a, b) => { const s = html.indexOf(a); assert.ok(s >= 0, a); const e = html.indexOf(b, s); assert.ok(e > s, b); return html.slice(s, e + b.length); };
const PV = () => between('/* DOOR_TESTABLE_CORE_START publish-validation */', '/* DOOR_TESTABLE_CORE_END publish-validation */');
const DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
const everyMeal = (f) => ['1', '2', '3', '4'].forEach(w => DAYS.forEach(d => ['breakfast', 'lunch', 'dinner'].forEach(p => { const day = MENU[w][d]; if (day && day[p]) f(w, d, p, day); })));

const STRIPS = { recipeName: 'Fajita Chicken Strips', recipeId: 'fajita-chicken-strips', inName: false, flags: { hasChicken: true, halalCertifiedMeat: true }, lines: { vegan: { mode: 'none' } } };
const BUN = { manual: 'Sesame bun', inName: false, flags: { hasGluten: true, hasSesame: true }, lines: { vegan: { mode: 'swap', manual: 'Vegan bun', flags: { hasSoy: true } } } };
const CHEESE = { manual: 'Shredded Cheese', inName: false, flags: { hasDairy: true }, lines: { vegan: { mode: 'none' }, halal: { mode: 'none' } } };
// Wk3 SAT lunch as published (P4's strips Also on the plate), and with three items.
const SAT = () => J(MENU['3'].SATURDAY);
const listDay = (items) => { const d = SAT(); d.lunch_slots.platextras = J(items || [STRIPS, BUN, CHEESE]); return d; };

// ── the editor ─────────────────────────────────────────────────────────────────────────────────────────────────────────
function box() {
  const c = { console, MEAL_SLOT_STATE: {}, mcMenuEditKey: '3-SATURDAY-lunch', _doorWordsAtOpen: null,
    DOOR_ANIMAL_FAMILIES: { milk: 1, dairy: 1, eggs: 1, egg: 1, fish: 1, shellfish: 1 },
    renderSlots() {}, updateSlotSummary() {}, SLOT_FLAGS_EXPANDED: new Set(), SLOT_HELD: {},
    escapeHtml: (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'),
    _escJsAttrCall: (n, a) => n + '(' + (a || []).join(',') + ')', _escAttr: (t) => String(t), showToast: (m) => { c.TOASTS.push(m); }, TOASTS: [], ASKED: [], ANSWER: true, doorAsk: null };
  c.doorAsk = async (q) => { c.ASKED.push(q); return c.ANSWER; };
  vm.createContext(c);
  const meat = html.slice(html.indexOf('const DOOR_EDITOR_MEAT_DETECT'), html.indexOf('];', html.indexOf('const DOOR_EDITOR_MEAT_DETECT')) + 2);
  const src = [
    PV(), between('const FLAG_DEFS = [', '\n];'), between('const MEAL_SLOT_DEFS = [', '\n];'),
    meat, line('const DOOR_PORK_NAME_RE'), line('const DOOR_VEGAN_FAMILY_WORD'),
    line('const DOOR_WORD_SLOT_IDS'), line('const DOOR_WORD_SEP_RE'), between('const DOOR_LINE_WORD_IDS = {', '\n};'),
    line('const DOOR_LINE_SIDE_IDS'), line('const DOOR_LINE_WORD_SIDES'), line('const DOOR_PLATE_ITEM_IDS'), line('const DOOR_LINE_EXTRAS'),
    line('const DOOR_TYPED_DISH_IDS'), line('const DOOR_LEAD_SLOT_IDS'), line('const DOOR_REGULAR_BOX_IDS'),
    'const DOOR_LINE_AUTO = new Set(); const DOOR_LINE_NOTE = {};',
    'function doorAllergenFamily(a) { return String(a || "").split(" (")[0].trim().toLowerCase(); }',
    line('var DOOR_PLATE_ITEM_ASK'), line('const DOOR_PLATE_ITEM_TO_NAME'),
    ...['_slotText', 'doorSlotDef', 'doorEditorDefs', 'doorWordPieces', 'doorFindDishRun', 'doorKeepMenuWords', 'doorKeepLineWords', 'doorKeptLineWords',
      'doorWordMapIds', 'doorLineWordMap', 'doorEditedMealName', 'buildMealName',
      'buildSides', 'doorLinePieces', 'doorLineHasOwnSides', 'doorJoinLine', 'buildVegAlt', 'buildHalalLine', 'buildUnionFlags',
      '_unionPieceFlags', 'buildVegAltFlags', 'buildHalalAltFlags', '_buildSlotSnapshot', '_restoreSlotSnapshot', 'doorSlotsMatchText',
      'doorDetectMeatInWords', 'doorRecipeNamesPork', 'doorAnimalFamilyNamed', 'doorLineRefusal', 'doorRexVeganWordRefusal',
      'doorSharedSideReasons', 'doorSharedSideApply', 'doorSharedSideOnChange',
      'doorNameHoldsWhole', 'doorPlateItemShouldAsk', 'doorPlateItemNextKey', 'doorPlateItemOnAdd', 'doorPlateItemOpenAsk', 'doorPlateItemAskHTML',
      'doorPlateItemMove', 'doorPlateItemKeep', 'doorPlateItemSaveQuestion', 'flagsToAllergenStr', 'getVegAltSlotAllergenStr',
      'doorTypedDishUnanswered', 'doorMealsTypedUnanswered', 'doorLeadDishes', 'doorRenumberListBox', 'slotClear', 'doorAddListItem',
      'doorSlotRecipesToday', 'doorItemsOffList', 'doorItemsOffListHTML'].map(fn),
    'this.S = () => MEAL_SLOT_STATE; this.ASK = () => DOOR_PLATE_ITEM_ASK;',
    'this.open = (text, slots) => { MEAL_SLOT_STATE = {}; MEAL_SLOT_DEFS.forEach(d => { MEAL_SLOT_STATE[d.id] = null; }); _restoreSlotSnapshot(JSON.parse(JSON.stringify(slots))); const w = {}; ["extras"].concat(DOOR_WORD_SLOT_IDS).forEach(id => { w[id] = _slotText(MEAL_SLOT_STATE[id]); }); _doorWordsAtOpen = { key: mcMenuEditKey, text, slots: w, lines: { veg: { text: "", slots: doorLineWordMap("veg") } } }; DOOR_PLATE_ITEM_ASK = null; DOOR_PLATE_ITEM_TO_NAME.clear(); };',
  ].join('\n');
  vm.runInContext(src, c);
  return c;
}
// What slotSelect does for a pick: the box takes the item, then the shared-side defaults (#314) and the plate-item question.
const pick = (c, id, item) => { const S = c.S(); const prev = S[id] || null; const next = J(item); S[id] = next; c.doorSharedSideOnChange(id, next, prev, null, false); };

test('F1-1 the store: a list reads item by item, a single record is a list of one, and one item saves as one record', () => {
  const c = vm.createContext({}); vm.runInContext(PV(), c);
  const flat = J(c.doorSlotsFlat({ main: { manual: 'A' }, platextras: [STRIPS, BUN, CHEESE], vegextras: { items: [{ manual: 'Pesto' }] } }));
  assert.deepEqual(Object.keys(flat), ['main', 'platextras', 'platextras_2', 'platextras_3', 'vegextras']);
  assert.equal(flat.platextras_3.manual, 'Shredded Cheese');
  assert.deepEqual(J(c.doorIdsFor(flat, ['main', 'platextras'])), ['main', 'platextras', 'platextras_2', 'platextras_3']);
  const back = J(c.doorSlotsCollapse(flat));
  assert.ok(Array.isArray(back.platextras) && back.platextras.length === 3, 'three items fold back into a list');
  assert.deepEqual(back.vegextras, { manual: 'Pesto' }, 'one item saves as one record');
  assert.deepEqual(J(c.doorBoxItems({ platextras: STRIPS }, 'platextras')), [J(STRIPS)], 'a single record is a list of one');
  // F1a's guard now refuses only a shape this build cannot read
  assert.equal(c.doorMealHasListBox({ platextras: [STRIPS, BUN] }), false);
  assert.equal(c.doorMealHasListBox({ platextras: [STRIPS, 'x'] }), true);
  // every published meal flattens and folds back to itself, byte for byte
  let n = 0;
  everyMeal((w, d, p, day) => {
    const sl = day[p + '_slots'];
    if (!sl) return;
    n++;
    assert.equal(JSON.stringify(c.doorSlotsCollapse(c.doorSlotsFlat(sl))), JSON.stringify(sl), 'Wk' + w + ' ' + d + ' ' + p);
    assert.equal(c.doorDayMealHasList(day, p), false);
  });
  assert.ok(n >= 60, n + ' meals with boxes');
});

test('F1-2 two and three items: each asks P1 once, goes to the next item, takes #314 defaults; Save writes the list', async () => {
  const c = box();
  const D = SAT();
  c.open(D.lunch, D.lunch_slots);
  assert.equal(c.S().platextras.recipeName, 'Fajita Chicken Strips', 'the published item opens as the first');
  // a second item: asked once, part of the dish
  pick(c, 'xtra', { manual: 'Sesame bun', flags: { hasGluten: true, hasSesame: true } });
  assert.ok(c.ASK(), 'the second item asks');
  c.doorPlateItemKeep();
  assert.equal(c.ASK(), null, 'answered once');
  assert.equal(c.S().platextras_2.manual, 'Sesame bun');
  // a third item: a dairy dish, so the vegan plate does not get it by default (#314)
  pick(c, 'xtra', { manual: 'Shredded Cheese', flags: { hasDairy: true } });
  assert.ok(c.ASK(), 'the third item asks');
  c.ANSWER = true;
  assert.equal(await c.doorPlateItemSaveQuestion(), true, 'Save asks it once, part of the dish first');
  assert.equal(c.ASKED.length, 1);
  assert.equal(c.S().platextras_3.manual, 'Shredded Cheese');
  assert.deepEqual(J(c.S().platextras_3.lines.vegan), { mode: 'none' }, 'the dairy item is off the vegan plate by default');
  // each item keeps its own line version: the bun goes on the vegan plate as a vegan bun
  c.S().platextras_2.lines = { vegan: { mode: 'swap', manual: 'Vegan bun', flags: { hasSoy: true } } };
  const snap = J(c._buildSlotSnapshot());
  assert.ok(Array.isArray(snap.platextras) && snap.platextras.length === 3, 'saved as a list of three');
  assert.deepEqual(snap.platextras.map(x => x.recipeName || x.manual), ['Fajita Chicken Strips', 'Sesame bun', 'Shredded Cheese']);
  assert.ok(snap.platextras.every(x => x.inName === false), 'none is in the menu words');
  assert.equal(snap.platextras[1].lines.vegan.manual, 'Vegan bun');
  assert.ok(!Object.keys(snap).some(k => /_\d+$/.test(k)), 'no item key is saved');
  assert.equal(c.doorEditedMealName(), D.lunch, 'the menu words are kept');
  // reopening the saved list gives the same three items, in order
  c.open(D.lunch, Object.assign(J(D.lunch_slots), { platextras: snap.platextras, xtra: snap.xtra }));
  assert.deepEqual(['platextras', 'platextras_2', 'platextras_3'].map(k => c.S()[k].recipeName || c.S()[k].manual), ['Fajita Chicken Strips', 'Sesame bun', 'Shredded Cheese']);
  // taking the second out moves the third up; the list keeps no hole
  c.slotClear('platextras_2');
  assert.equal(c.S().platextras_2.manual, 'Shredded Cheese');
  assert.equal('platextras_3' in c.S(), false);
  // + Add another item: an empty box after the last, which saves nothing
  c.doorAddListItem('platextras');
  assert.equal(c.S().platextras_3, null);
  assert.equal(J(c._buildSlotSnapshot()).platextras.length, 2);
  // the editor shows each item as its own box
  assert.deepEqual(J(c.doorEditorDefs().filter(d => /platextras/.test(d.id)).map(d => d.id)), ['platextras', 'platextras_2', 'platextras_3']);
  assert.match(c.doorSlotDef('platextras_2').label, /item 2/);
});

test('F1-3 allergens and plate facts add up on every plate, item by item, with each line version', () => {
  const c = box();
  const D = listDay();
  c.open(D.lunch, D.lunch_slots);
  const reg = c.buildUnionFlags();
  ['hasChicken', 'hasGluten', 'hasSesame', 'hasDairy'].forEach(k => assert.equal(reg[k], true, 'regular plate ' + k));
  const veg = J(c.doorLinePieces(D.lunch_slots, 'vegan').map(c._slotText));
  assert.ok(veg.includes('Vegan bun'), 'the bun goes on as its vegan version');
  assert.ok(!veg.includes('Fajita Chicken Strips') && !veg.includes('Shredded Cheese'), 'off the vegan plate: ' + veg.join(', '));
  const halal = J(c.doorLinePieces(D.lunch_slots, 'halal', ['mainalt', 'starch', 'vegside', 'xtra', 'platextras']).map(c._slotText));
  assert.ok(halal.includes('Fajita Chicken Strips') && halal.includes('Sesame bun') && !halal.includes('Shredded Cheese'), halal.join(', '));
  const vegStr = c.getVegAltSlotAllergenStr(D.lunch_slots);
  assert.match(vegStr, /SOY/); assert.doesNotMatch(vegStr, /SESAME/, 'the sesame bun stays off the vegan plate');
  const halStr = c.getVegAltSlotAllergenStr(D.lunch_slots, ['mainalt', 'starch', 'vegside', 'xtra', 'platextras'], 'halal');
  assert.match(halStr, /SESAME/, 'the bun reaches the halal plate');
  // the line extras lists: two vegan extras and two halal extras each reach their plate
  const two = Object.assign(J(D.lunch_slots), { vegextras: [{ manual: 'Pesto', flags: { hasTreeNuts: true } }, { manual: 'Hummus', flags: { hasSesame: true } }],
    halalextras: { items: [{ manual: 'Garlic sauce', flags: { hasEgg: true } }, { manual: 'Pita', flags: { hasGluten: true } }] } });
  const v2 = c.getVegAltSlotAllergenStr(two);
  assert.match(v2, /TREE NUTS/); assert.match(v2, /SESAME/);
  const h2 = c.getVegAltSlotAllergenStr(two, ['mainalt', 'starch', 'vegside', 'xtra', 'platextras'], 'halal');
  assert.match(h2, /EGG/); assert.match(h2, /GLUTEN|WHEAT/);
  assert.equal(c.doorLineHasOwnSides(two, 'vegan'), true);
  assert.deepEqual(J(c.doorLinePieces(two, 'vegan', ['veganalt']).map(c._slotText)).slice(-2), ['Pesto', 'Hummus']);
});

test('F1-4 the readers read each item: typed answers, A7 lead, the off-list name', () => {
  const c = box();
  const D = listDay([STRIPS, Object.assign(J(BUN), { flags: {} }), Object.assign(J(CHEESE), { flags: {} })]);
  const menu = { '3': { SATURDAY: D } };
  const typed = J(c.doorMealsTypedUnanswered(menu));
  assert.ok(typed.some(m => m.dishes.includes('Sesame bun') && m.dishes.includes('Shredded Cheese')), 'each typed item is asked: ' + JSON.stringify(typed));
  const lead = J(c.doorLeadDishes(D.lunch_slots).map(c._slotText));
  ['Fajita Chicken Strips', 'Sesame bun', 'Shredded Cheese', 'Vegan bun'].forEach(t => assert.ok(lead.includes(t), 'lead reads ' + t));
  // a linked item whose recipe is not on today's list is named on the meal
  vm.runInContext('DOOR_RECIPE_DATA = [{ recipeName: "Garden a la King", recipeId: "gak", allergens: [] }];', c);
  assert.deepEqual(J(c.doorItemsOffList(D.lunch_slots)), ['Fajita Chicken Strips']);
  assert.match(c.doorItemsOffListHTML(D.lunch_slots), /Fajita Chicken Strips is not on the recipe list/);
  vm.runInContext('DOOR_RECIPE_DATA.push({ recipeName: "Fajita Chicken Strips", recipeId: "fajita-chicken-strips", allergens: [] });', c);
  assert.deepEqual(J(c.doorItemsOffList(D.lunch_slots)), []);
});

test('F1-5 A10 merges a list item by item: two computers changing two items keep both', () => {
  const c = vm.createContext({}); vm.runInContext(PV(), c);
  const base = listDay([STRIPS, BUN]);
  const mine = J(base); mine.lunch_slots.platextras[1] = Object.assign(J(BUN), { manual: 'Brioche bun' });
  const theirs = J(base); theirs.lunch_slots.platextras.push(J(CHEESE));
  const r = J(c.doorMergeMenuDay3(base, mine, theirs));
  assert.equal(r.ok, true, JSON.stringify(r.items || []));
  assert.deepEqual(r.day.lunch_slots.platextras.map(x => x.recipeName || x.manual), ['Fajita Chicken Strips', 'Brioche bun', 'Shredded Cheese']);
  // the same item changed on both: held, naming the box
  const t2 = J(base); t2.lunch_slots.platextras[1] = Object.assign(J(BUN), { manual: 'Kaiser bun' });
  const r2 = J(c.doorMergeMenuDay3(base, mine, t2));
  assert.equal(r2.ok, false);
});

// ── the plating sheet ──────────────────────────────────────────────────────────────────────────────────────────────────
function platingBox(menu, residents) {
  const c = { console, DOOR_RECIPE_DATA: [{ recipeName: 'Fajita Chicken Strips', recipeId: 'fajita-chicken-strips', allergens: [], category: 'protein', stream: 'regular' }],
    REGISTRY_LIST: residents || [], anaphRooms: [], getMenuData: () => menu,
    loadSpecialMeals: () => ({}), loadMealSwaps: () => ({}), document: { getElementById: () => null }, showToast: () => {}, doorIcon: () => '' };
  vm.createContext(c);
  const lineOf = (prefix) => { const s = html.indexOf(prefix); return html.slice(s, html.indexOf('\n', s)) + '\n'; };
  const btw = (a, b) => { const s = html.indexOf(a); const e = html.indexOf(b, s); return html.slice(s, e); };
  vm.runInContext([
    PV(),
    html.match(/const TAG_LABELS_MAP = \{[\s\S]*?\n\};/)[0],
    btw('/* DOOR_TESTABLE_CORE_START shared-recipes */', '/* DOOR_TESTABLE_CORE_END shared-recipes */'),
    btw('const ROUTING_TAGS = new Set([', 'function migrateResidentTiers('),
    btw('const ROUTING_RULES = [', '// ============================================================') + btw('function computeSections(', 'let mcWeek ='),
    btw('/* DOOR_TESTABLE_CORE_START compliance-conflicts */', '/* DOOR_TESTABLE_CORE_END compliance-conflicts */'),
    fn('formatConflictNote'), fn('getRoomBase'), fn('findRoommates'), fn('doorIsAnaphResident'), fn('getAnaphConflictRooms'),
    btw('const HUB_ALLERGEN_MAP = {', '\n};\n') + '\n};\n', btw('const FLAG_DEFS = [', '\n];\n') + '\n];\n',
    fn('flagsToAllergenStr'), fn('emptyMealFlags'), fn('hasCarbAccommodation'), fn('_hubAllergenResolve'), fn('hubAllergenToFlags'),
    'const _hubUnmappedLabels = new Set();',
    btw('function doorSlotRecipesToday(', 'function doorLabelUncheckedTagHTML('), fn('doorText'), fn('escapeHtml'),
    lineOf('function _slotText('), btw('const DOOR_LINE_SIDE_IDS', '\n') + '\n', btw('const DOOR_LINE_EXTRAS', '\n') + '\n', fn('doorLinePieces'),
    fn('getVegAltAllergenStr'), fn('mergeVegAltAllergenFloor'), fn('getVegAltSlotAllergenStr'),
    btw('const DOOR_DECLARED_FREE = ', '\n'), fn('stripDeclaredFreeAllergens'),
    'this.doorDatedMealFor = () => null;',
    lineOf('const DOOR_KITCHEN_ALT_FIELDS = '), fn('doorKitchenAlternatives'), fn('doorAddKitchenPlateFlags'), fn('doorRegularServiceNote'),
    btw('const CONFLICT_MAP = [', '\n];\n') + '\n];\n', fn('doorAllergenStrFlags'),
    btw('const DOOR_LABEL_CHECK_SKIP_TAGS', 'function doorSectionLineNotes('), fn('doorSectionLineNotes'), fn('doorSectionAllergenStr'),
    fn('doorPlateItemsLine'), fn('doorNewerMealPlatingLine'), fn('doorSplitDishes'),
    fn('doorPlateFacts'), fn('computePlatingData')
  ].join('\n'), c, { filename: 'index.html#f1', timeout: 30000 });
  return c;
}
const RES = [{ room: '9001', rawRestriction: 'No Sesame', tags: ['No Sesame'] }, { room: '9002', rawRestriction: 'Halal', tags: ['Halal'] }, { room: '9003', rawRestriction: 'Regular', tags: ['Regular'] }];

test('F1-6 the plating sheet prints every item, with no red line, and the label check names an unchecked item', () => {
  const D = listDay([STRIPS, Object.assign(J(BUN), { labelUnchecked: true }), CHEESE]);
  const menu = J(MENU); menu['3'].SATURDAY = D;
  const c = platingBox(menu, RES);
  const pd = c.computePlatingData('lunch', '3', 'SATURDAY');
  assert.equal(pd.plateItems, 'Also on the plate: Fajita Chicken Strips, Sesame bun, Shredded Cheese');
  assert.equal('newerMeal' in pd, false, 'no red line: this build reads lists');
  const plates = J(c.doorPlatesLabelUnchecked(D, 'lunch'));
  assert.ok(plates && plates.regular.some(x => x.dish === 'Sesame bun'), 'the unchecked bun is named on the regular plate');
  assert.ok(!plates.vegan.some(x => x.dish === 'Sesame bun'), 'the vegan plate gets the vegan bun, not this one');
});

test('F1-7 every published meal plates and saves as it was', () => {
  const c = platingBox(MENU, RES);
  const e = box();
  everyMeal((w, d, p, day) => {
    const pd = c.computePlatingData(p, w, d);
    assert.equal('newerMeal' in pd, false, 'Wk' + w + ' ' + d + ' ' + p);
    const s = day[p + '_slots'] && day[p + '_slots'].platextras;
    const t = s ? String(s.displayText || s.manual || s.recipeName || '').trim() : '';
    assert.equal(pd.plateItems, t ? 'Also on the plate: ' + t : '');
    const slots = day[p + '_slots'];
    if (!slots || !Object.keys(slots).some(k => k !== 'plate')) return;
    e.open(day[p] || '', slots);
    const snap = J(e._buildSlotSnapshot());
    // the list boxes save as they were stored (a typed box drops a shown-as override on open, as every box always has)
    ['platextras', 'vegextras', 'halalextras'].forEach(id => {
      const was = slots[id] && (slots[id].recipeName || slots[id].manual) ? J(slots[id]) : undefined;
      if (was && (!was.recipeName || was.displayText === was.recipeName)) delete was.displayText;
      assert.deepEqual(snap[id], was, 'Wk' + w + ' ' + d + ' ' + p + ' ' + id);
    });
  });
});

test('F1-8 Rex import and the merge readers keep a list; the one-item refusal is gone', () => {
  assert.doesNotMatch(html, /DOOR_PLATE_ITEM_FULL|holds one item for now/, 'no one-item refusal');
  assert.match(fn('doorRexBuildMeal'), /Array\.isArray\(slots\[id\]\)\) slots\[id\] = slots\[id\]\.map/, 'a kept list stays a list when the boxes are copied');
  const c = vm.createContext({}); vm.runInContext(PV() + between('/* DOOR_TESTABLE_CORE_START rex-week */', '/* DOOR_TESTABLE_CORE_END rex-week */'), c);
  const known = J(c.doorRexKnownLinks({ '3': { SATURDAY: listDay([STRIPS, { recipeName: 'Pita Bread', recipeId: 'pita', flags: {} }]) } }));
  assert.ok(Object.values(known).some(k => k.recipeName === 'Pita Bread'), 'the second item link is remembered');
});
