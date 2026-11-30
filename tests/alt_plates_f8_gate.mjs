// F8 of the HOUSE plate final state plan (conc-kitchen-house docs/HOUSE_PLATE_FINAL_STATE_PLAN_2026-11-30.md §5 F8; ruled
// C8, Jason 2026-11-30: "alt plates get the same look and feel just as optional subs with their own plate logic
// (suggestions) and no CODEX recipes"). Each kitchen alternative plate is a card of items: the regular plate with each item
// kept, swapped for a typed item or left off, plus its own typed items. The plate text field is written from the items; a
// meal saved before is read in, never saved unless edited; CONTAINS comes from the items only when every item is answered.
// Node half; the browser half is tests/browser/alt_plates_f8.mjs. Authored to fail on main 6ebb656.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').replace(/\r\n?/g, '\n');
const fnSrc = (name) => {
  const m = html.match(new RegExp('\\n(?:async )?function ' + name + '\\('));
  assert.ok(m, name + ' is defined');
  const s = m.index + 1;
  let depth = 0, i = html.indexOf('{', s);
  for (; i < html.length; i++) { if (html[i] === '{') depth++; else if (html[i] === '}' && --depth === 0) break; }
  return html.slice(s, i + 1);
};
const constSrc = (name) => { const m = html.match(new RegExp('\\nconst ' + name + ' = [^\\n]*\\n')); assert.ok(m, name); return m[0]; };
const flagDefs = () => { const i = html.indexOf('const FLAG_DEFS = ['); assert.ok(i >= 0); return html.slice(i, html.indexOf('\n];\n', i) + 4); };

function box() {
  const names = ['doorAltNorm', 'doorAltSlotAnswered', 'doorAltTypedAnswered', 'doorAltRegularItems', 'doorAltItemText', 'doorAltPlateText',
    'doorAltPlateAnswer', 'doorAltPlateFloor', 'doorAltPlateReadIn', 'doorAltSuggestions', 'doorAltSoftIndex', 'doorAltPlateStoredText', 'doorAltPlateAnswers',
    'doorSplitDishes', '_slotText', 'doorTypedDishUnanswered', 'doorListBoxIds', 'doorSlotIsList', 'doorListItemKey', 'doorListItemBase',
    'doorBaseSlotId', 'doorSlotsFlat', 'doorIdsFor', 'doorListBoxItems', 'flagsToAllergenStr', 'doorSectionAllergenStr'];
  const src = flagDefs() + ['DOOR_ALT_PLATE_KEYS', 'DOOR_ALT_REGULAR_IDS', 'DOOR_ALT_SECTION_PLATE'].map(constSrc).join('')
    + names.map(fnSrc).join('\n') + '\nthis.api = {' + names.join(',') + ', DOOR_ALT_SECTION_PLATE };';
  const c = { console };
  vm.createContext(c);
  vm.runInContext(src, c);
  return c.api;
}
const out = (x) => JSON.parse(JSON.stringify(x));
// A made-up dinner: a typed main the box carries for the whole meal, a linked couscous, a typed answered side.
const SLOTS = {
  main: { manual: 'Spiced Roast Chicken Legs', flags: { hasChicken: true } },
  starch: { recipeName: 'Couscous', recipeId: 'couscous', flags: { hasGluten: true, isCarb: true } },
  vegside: { manual: 'Creamy Slaw', flags: { hasDairy: true, hasEgg: true, hasMustard: true }, declared: true },
};

test('F8-1 a plate saved before is read in: whole regular pieces kept, other pieces typed, the rest left off', () => {
  const A = box();
  assert.deepEqual(out(A.doorAltPlateReadIn('Plain Roasted Chicken, Couscous', SLOTS)), [
    { mode: 'own', manual: 'Plain Roasted Chicken', flags: {} }, { from: 'starch', mode: 'keep' },
    { from: 'main', mode: 'off' }, { from: 'vegside', mode: 'off' }]);
  // not made: it starts as the regular plate
  assert.deepEqual(out(A.doorAltPlateReadIn('', SLOTS)).map((x) => x.mode), ['keep', 'keep', 'keep']);
  // the text built from the read-in items names the same pieces
  assert.equal(A.doorAltPlateText({ items: A.doorAltPlateReadIn('Plain Roasted Chicken, Couscous', SLOTS) }, SLOTS), 'Plain Roasted Chicken, Couscous');
});

