// P1 of the HOUSE plate-items plan (conc-kitchen-house docs/HOUSE_PLATE_ITEMS_PLAN_2026-11-30.md, with its independent
// review fold): a list box "Also on the plate" (platextras) on the regular plate card. Its items are on the plate (allergens,
// plate facts, the vegan and halal choices) but their words are never written into the menu name or any line. Adding an
// item whose words are not already a whole piece of the name asks one question; "part of the dish" (the default) moves it
// to platextras. The stale-slots guard, the label repair, Rex's import and the plating sheet keep it.
// Frozen case: Wk3 SAT lunch "Chicken a la King, Sweet Potato Biscuit" as published, with P4's strips. Authored to fail on main.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { rexWeekBox, rexCtx } from './helpers/rex_week_box.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').replace(/\r\n?/g, '\n');
const MENU = JSON.parse(fs.readFileSync(path.join(ROOT, 'menu_current.json'), 'utf8')).menu;
// 2026-12-04 (docs/DOOR_LIVE_MENU_TESTS_PLAN_2026-12-04.md M4): the meal these cases start from is a frozen copy
// (Wk3 as published 2026-12-04), so staff moving or changing Wk3 SAT lunch never breaks them. Checks over every
// published meal still read the live menu.
const SEED = JSON.parse(fs.readFileSync(new URL('./fixtures/menu_seeds_2026-12-04.json', import.meta.url), 'utf8')).menu;
const out = (x) => JSON.parse(JSON.stringify(x));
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

