// D30a (HOUSE service workplan, relief walk 2026-12-15): the menu editor's change preview never calls a dish whose
// allergens nobody has answered allergen-free, and never tells the lead anaphylactic residents are not affected by it.
//
// Before D30a: doorWhatChanges counted a dish as unknown only when it carried labelUnchecked (a linked recipe or a
// typed bought dish marked "label not checked"). A typed dish nobody had answered (doorTypedDishUnanswered: no recipe,
// not declared, no tick) set no flag and was in no list, so the preview read "No plate gains or loses an allergen" and
// "Anaphylactic residents: not affected" while the editor itself said "Allergens not set". The allergen facts rule
// (docs/DOOR_ALLERGEN_FACTS_RULE.md): unknown is never safe.
//
// Scope: the preview, the line beside Save and the anaphylactic Save question. The plating sheets are unchanged
// (HOUSE Decisions 28 asks whether they should also treat such a dish as unknown).
//
// Authored to fail on main 52d5edc: doorMealTypedUnanswered is missing and doorWhatChanges has no unanswered list.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

function fnBlock(name) {
  const m = new RegExp('(?:async\\s+)?function\\s+' + name + '\\s*\\(').exec(html);
  assert.ok(m, 'missing function ' + name);
  let depth = 0, i = html.indexOf('{', m.index);
  for (; i < html.length; i++) {
    if (html[i] === '{') depth++;
    else if (html[i] === '}') { depth--; if (depth === 0) break; }
  }
  return html.slice(m.index, i + 1);
}
const idsLine = /const DOOR_TYPED_DISH_IDS = \[[^\]]*\];/.exec(html)[0];

function sandbox() {
  const sb = {
    console,
    FLAG_DEFS: [{ key: 'hasDairy' }, { key: 'hasGluten' }, { key: 'isSpicy', mealLevel: true }],
    escapeHtml: s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'),
    doorIcon: () => '!', doorEditorAllergenWords: s => String(s),
    doorIsAnaphResident: r => !!r.isAnaph,
    doorSeatsForFacts: (f, list) => Object.fromEntries(list.map(r => [r.room, 'Regular']))
  };
  vm.createContext(sb);
  vm.runInContext([idsLine, fnBlock('doorTypedDishUnanswered'), fnBlock('doorMealTypedUnanswered'),
    fnBlock('doorWhatChanges'), fnBlock('doorWhatChangesHTML'), fnBlock('doorFooterSummaryText')].join('\n')
    + ';this.api = { doorMealTypedUnanswered, doorWhatChanges, doorWhatChangesHTML, doorFooterSummaryText };', sb);
  return sb.api;
}

test('1. doorMealTypedUnanswered names the typed dishes nobody has answered, as the to-do list does', () => {
  const api = sandbox();
  const slots = {
    main: { manual: 'Test Chili Mac', flags: { hasDairy: true } },   // a typed main counts until declared, ticks or not
    starch: { manual: 'Test Rice' },                                    // typed side, no tick
    vegside: { manual: 'Test Greens', flags: { hasGluten: true } },     // typed side with a tick: answered
    xtra: { manual: 'Test Bun', declared: true },                       // declared nothing to declare: answered
    mainalt: { recipeName: 'Linked Recipe', manual: 'Linked Recipe' }   // linked: the recipe answers
  };
  assert.equal(JSON.stringify(api.doorMealTypedUnanswered(slots)), JSON.stringify(['Test Chili Mac', 'Test Rice']));
  assert.equal(JSON.stringify(api.doorMealTypedUnanswered(null)), '[]');
  assert.equal(JSON.stringify(api.doorMealTypedUnanswered({ starch: { manual: 'A', flags: { isSpicy: true } } })), '["A"]',
    'a meal-level tick (spicy) is not an allergen answer');
});

test('2. the change model lists an unanswered dish, and which ones this change brings', () => {
  const api = sandbox();
  const list = [{ room: 'T101', isAnaph: true }, { room: 'T102' }];
  const m = api.doorWhatChanges({ typedUnanswered: ['Old Dish'] }, { typedUnanswered: ['Old Dish', 'Test Chili Mac'] }, list, undefined, []);
  assert.equal(JSON.stringify(m.unanswered), JSON.stringify(['Old Dish', 'Test Chili Mac']));
  assert.equal(JSON.stringify(m.newUnanswered), JSON.stringify(['Test Chili Mac']));
});