test('F8-2 plate logic suggests, naming what it replaces and why', () => {
  const A = box();
  const gf = out(A.doorAltSuggestions('gfAlt', SLOTS, {}));
  assert.deepEqual(gf, [{ from: 'starch', replaces: 'Couscous', manual: 'Gluten-free Couscous', why: 'Couscous holds Gluten' }]);
  assert.deepEqual(out(A.doorAltSuggestions('noDairyAlt', SLOTS, {})).map((s) => s.manual), ['Dairy-free Creamy Slaw']);
  assert.deepEqual(out(A.doorAltSuggestions('noEggAlt', SLOTS, {})).map((s) => s.why), ['Creamy Slaw holds Egg and Mustard']);
  assert.deepEqual(out(A.doorAltSuggestions('blandAlt', SLOTS, {})), [], 'nothing spicy, nothing suggested');
  assert.equal(out(A.doorAltSuggestions('blandAlt', SLOTS, { isSpicy: true }))[0].why, 'the meal is marked spicy');
  assert.equal(out(A.doorAltSuggestions('diabeticAlt', SLOTS, {}))[0].manual, 'Whole-wheat Couscous');
  for (const k of ['soft', 'noProcessedAlt']) assert.deepEqual(out(A.doorAltSuggestions(k, SLOTS, {}))[0].items, ['Plain chicken leg', 'Plain rice', 'Plain stir-fried vegetables']);
  const an = out(A.doorAltSuggestions('anaphAlt', SLOTS, {}))[0];
  assert.ok(an.plain && an.items.every((w) => / \(prepared separately\)$/.test(w)) && /separately/.test(an.why));
  // Review fold (P2): never a protein in a family the meal carries; plain chicken, and the anaphylactic reason says to
  // check the room allergens (a fish meal used to offer "Plain basa (prepared separately)").
  for (const k of ['soft', 'noProcessedAlt', 'anaphAlt']) {
    const sg = out(A.doorAltSuggestions(k, { main: { recipeName: 'Basa', flags: { hasFish: true } }, starch: { manual: 'Tofu', flags: { hasSoy: true } } }, { hasFish: true }))[0];
    assert.ok(/^Plain chicken leg/.test(sg.items[0]) && !sg.items.some((w) => /basa|tofu/i.test(w)), k);
  }
  assert.match(an.why, /check the room allergens/);
});

test('F8-3 a plate is answered only when every item on it is: a typed main never answers, a label not read never does', () => {
  const A = box();
  const swapGf = { items: [{ from: 'main', mode: 'keep' }, { from: 'starch', mode: 'swap', manual: 'Gluten-free Couscous', flags: {}, declared: true }, { from: 'vegside', mode: 'off' }] };
  assert.equal(A.doorAltPlateText(swapGf, SLOTS), 'Spiced Roast Chicken Legs, Gluten-free Couscous');
  assert.equal(A.doorAltPlateAnswer(swapGf, SLOTS).answered, false, 'the typed main carries the whole meal, so it is not an answer');
  const plain = { items: [{ from: 'main', mode: 'swap', manual: 'Plain chicken leg', flags: {}, declared: true }, { from: 'starch', mode: 'swap', manual: 'Gluten-free Couscous', flags: {}, declared: true }, { from: 'vegside', mode: 'keep' }] };
  const a = out(A.doorAltPlateAnswer(plain, SLOTS));
  assert.equal(a.answered, true);
  assert.deepEqual(Object.keys(a.flags).sort(), ['hasDairy', 'hasEgg', 'hasMustard'], 'the slaw flags come with it');
  // only a meat tick is no answer; a label not read is no answer; an empty typed item is not on the plate
  assert.equal(A.doorAltPlateAnswer({ items: [{ mode: 'own', manual: 'Chicken', flags: { hasChicken: true } }] }, SLOTS).answered, false);
  assert.equal(A.doorAltPlateAnswer({ items: [{ mode: 'own', manual: 'Rice', flags: {}, declared: true, labelUnchecked: true }] }, SLOTS).answered, false);
  assert.equal(A.doorAltPlateAnswer({ items: [{ mode: 'own', manual: '', flags: {} }, { mode: 'own', manual: 'Rice', declared: true }] }, SLOTS).answered, true);
  // a linked item whose label is not checked does not answer
  assert.equal(A.doorAltPlateAnswer({ items: [{ from: 'starch', mode: 'keep' }] }, { starch: { ...SLOTS.starch, labelUnchecked: true } }).answered, false);
});