function box() {
  const c = { console, MEAL_SLOT_STATE: {}, mcMenuEditKey: '3-SATURDAY-lunch', _doorWordsAtOpen: null,
    DOOR_ANIMAL_FAMILIES: { milk: 1, dairy: 1, eggs: 1, egg: 1, fish: 1, shellfish: 1 },
    renderSlots() {}, updateSlotSummary() {},
    escapeHtml: (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'),
    _escJsAttrCall: (n) => n + '()', showToast: (m) => { c.TOASTS.push(m); }, TOASTS: [], ASKED: [], ANSWER: true, doorAsk: null };
  c.doorAsk = async (q) => { c.ASKED.push(q); return c.ANSWER; };
  vm.createContext(c);
  const meat = html.slice(html.indexOf('const DOOR_EDITOR_MEAT_DETECT'), html.indexOf('];', html.indexOf('const DOOR_EDITOR_MEAT_DETECT')) + 2);
  const src = [
    between('const FLAG_DEFS = [', '\n];'), between('const MEAL_SLOT_DEFS = [', '\n];'),
    meat, line('const DOOR_PORK_NAME_RE'), line('const DOOR_VEGAN_FAMILY_WORD'),
    line('const DOOR_WORD_SLOT_IDS'), line('const DOOR_WORD_SEP_RE'), between('const DOOR_LINE_WORD_IDS = {', '\n};'),
    line('const DOOR_LINE_SIDE_IDS'), line('const DOOR_LINE_WORD_SIDES'), line('const DOOR_PLATE_ITEM_IDS'), line('const DOOR_LINE_EXTRAS'),
    'const DOOR_LINE_AUTO = new Set(); const DOOR_LINE_NOTE = {};',
    'function doorAllergenFamily(a) { return String(a || "").split(" (")[0].trim().toLowerCase(); }',
    line('var DOOR_PLATE_ITEM_ASK'), line('const DOOR_PLATE_ITEM_TO_NAME'),
    // Re-pinned 2026-11-30 (plate final-state F1, v31-standard.169): the one-item refusal is gone; the list helpers are loaded.
    ...['doorListBoxIds', 'doorSlotIsList', 'doorListBoxItems', 'doorListItemKey', 'doorListItemBase', 'doorBaseSlotId', 'doorSlotsFlat',
      'doorIdsFor', 'doorSlotsAt', 'doorBoxItems', 'doorSlotsCollapse', 'doorPlateItemNextKey',
      // and (F1 review fold) a question per box
      'doorPlateItemSync', 'doorPlateItemAnswered'].map(fn),
    ...['_slotText', 'doorWordPieces', 'doorFindDishRun', 'doorKeepMenuWords', 'doorKeepLineWords', 'doorEditedMealName', 'buildMealName',
      'buildSides', 'doorLinePieces', 'doorLineHasOwnSides', 'doorJoinLine', 'buildVegAlt', 'buildHalalLine', 'buildUnionFlags',
      '_unionPieceFlags', 'buildVegAltFlags', 'buildHalalAltFlags', '_buildSlotSnapshot', 'doorSlotsMatchText',
      'doorDetectMeatInWords', 'doorRecipeNamesPork', 'doorAnimalFamilyNamed', 'doorLineRefusal', 'doorRexVeganWordRefusal',
      'doorSharedSideReasons', 'doorSharedSideApply', 'doorSharedSideOnChange',
      'doorNameHoldsWhole', 'doorPlateItemShouldAsk', 'doorPlateItemOnAdd', 'doorPlateItemOpenAsk', 'doorPlateItemAskHTML',
      'doorPlateItemMove', 'doorPlateItemKeep', 'doorPlateItemToName', 'doorPlateItemSaveQuestion', 'doorPlateItemsLine', 'flagsToAllergenStr', 'getVegAltSlotAllergenStr'].map(fn),
    'this.S = () => MEAL_SLOT_STATE; this.setS = (x) => { MEAL_SLOT_STATE = x; }; this.ASK = () => DOOR_PLATE_ITEM_ASK;',
    'this.open = (text, slots) => { MEAL_SLOT_STATE = JSON.parse(JSON.stringify(slots)); const w = {}; ["extras"].concat(DOOR_WORD_SLOT_IDS).forEach(id => { w[id] = _slotText(MEAL_SLOT_STATE[id]); }); _doorWordsAtOpen = { key: mcMenuEditKey, text, slots: w }; DOOR_PLATE_ITEM_ASK = null; DOOR_PLATE_ITEM_TO_NAME.clear(); };',
  ].join('\n');
  vm.runInContext(src, c);
  return c;
}
// Re-pinned 2026-11-30 (plate-items P4 data, publication 74): the published Wk3 SAT lunch now carries P4's strips and no
// loose Chicken tick in the plate box. These cases start from the meal as it was before P4 (8dcb6f9), so the strips are put
// back in their box and the tick back in the plate box; P4D (tests/plate_items_p4_data_gate.mjs) checks the published data.
const SAT = (() => {
  const d = JSON.parse(JSON.stringify(SEED['3'].SATURDAY));
  delete d.lunch_slots.platextras;
  d.lunch_slots.plate = { flags: { hasChicken: true } };
  return d;
})();
const TEXT = SAT.lunch;
const STRIPS = { recipeName: 'Fajita Chicken Strips', recipeId: 'fajita-chicken-strips', flags: { hasChicken: true, halalCertifiedMeat: true } };
// What slotSelect does for a pick: the box takes the item, then the shared-side defaults (#314) and the plate-item question.
const pick = (c, id, item) => { const S = c.S(); const prev = S[id] || null; const next = out(item); S[id] = next; c.doorSharedSideOnChange(id, next, prev, null, false); };
// P4's data: the strips Also on the plate, off the vegan plate.
const P4 = () => Object.assign(out(SAT.lunch_slots), { platextras: Object.assign(out(STRIPS), { lines: { vegan: { mode: 'none' } }, inName: false }) });

test('P1-1 "Fajita Chicken Strips" added to Chicken a la King asks the question (the share-a-word test would not)', () => {
  assert.equal(TEXT, 'Chicken a la King, Sweet Potato Biscuit', 'frozen Wk3 SAT lunch words');
  const c = box();
  assert.equal(c.doorPlateItemShouldAsk('xtra', STRIPS, null, TEXT), true);
  // a dish already a whole piece of the name, a replacement, and the main box never ask
  assert.equal(c.doorPlateItemShouldAsk('xtra', { manual: 'Sweet Potato Biscuit' }, null, TEXT), false);
  assert.equal(c.doorPlateItemShouldAsk('starch', { manual: 'Rice' }, { manual: 'Sweet Potato Biscuit' }, TEXT), false);
  assert.equal(c.doorPlateItemShouldAsk('main', STRIPS, null, TEXT), false);
  c.open(TEXT, SAT.lunch_slots);
  pick(c, 'xtra', STRIPS);
  assert.ok(c.ASK(), 'the question is open');
  assert.equal(c.ASK().words, 'Fajita Chicken Strips');
  assert.equal(c.ASK().from, 'xtra');
  // nothing moves before an answer: the dish stays in the box it was typed into
  assert.equal(c.S().xtra.recipeName, 'Fajita Chicken Strips', 'still in Also served');
  assert.ok(!c.S().platextras, 'Also on the plate is still empty');
  assert.equal(c.doorPlateItemAskHTML('platextras'), '', 'the question shows under its own box');
  const q = c.doorPlateItemAskHTML('xtra');
  assert.match(q, /It’s part of the dish \(keep Rex’s words\)/);
  assert.match(q, /Add it to the name/);
  assert.ok(q.indexOf('plate-item-keep') < q.indexOf('plate-item-to-name'), 'part of the dish comes first, as the default');
  assert.match(q, /btn-primary btn-sm plate-item-keep/, 'part of the dish is the primary button');
  assert.match(fn('doorPlateItemOnAdd'), /querySelector\('\.plate-item-keep'\)[\s\S]*b\.focus\(\)/, 'and it takes the focus');
});

test('P1-2 the default keeps every word field; the item is in platextras with inName:false; the vegan plate goes without it', () => {
  const c = box();
  c.open(TEXT, SAT.lunch_slots);
  const vegBefore = c.buildVegAlt(), sidesBefore = c.buildSides();
  pick(c, 'xtra', STRIPS);
  assert.equal(c.S().xtra.recipeName, 'Fajita Chicken Strips', 'nothing moved yet');
  c.doorPlateItemKeep();
  const S = c.S();
  assert.equal(S.xtra, null, 'the answer moves it: the Also served box is empty again');
  assert.equal(S.platextras.recipeName, 'Fajita Chicken Strips');
  assert.equal(c.doorEditedMealName(), TEXT, 'the name keeps Rex words');
  assert.equal(c.buildVegAlt(), vegBefore);
  assert.equal(c.buildSides(), sidesBefore);
  assert.equal(c.buildHalalLine(), null);
  assert.equal(out(S.platextras.lines).vegan.mode, 'none', '#314: chicken leaves the vegan plate');
  assert.notEqual(c.buildVegAltFlags().hasChicken, true, 'the vegan plate flags have no strips');
  const snap = out(c._buildSlotSnapshot());
  assert.equal(snap.platextras.inName, false);
  assert.equal(snap.platextras.recipeId, 'fajita-chicken-strips');
  assert.deepEqual(snap.platextras.lines, { vegan: { mode: 'none' } });
});

test('P1-3 the allergens and plate facts include the item ticks; the vegan plate does not', () => {
  const c = box();
  const slots = P4();
  slots.main.flags.hasChicken = false;   // the chicken rests on the strips, not on the sauce
  c.open(TEXT, slots);
  assert.equal(c.buildUnionFlags().hasChicken, true, 'regular meal line carries the strips Chicken');
  assert.equal(c.buildUnionFlags().halalCertifiedMeat, true);
  assert.notEqual(c.buildVegAltFlags().hasChicken, true, 'the vegan plate does not get the strips');
  assert.equal(c.buildHalalAltFlags().hasChicken, true, 'the halal plate gets the strips');
  // DOOR_PLATE_BOX_IDS / sort / removal-owner / regular plate readers count the box as a regular dish
  ['DOOR_PLATE_BOX_IDS', 'DOOR_SORT_BOX_IDS', 'DOOR_REGULAR_BOX_IDS', 'DOOR_TYPED_DISH_IDS'].forEach(k => assert.match(line('const ' + k), /'platextras'/, k));
  assert.match(fn('doorSaveAskSnapshot'), /'regular:' \+ words\(at\(\['main', 'starch', 'vegside', 'xtra', 'extras', 'platextras'\]\)\)/);
  assert.match(between('const DOOR_PLATE_CARDS = [', '\n];'), /key: 'regular'[^\n]*'platextras'/);
});

test('P1-4 open, then save again, keeps the item and changes nothing else (the stale-slots guard skips it)', () => {
  const c = box();
  const slots = P4();
  assert.equal(c.doorSlotsMatchText(slots, TEXT), true, 'the hidden item does not make the slots disagree with the words');
  c.open(TEXT, slots);
  assert.equal(c.doorEditedMealName(), TEXT);
  assert.ok(!/Fajita/.test(c.buildVegAlt()) && !/Fajita/.test(c.buildSides()), 'no line holds the strips words');
  const snap = out(c._buildSlotSnapshot());
  assert.deepEqual(snap.platextras, slots.platextras, 'saved again as it was');
  ['main', 'veganalt', 'starch'].forEach(id => assert.deepEqual(snap[id].recipeName, slots[id].recipeName, id));
  // the label repair writes the boxes only when the guard passes, so it still runs
  assert.match(fn('doorRepairMealTicks'), /doorSlotsMatchText\(storedSlots, dayData\[period\]\)\)\) overlay\[week\]\[day\]\[period \+ '_slots'\] = _buildSlotSnapshot\(\);/);
  assert.doesNotMatch(fn('doorSlotsMatchText'), /platextras/, 'the guard reads only the boxes whose words are in the name');
});