test('3. the preview never says "not affected" or "no allergen change" over an unanswered dish', () => {
  const api = sandbox();
  const list = [{ room: 'T101', isAnaph: true }, { room: 'T102' }];
  const m = api.doorWhatChanges({}, { typedUnanswered: ['Test Chili Mac'] }, list, undefined, []);
  const h = api.doorWhatChangesHTML(m);
  assert.doesNotMatch(h, /not affected/);
  assert.doesNotMatch(h, /No plate gains or loses an allergen/);
  assert.match(h, /Allergens not answered: Test Chili Mac/);
  assert.match(h, /plating sheet only knows the ticks/, 'it does not promise the sheet plates around it');
  assert.match(h, /T101/, 'the anaphylactic room is named');
});

test('4. the preview still gives the all-clear when every dish is answered', () => {
  const api = sandbox();
  const list = [{ room: 'T101', isAnaph: true }];
  const h = api.doorWhatChangesHTML(api.doorWhatChanges({}, { typedUnanswered: [] }, list, undefined, []));
  assert.match(h, /No plate gains or loses an allergen/);
  assert.match(h, /Anaphylactic residents: not affected/);
});

test('5. the line beside Save warns and names it', () => {
  const api = sandbox();
  const m = api.doorWhatChanges({}, { typedUnanswered: ['Test Chili Mac'] }, [], undefined, []);
  const s = api.doorFooterSummaryText({}, m);
  assert.equal(s.warn, true);
  assert.match(s.text, /Allergens not answered: Test Chili Mac/);
  assert.doesNotMatch(s.text, /^No plate gains or loses an allergen$/);
});

test('6. the plate facts carry the list, and the anaphylactic Save question asks about it', () => {
  assert.match(fnBlock('doorPlateFacts'), /typedUnanswered/);
  assert.match(fnBlock('doorAnaphSaveQuestionInner'), /newUnanswered/);
  assert.match(fnBlock('doorMealsTypedUnanswered'), /doorMealTypedUnanswered\(/, 'the to-do list and the preview read one helper');
});

// Review fold (2026-12-15)
test('7. a dish already unanswered before this change keeps the line beside Save from the all-clear', () => {
  const api = sandbox();
  const m = api.doorWhatChanges({ typedUnanswered: ['Old Dish'] }, { typedUnanswered: ['Old Dish'] }, [], undefined, []);
  const s = api.doorFooterSummaryText({}, m);
  assert.notEqual(s.text, 'No plate gains or loses an allergen');
  assert.match(s.text, /to look at/);
  assert.equal(s.warn, true);
});

test('8. a list-box item is read on its own', () => {
  const sb = {};
  vm.createContext(sb);
  vm.runInContext([idsLine, fnBlock('doorTypedDishUnanswered'), fnBlock('doorMealTypedUnanswered')].join('\n')
    + ";this.FLAG_DEFS=[{key:'hasDairy'}];"
    + "this.doorSlotsFlat = s => { const o = {}; Object.keys(s).forEach(k => { if (Array.isArray(s[k])) s[k].forEach((x, i) => { o[k + '_' + i] = x; }); else o[k] = s[k]; }); return o; };"
    + "this.doorIdsFor = (fs, ids) => Object.keys(fs).filter(k => ids.includes(k.replace(/_\\d+$/, '')));"
    + "this.f = doorMealTypedUnanswered;", sb);
  const got = sb.f({ platextras: [{ manual: 'Test Pickle' }, { manual: 'Test Sauce', flags: { hasDairy: true } }] });
  assert.equal(JSON.stringify(got), '["Test Pickle"]');
});

test('9. a dish marked label-not-checked is named once, by that check', () => {
  const api = sandbox();
  const after = { typedUnanswered: ['Test Bun'], plateLabels: { regular: [{ dish: 'Test Bun', known: null }] } };
  const m = api.doorWhatChanges({}, after, [{ room: 'T101', isAnaph: true }], undefined, []);
  assert.equal(JSON.stringify(m.newUnchecked), '["Test Bun"]');
  assert.equal(JSON.stringify(m.newUnanswered), '[]');
});