test('F8-3b review fold (P1): what no item owns stays on an answered plate: the plate box and a meal tick no box holds', () => {
  const A = box();
  const slots = { ...SLOTS, plate: { flags: { hasSesame: true } } };
  const meal = { hasChicken: true, hasGluten: true, isCarb: true, hasDairy: true, hasEgg: true, hasMustard: true, hasBrassicas: true, halalCertifiedMeat: true };
  const floor = out(A.doorAltPlateFloor(meal, slots));
  assert.deepEqual(Object.keys(floor).sort(), ['hasBrassicas', 'hasSesame'], 'brassicas read from the words, sesame in the plate box; nothing a box owns');
  const plate = { items: [{ from: 'main', mode: 'swap', manual: 'Plain chicken leg', flags: {}, declared: true }, { from: 'starch', mode: 'swap', manual: 'Gluten-free Couscous', flags: {}, declared: true }, { from: 'vegside', mode: 'off' }] };
  assert.deepEqual(Object.keys(out(A.doorAltPlateAnswer(plate, slots, floor)).flags).sort(), ['hasBrassicas', 'hasSesame'], 'the swapped and left-off items drop theirs, the floor stays');
  const day = { dinner_flags: meal, dinner_gfAlt: 'Plain chicken leg, Gluten-free Couscous', dinner_slots: { ...slots, alts: { gfAlt: plate } } };
  assert.deepEqual(Object.keys(out(A.doorAltPlateAnswers(day, 'dinner')).gfAlt).sort(), ['hasBrassicas', 'hasSesame'], 'the sheet reads it too');
  // the soft plate is only a soft entry (review fold P2): a lone plain entry is not it
  assert.equal(A.doorAltSoftIndex([{ type: 'plain', text: 'x' }]), -1);
  assert.equal(A.doorAltSoftIndex([{ type: 'plain', text: 'x' }, { type: 'soft', text: 'y' }]), 1);
});

test('F8-4 the plating sheet reads saved items only when they still write the stored text and every item is answered', () => {
  const A = box();
  const items = [{ from: 'main', mode: 'swap', manual: 'Plain chicken leg', flags: {}, declared: true }, { from: 'starch', mode: 'swap', manual: 'Gluten-free Couscous', flags: {}, declared: true }, { from: 'vegside', mode: 'off' }];
  const day = { dinner_gfAlt: 'Plain chicken leg, Gluten-free Couscous', dinner_slots: { ...SLOTS, alts: { gfAlt: { items } } } };
  assert.deepEqual(Object.keys(out(A.doorAltPlateAnswers(day, 'dinner'))), ['gfAlt']);
  assert.deepEqual(out(A.doorAltPlateAnswers({ ...day, dinner_gfAlt: 'Something else' }, 'dinner')), {}, 'text changed elsewhere: as today');
  const open = { ...day, dinner_slots: { ...SLOTS, alts: { gfAlt: { items: [{ from: 'main', mode: 'keep' }, ...items.slice(1)] } } }, dinner_gfAlt: 'Spiced Roast Chicken Legs, Gluten-free Couscous' };
  assert.deepEqual(out(A.doorAltPlateAnswers(open, 'dinner')), {}, 'not every item answered: as today');
  // soft reads the soft entry of the alternatives list
  const soft = { dinner_altMeals: [{ type: 'plain', text: 'x' }, { type: 'soft', text: 'Plain rice' }], dinner_slots: { alts: { soft: { items: [{ mode: 'own', manual: 'Plain rice', flags: {}, declared: true }] } } } };
  assert.deepEqual(Object.keys(out(A.doorAltPlateAnswers(soft, 'dinner'))), ['soft']);
});

test('F8-5 CONTAINS: an answered plate prints its items, any other reads as before (never quieter)', () => {
  const A = box();
  const sec = (key, altType) => ({ rule: { key, altType } });
  const pd = (answers, extra) => ({ allergenStr: 'Wheat, Dairy', vegAllergenStr: '', periodLabel: 'Dinner', ctx: { _altAnswers: answers, altMeals: [], ...extra } });
  // the CODEX turnkey plate reader is not loaded here, so the old rules follow it
  assert.equal(A.doorSectionAllergenStr(sec('gf', 'gf_alt'), pd({ gfAlt: { hasEgg: true } })), 'EGGS');
  assert.equal(A.doorSectionAllergenStr(sec('gf', 'gf_alt'), pd({ gfAlt: {} })), 'NOTHING TO DECLARE');
  assert.equal(A.doorSectionAllergenStr(sec('gf', 'gf_alt'), pd({})), null, 'not answered: as before');
  assert.equal(A.doorSectionAllergenStr(sec('no_dairy', 'nodairy_alt'), pd({})), 'Wheat', 'as before');
  assert.equal(A.doorSectionAllergenStr(sec('no_dairy', 'nodairy_alt'), pd({ noDairyAlt: { hasGluten: true, hasSoy: true } })), 'SOY, WHEAT');
  assert.equal(A.doorSectionAllergenStr(sec('diabetic', 'diabetic_alt'), pd({ gfAlt: {} })), 'Wheat, Dairy', 'another plate answered: as before');
  // the soft plate only when one alternative covers everyone (two entries print SOFT and PLAIN, as before)
  assert.equal(A.doorSectionAllergenStr(sec('soft', 'soft'), pd({ soft: { hasSoy: true } }, { altMeals: [{ text: 'a', flags: {} }] })), 'SOY');
  assert.equal(A.doorSectionAllergenStr(sec('soft', 'soft'), pd({ soft: { hasSoy: true } }, { altMeals: [{ text: 'a' }, { text: 'b' }] })), null);
  // the vegan and halal plates never read it
  assert.equal(A.doorSectionAllergenStr(sec('vegan', 'vegan_alt'), pd({ gfAlt: {} }, { _period: 'dinner' })), 'ALLERGENS NOT RECORDED: CHECK BEFORE SERVING');
});