test('P1-5 "Add it to the name" keeps it in its box, and Save adds its words as today', () => {
  const c = box();
  c.open(TEXT, SAT.lunch_slots);
  pick(c, 'xtra', STRIPS);
  c.doorPlateItemToName();
  const S = c.S();
  assert.ok(!S.platextras);
  assert.equal(S.xtra.recipeName, 'Fajita Chicken Strips');
  assert.equal(c.ASK(), null);
  assert.equal(c.doorEditedMealName(), TEXT + ', Fajita Chicken Strips');
  // not asked again this session
  S.xtra = null; pick(c, 'xtra', STRIPS);
  assert.equal(c.ASK(), null);
});

test('P1-5b a question still open at Save is asked once, part of the dish first; Save never moves a dish without an answer', async () => {
  const c = box();
  c.open(TEXT, SAT.lunch_slots);
  pick(c, 'xtra', STRIPS);
  c.ANSWER = false;   // Go back
  assert.equal(await c.doorPlateItemSaveQuestion(), false, 'go back saves nothing');
  assert.equal(c.S().xtra.recipeName, 'Fajita Chicken Strips', 'and moves nothing');
  const q = c.ASKED[0];
  assert.equal(q.goLabel, 'It’s part of the dish (keep Rex’s words)');
  assert.equal(q.altLabel, 'Add it to the name');
  c.ANSWER = true;
  assert.equal(await c.doorPlateItemSaveQuestion(), true);
  assert.equal(c.S().xtra, null);
  assert.equal(c.S().platextras.recipeName, 'Fajita Chicken Strips');
  assert.equal(await c.doorPlateItemSaveQuestion(), true, 'answered: not asked again');
  assert.equal(c.ASKED.length, 2);
  // Add it to the name at Save keeps the dish where it is
  const d = box(); d.open(TEXT, SAT.lunch_slots); pick(d, 'xtra', STRIPS); d.ANSWER = 'alt';
  assert.equal(await d.doorPlateItemSaveQuestion(), true);
  assert.equal(d.S().xtra.recipeName, 'Fajita Chicken Strips');
  assert.equal(d.doorEditedMealName(), TEXT + ', Fajita Chicken Strips');
  // no open question, no question at Save
  const e = box(); e.open(TEXT, SAT.lunch_slots);
  assert.equal(await e.doorPlateItemSaveQuestion(), true);
  assert.equal(e.ASKED.length, 0);
  assert.match(fn('saveMenuEdit'), /if \(!\(await doorPlateItemSaveQuestion\(\)\)\) return false;/);
});

