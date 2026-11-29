// tests/a5_halal_dishes_data_gate.mjs — 2026-11-29 (publication 64; HOUSE walkthrough fix plan §3 A5, the data part).
// The five halal plates named only in words get their dish in the halal box (Jason, 2026-11-29: "follow leans"):
//   Wk1 FRI dinner   Halal Chicken Adobo     → CODEX Halal Chicken Adobo (Adobo Marinade & Sauce), the adobo split edition
//   Wk2 TUE dinner   Chicken Vindaloo        → CODEX Vindaloo Sauce (the chicken adds no allergen)
//   Wk4 SUN lunch    Halal chicken Souvlaki  → CODEX Chicken Souvlaki
//   Wk3 MON lunch    Pulled Chicken Sandwich → typed, Gluten (the bun); salt, granulated garlic and onion, pepper, smoked
//   Wk2 THU dinner   Halal beef sausages     → typed, Beef and Processed Meat, label not checked (red line until read)
// Reads the published files; a later reviewed change to one of these meals re-pins this with a dated note.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const menu = JSON.parse(fs.readFileSync('menu_current.json', 'utf8')).menu;
const overlay = JSON.parse(fs.readFileSync('menu_overlay.json', 'utf8'));
const on = (flags) => Object.keys(flags || {}).filter((k) => flags[k] === true).sort();
const LINKED = [
  ['1', 'FRIDAY', 'dinner', 'Halal Chicken Adobo (Adobo Marinade & Sauce)', 'halal-chicken-adobo-adobo-marinade-and-sauce', 'Halal Chicken Adobo',
    ['hasCoconut', 'hasCorn', 'hasSoy', 'hasSulphites', 'hasTreeNuts']],
  ['2', 'TUESDAY', 'dinner', 'Vindaloo Sauce', 'vindaloo-sauce', 'Chicken Vindaloo', ['hasMustard', 'hasNightshades', 'isSpicy']],
  ['4', 'SUNDAY', 'lunch', 'Chicken Souvlaki', null, 'Halal chicken Souvlaki', ['hasSulphites']],
];

test('A5D-1 three halal boxes link their CODEX recipe, keep the halal line words, and carry the recipe allergens', () => {
  for (const [wk, day, per, recipe, id, words, flags] of LINKED) {
    for (const src of [menu[wk][day], overlay[wk][day]]) {
      const s = src[per + '_slots'].mainalt;
      assert.equal(s.recipeName, recipe, wk + ' ' + day + ' ' + per);
      if (id) assert.equal(s.recipeId, id);
      assert.equal(s.displayText, words, 'the halal plate still reads the same words');
      assert.deepEqual(on(s.flags), flags, wk + ' ' + day + ' ' + per + ' flags');
    }
    assert.equal(menu[wk][day][per + '_halal'] || menu[wk][day][per + '_mainAlt'], words);
  }
});
test('A5D-2 Wk3 MON lunch: a typed Pulled Chicken Sandwich, Gluten from the bun, answered', () => {
  const s = menu['3'].MONDAY.lunch_slots.mainalt;
  assert.equal(s.manual, 'Pulled Chicken Sandwich');
  assert.deepEqual(on(s.flags), ['hasGluten']);
  assert.equal(s.declared, true);
  assert.equal(s.labelUnchecked, undefined);
  assert.equal(menu['3'].MONDAY.lunch, 'Pulled Pork Sandwich, Creamy Coleslaw', 'the regular line keeps its words');
});
test('A5D-3 Wk2 THU dinner: a typed Halal beef sausages, Beef and Processed Meat, label not checked', () => {
  for (const src of [menu['2'].THURSDAY, overlay['2'].THURSDAY]) {
    const s = src.dinner_slots.mainalt;
    assert.equal(s.manual, 'Halal beef sausages');
    assert.deepEqual(on(s.flags), ['hasBeef', 'hasProcessedMeat']);
    assert.equal(s.labelUnchecked, true, 'the plate reads not recorded, and allergic residents get check label, until the label is read');
    assert.notEqual(s.declared, true);
  }
  assert.equal(menu['2'].THURSDAY.dinner, 'Sausages, Roasted Potatoes, Gravy, Peas & Carrots');
});
test('A5D-4 a pork meal stays a pork meal, never halal-certified; the meal ticks gain only the halal dish meat', () => {
  for (const [wk, day, per] of [['1', 'FRIDAY', 'dinner'], ['2', 'TUESDAY', 'dinner'], ['3', 'MONDAY', 'lunch'], ['2', 'THURSDAY', 'dinner']]) {
    const f = menu[wk][day][per + '_flags'];
    assert.equal(f.hasPork, true, wk + ' ' + day);
    assert.notEqual(f.halalCertifiedMeat, true, wk + ' ' + day);
  }
  assert.equal(menu['2'].THURSDAY.dinner_flags.hasBeef, true);
  assert.equal(menu['1'].FRIDAY.dinner_flags.hasChicken, true);
});