test('F8-6 the wiring: the card, the store, the read-in, the signature, Save, the sheet', () => {
  const fill = fnSrc('doorFillKitchenAltInputs');
  assert.match(fill, /<div id="door-alt-plate-'\+k\+'"><\/div>/, 'each lunch and dinner plate row holds its card');
  assert.match(fill, /doorAltPlatesOpen\(dayData, period\)/);
  assert.match(fill, /oninput="doorAltPlateTyped\(/, 'words typed in the box read the items again');
  assert.match(fnSrc('doorAltPlatesOpen'), /if \(period === 'breakfast'\) return;/, 'breakfast keeps its fields (S8)');
  assert.match(fnSrc('_buildSlotSnapshot'), /if \(alts\) snap\.alts = alts;/);
  assert.match(fnSrc('_restoreSlotSnapshot'), /k !== 'plate' && k !== 'alts'/);
  assert.match(fnSrc('doorMenuDraftSignature'), /altPlates: typeof doorAltPlatesSig === 'function'/);
  // Review fold (P2): the sync runs at Save only, never in the draft preview (which calls doorWriteEditorMeal).
  assert.ok(!/doorAltPlatesSync/.test(fnSrc('doorWriteEditorMeal')));
  // the two Saves (every week and Just on) sync right before they write; nothing else does
  const syncs = [...html.matchAll(/doorAltPlatesSync\(\);[^\n]*\n\s*doorWriteEditorMeal\(overlay\[week\]\[day\], period, name, veg, flags\);/g)];
  assert.equal(syncs.length, 2);
  assert.equal([...html.matchAll(/doorAltPlatesSync\(\);/g)].length, 2);
  assert.match(fnSrc('doorRexBuildMeal'), /if \(old\.alts\) slots\.alts = old\.alts;/, 'Rex carries the items (review fold P2)');
  assert.match(fnSrc('doorRenderAltPlate'), /door-alt-family/, 'a kept item holding the plate family is named');
  assert.match(fnSrc('doorWhatChangesHTML'), /doorAltPlatesFollowing\(\)/, 'What changes names a kept item following its dish');
  assert.match(fnSrc('computePlatingData'), /_altAnswers: typeof doorAltPlateAnswers === 'function' \? doorAltPlateAnswers\(dayData, period\) : \{\}/);
  const sas = fnSrc('doorSectionAllergenStr');
  assert.ok(sas.indexOf('_altAns') > sas.indexOf('optedIn') && sas.indexOf('_altAns') < sas.indexOf("const at = s.rule.altType"), 'after the CODEX turnkey plate, before the old rules');
  // the snapshot stores a plate only when someone changed it and its items still write its words
  assert.match(fnSrc('doorAltPlatesSnapshot'), /if \(!P\.edited \|\| !text \|\| doorAltPlateText\(P, MEAL_SLOT_STATE\) !== text\) return;/);
  // no CODEX link on an alternative item: the card offers no recipe search
  assert.ok(!/slotSearch|recipeName/.test(fnSrc('doorRenderAltPlate')), 'typed items only');
  assert.ok(html.includes("'Unsafe inline handler function"), 'handlers built with the literal escaper, as the plain-plate picker');
});

test('F8-7 no published meal holds alternative plate items: today reads as before', () => {
  const A = box();
  const menu = JSON.parse(fs.readFileSync(path.join(ROOT, 'menu_current.json'), 'utf8')).menu;
  const overlay = JSON.parse(fs.readFileSync(path.join(ROOT, 'menu_overlay.json'), 'utf8'));
  let n = 0;
  for (const src of [menu, overlay]) for (const wk of Object.keys(src)) if (/^\d$/.test(wk)) for (const day of Object.keys(src[wk] || {})) for (const per of ['breakfast', 'lunch', 'dinner']) {
    const d = src[wk][day] || {};
    const s = d[per + '_slots'];
    assert.ok(!(s && s.alts), wk + ' ' + day + ' ' + per + ' holds no alts');
    assert.deepEqual(out(A.doorAltPlateAnswers(d, per)), {});
    n++;
  }
  assert.ok(n >= 84);
});