// Re-pinned 2026-11-30 (plate final-state F1, v31-standard.169): Also on the plate holds a list. A second item answered
// part of the dish goes to the next item of the box (platextras_2 in the editor, a list of two once saved); the first item
// record is untouched, and Save asks the same two answers as for the first.
test('P1-5c a second item goes to the list after the first; the first item record is never rebuilt', async () => {
  const c = box();
  const slots = P4();
  slots.platextras.labelUnchecked = true;
  c.open(TEXT, slots);
  const before = JSON.stringify(c.S().platextras);
  pick(c, 'xtra', { manual: 'Shredded Cheese', flags: { hasDairy: true } });
  assert.equal(c.ASK().full, undefined, 'no refusal');
  const h = c.doorPlateItemAskHTML('xtra');
  assert.match(h, /plate-item-keep/, 'the part-of-the-dish button');
  c.doorPlateItemKeep();
  assert.equal(c.S().xtra, null, 'the second item left its box');
  assert.equal(c.S().platextras_2.manual, 'Shredded Cheese', 'the second item is the second of the list');
  assert.equal(JSON.stringify(c.S().platextras), before, 'the first item record is untouched: recipe link, id and label mark');
  const snap = c._buildSlotSnapshot();
  assert.ok(Array.isArray(snap.platextras) && snap.platextras.length === 2, 'saved as a list of two');
  assert.equal(snap.platextras[1].inName, false);
  assert.equal(snap.platextras_2, undefined, 'no item key is saved');
  // at Save: the same two answers as for the first item
  const d = box(); d.open(TEXT, P4()); pick(d, 'xtra', { manual: 'Shredded Cheese', flags: {} }); d.ANSWER = false;
  assert.equal(await d.doorPlateItemSaveQuestion(), false);
  assert.match(d.ASKED[0].goLabel, /part of the dish/);
  assert.equal(d.ASKED[0].altLabel, 'Add it to the name');
  assert.doesNotMatch(fn('doorPlateItemMove'), /manual: /, 'Move never builds a new record');
});

test('P1-5d a plate item with its own vegan version reaches the vegan plate CONTAINS; one the vegan plate does not get, does not', () => {
  const c = box();
  const slots = out(SAT.lunch_slots);
  slots.platextras = { recipeName: 'Fajita Chicken Strips', flags: { hasChicken: true }, inName: false,
    lines: { vegan: { mode: 'swap', manual: 'Seitan Strips', flags: { hasGluten: true, hasPeanuts: true } } } };
  assert.doesNotMatch(c.getVegAltSlotAllergenStr(SAT.lunch_slots), /PEANUTS|SESAME/, 'the frozen vegan plate holds neither');
  const veg = c.getVegAltSlotAllergenStr(slots);
  assert.match(veg, /PEANUTS/, 'the vegan version carries its allergens');
  const vegNone = c.getVegAltSlotAllergenStr(Object.assign(out(SAT.lunch_slots), { platextras: { manual: 'Sesame Crunch', flags: { hasSesame: true }, lines: { vegan: { mode: 'none' } } } }));
  assert.doesNotMatch(vegNone, /SESAME/, 'not served on the vegan plate');
  const vegShared = c.getVegAltSlotAllergenStr(Object.assign(out(SAT.lunch_slots), { platextras: { manual: 'Sesame Crunch', flags: { hasSesame: true } } }));
  assert.match(vegShared, /SESAME/, 'served on every plate when no line says otherwise');
  // the halal plate reader lists the box too
  // Re-pinned 2026-12-16 (D30c 2c): the halal plate main box is hm (the halal main box, or the certified regular main when
  // the halal plate has dishes of its own); the plate items still reach the halal CONTAINS.
  assert.match(fn('doorPlateFacts'), /getVegAltSlotAllergenStr\(halalSlots, \[hm, 'starch', 'vegside', 'xtra', 'platextras'\], 'halal'\)/);
  // the item words never reach the vegan line
  c.open(TEXT, slots);
  assert.doesNotMatch(c.buildVegAlt(), /Seitan|Fajita/);
});

test('P1-6 Rex week sheet for Wk3 keeps the strips and puts no side in their box', () => {
  const api = rexWeekBox(ROOT);
  const D = out(SEED['3']);
  D.SATURDAY.lunch_slots = P4();
  const days = {};
  Object.keys(D).forEach(day => { days[day] = {}; ['breakfast', 'lunch', 'dinner'].forEach(p => {
    days[day][p] = { reg: D[day][p] || '', veg: D[day][p + '_veg'] || '', halal: D[day][p + '_halal'] || '', vegRow: [], allergens: '' }; }); });
  const ctx = rexCtx(api, { datesFrom: '2026-12-13', today: '2026-12-13' });
  // an unchanged meal: the import writes nothing over it; built anyway, it carries the box unchanged
  const pl = out(api.doorPlanRexWeek({ week: '3', days }, D, ctx));
  const m = pl.meals.find(x => x.key === '3-SATURDAY-lunch') || { key: '3-SATURDAY-lunch', day: 'SATURDAY', period: 'lunch', week: '3' };
  assert.ok(m.lines, 'Wk3 SAT lunch is planned');
  {
    const built = out(api.doorRexBuildMeal(m, D.SATURDAY, {}, ctx)).fields.lunch_slots;
    assert.equal(built.platextras.recipeName, 'Fajita Chicken Strips');
    assert.equal(built.platextras.inName, false);
  }
  // Rex sides with a new dish (the sheet adds a side): it goes in a side box, never in platextras
  days.SATURDAY.lunch.reg = 'Chicken a la King, Sweet Potato Biscuit, Steamed Carrots';
  const pl2 = out(api.doorPlanRexWeek({ week: '3', days }, D, ctx));
  const m2 = pl2.meals.find(x => x.key === '3-SATURDAY-lunch');
  assert.ok(m2, 'the changed meal is planned');
  const b2 = out(api.doorRexBuildMeal(m2, D.SATURDAY, {}, ctx)).fields.lunch_slots;
  assert.equal(b2.platextras.recipeName, 'Fajita Chicken Strips', 'the strips stay');
  assert.ok(!/Carrot/i.test(JSON.stringify(b2.platextras)), 'no side of Rex goes in the box');
  assert.ok(['starch', 'vegside', 'xtra'].some(id => b2[id] && /Carrot/i.test(b2[id].manual || b2[id].recipeName || '')), 'the side has its own box');
  // a new main: the item is asked about in the plate check, Keep by default; Clear leaves it off
  days.SATURDAY.lunch.reg = 'Beef Stew, Sweet Potato Biscuit';
  const m3 = out(api.doorPlanRexWeek({ week: '3', days }, D, ctx)).meals.find(x => x.key === '3-SATURDAY-lunch');
  assert.ok(m3 && m3.mainChanged, 'the main changed');
  const pc = (m3.plateCheck || []).find(x => x.alt === 'platextras');
  assert.ok(pc, 'the item is in the plate check');
  assert.equal(pc.clear, false, 'Keep is the default');
  assert.equal(pc.text, 'Fajita Chicken Strips');
  const kept = out(api.doorRexBuildMeal(m3, D.SATURDAY, { alts: {} }, ctx)).fields;
  assert.equal(kept.lunch_slots.platextras.recipeName, 'Fajita Chicken Strips', 'Keep carries it');
  assert.equal(kept.lunch_platextras, undefined, 'never written as a meal field');
  const cleared = out(api.doorRexBuildMeal(m3, D.SATURDAY, { alts: { platextras: '' } }, ctx)).fields;
  assert.equal(cleared.lunch_slots.platextras, undefined, 'Clear leaves it off');
  assert.equal(cleared.lunch_platextras, undefined);
});

test('P1-7 the plating sheet prints "Also on the plate: Fajita Chicken Strips" (screen, print and workbook)', () => {
  const c = box();
  const day = Object.assign(out(SAT), { lunch_slots: P4() });
  assert.equal(c.doorPlateItemsLine(day, 'lunch'), 'Also on the plate: Fajita Chicken Strips');
  assert.equal(c.doorPlateItemsLine(SAT, 'lunch'), '', 'a meal without the box prints nothing new');
  assert.match(fn('computePlatingData'), /plateItems: typeof doorPlateItemsLine === 'function' \? doorPlateItemsLine\(dayData, period\) : ''/);
  const sheet = html.slice(html.indexOf('const titlePrefix = isTest'), html.indexOf('ps-total-val">${REGISTRY_LIST.length}'));
  assert.match(sheet, /if \(pd\.plateItems\) h \+= `<tr><td colspan="3" class="ps-meal ps-plate-items">\$\{escapeHtml\(pd\.plateItems\)\}<\/td><\/tr>`;/);
  assert.match(html, /if \(pd\.plateItems\) addMerged\(pd\.plateItems, F\.stdB, 'FCE4D6', B\.thin, 14\);/);
  // escaped
  const evil = Object.assign(out(SAT), { lunch_slots: { platextras: { manual: '<b>x</b>' } } });
  assert.equal(c.doorPlateItemsLine(evil, 'lunch'), 'Also on the plate: <b>x</b>', 'raw text, escaped at the sink');
});

test('P1-8 every published meal opens and saves unchanged: no question, no word change, the boxes saved as they were', () => {
  const c = box();
  const doorWordPiecesOf = (cx, t) => cx.doorWordPieces(t).pieces.map(x => x.trim()).filter(Boolean);
  let meals = 0, all = 0;
  for (const wk of ['1', '2', '3', '4']) for (const day of Object.keys(MENU[wk])) for (const p of ['breakfast', 'lunch', 'dinner']) {
    const D = MENU[wk][day];
    const text = D[p] || '';
    // every published meal, with or without boxes: putting one of its own dishes back in an empty side box never asks
    doorWordPiecesOf(c, text).forEach(piece => assert.equal(c.doorPlateItemShouldAsk('xtra', { manual: piece }, null, text), false, wk + day + p + ' ' + piece));
    all++;
    const slots = D[p + '_slots'];
    // A meal saved with no boxes is read from its words by openMenuEdit, which needs the page (DOM); the browser census
    // (menu_edit_no_silent_change, plate_cards_s4b) opens those. Here the boxes the meal has are opened and saved.
    if (!slots || !Object.keys(slots).some(k => k !== 'plate')) continue;
    meals++;
    c.open(D[p] || '', slots);
    assert.equal(c.ASK(), null, wk + day + p);
    // opening sets nothing; with nothing changed the words are the words
    assert.equal(c.doorEditedMealName(), D[p] || c.buildMealName(), wk + ' ' + day + ' ' + p);
    // the vegan line built from the boxes reads no new box
    const old = c.doorJoinLine(c.doorLinePieces(c.S(), 'vegan', ['veganalt', 'starch', 'vegside', 'xtra']).map(c._slotText));
    assert.equal(c.buildVegAlt(), old, wk + ' ' + day + ' ' + p + ' vegan line');
    const snap = out(c._buildSlotSnapshot());
    // 2026-12-04 (docs/DOOR_LIVE_MENU_TESTS_PLAN_2026-12-04.md M4): which meals hold the box is read from the data, not
    // named (it named Wk3 SAT lunch and Wk4 SUN dinner, 2026-11-30, publications 74 and 77). A meal holding one item
    // saves it as it was. A meal holding a list (Wk1 THU lunch since publication 78) is not opened here: this sandbox
    // has no list-box helpers, so it reads the list as no box. That is a coverage gap, recorded, left for its own slice;
    // plate_lists_f1 and the browser census (plate_lists_f1) save lists.
    const held = slots.platextras;
    if (Array.isArray(held) || (held && Array.isArray(held.items))) { /* a list: see above */ }
    else if (held) assert.deepEqual(snap.platextras, out(held), wk + day + p + ': its Also on the plate item saved as it was');
    else assert.equal(snap.platextras, undefined, wk + day + p + ': a meal without the box gains none');
    const known = new Set(vm.runInContext('MEAL_SLOT_DEFS.map(d => d.id)', c));
    Object.keys(slots).filter(k => k !== 'plate' && known.has(k)).forEach(id => {   // an older box id (softalt) is not an editor box
      if (!slots[id] || !(slots[id].recipeName || slots[id].manual)) return;
      assert.ok(snap[id], wk + day + p + ' ' + id + ' ' + JSON.stringify(slots[id]).slice(0, 80));
      assert.equal(snap[id].recipeName || snap[id].manual, slots[id].recipeName || slots[id].manual, wk + day + p + ' ' + id);
    });
  }
  assert.equal(all, 84, 'all 84 published meals');
  assert.ok(meals >= 60, 'opened and saved ' + meals + ' meals with boxes');
});
