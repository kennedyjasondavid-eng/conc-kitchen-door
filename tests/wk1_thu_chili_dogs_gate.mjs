// tests/wk1_thu_chili_dogs_gate.mjs — 2026-11-30 (HOUSE plate final-state plan §5 F4; Jason on C3: "Not sure on
// toppings, keep vague for now and categorical, and don't worry about allergens for now"). Wk1 THU lunch, the chili
// cheese dogs, gets its parts as "Also on the plate" items (platextras): Vegan Chili, linked to CODEX vegan-chili (one
// batch for every plate, dish-parts R1/R9), and Toppings, typed, no recipe, no ticks and not answered (not "Nothing to
// declare") and marked label not checked (C2, review fold). Neither has a line version, so the regular, vegan and halal plates all get both. Buns are stock (R5): no
// item, the meal keeps Gluten. The main, vegan and halal boxes keep Rex's words (typed), so the menu words do not move.
// Made through Edit Menu (the chili picked in Also on the plate, "+ Add another item", Toppings typed, Save) and one
// publish (W6 method). The meal ticks gain the linked chili's Spicy and Beans (CODEX's list; never quieter); nothing comes
// off. Routing for the meal is unchanged. Reads the published files; a later reviewed change to this meal re-pins this
// with a dated note. Authored red on main 1045df8 (F4-1, F4-3).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const json = (f) => JSON.parse(fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'));
const menu = json('menu_current.json').menu, overlay = json('menu_overlay.json'), routing = json('routing_by_meal.json').routing;
const items = (box) => (Array.isArray(box) ? box : box && Array.isArray(box.items) ? box.items : box ? [box] : []);
const on = (flags) => Object.keys(flags || {}).filter((k) => flags[k] === true).sort();

test('F4-1 Wk1 THU lunch carries Vegan Chili (linked) and Toppings (typed, unanswered) on the plate (menu and overlay)', () => {
  for (const [name, src] of [['menu_current', menu], ['menu_overlay', overlay]]) {
    const list = items(src['1'].THURSDAY.lunch_slots && src['1'].THURSDAY.lunch_slots.platextras);
    assert.equal(list.length, 2, name + ': two items');
    const [chili, top] = list;
    assert.equal(chili.recipeName, 'Vegan Chili', name);
    assert.equal(chili.recipeId, 'vegan-chili', name + ': linked to CODEX');
    assert.deepEqual(on(chili.flags), ['hasBeans', 'hasNightshades', 'isSpicy'], name + ': the CODEX record ticks');
    assert.equal(top.manual, 'Toppings', name);
    assert.ok(!top.recipeId && !top.recipeName, name + ': Toppings typed, no recipe');
    assert.deepEqual(on(top.flags), [], name + ': Toppings has no ticks');
    assert.ok(!top.declared, name + ': Toppings not answered (not Nothing to declare)');
    // Review fold 2026-11-30 (#327 P2): Toppings stays vague (C3) and carries C2's label-not-checked mark, so it reads as
    // unknown, never as nothing: allergic residents are told to check it.
    assert.equal(top.labelUnchecked, true, name + ': Toppings marked label not checked');
    assert.ok(!('labelUnchecked' in chili), name + ': the linked chili is checked');
    for (const it of list) {
      assert.equal(it.inName, false, name + ': not in the menu words');
      assert.ok(!it.lines, name + ': no line version, so the regular, vegan and halal plates all get it');
    }
  }
});

test('F4-2 the menu words and the dish boxes keep Rex’s words', () => {
  const d = menu['1'].THURSDAY;
  assert.equal(d.lunch, 'Chili Cheese Hot Dog, Seasonal Side');
  assert.equal(d.lunch_veg, 'Vegan Chili Cheese Hotdog, Seasonal Side');
  assert.equal(d.lunch_halal, 'Halal Beef Hot Dog');
  assert.equal(d.lunch_mainItem, 'Chili Cheese Hot Dog');
  assert.equal(d.lunch_sides, 'Seasonal Side');
  const s = d.lunch_slots;
  assert.equal(s.main.manual, 'Chili Cheese Hot Dog');
  assert.equal(s.mainalt.manual, 'Halal Beef Hot Dog');
  assert.equal(s.veganalt.manual, 'Vegan Chili Cheese Hotdog');
  assert.equal(s.xtra.manual, 'Seasonal Side');
});

test('F4-3 the meal ticks keep every tick (Gluten from the bun included) and gain only the chili’s Spicy and Beans', () => {
  const f = menu['1'].THURSDAY.lunch_flags;
  assert.deepEqual(on(f), ['hasBeans', 'hasBeef', 'hasDairy', 'hasGluten', 'hasNightshades', 'hasPork', 'hasProcessedMeat', 'isSpicy']);
  assert.equal(f.halalCertifiedMeat, false, 'a pork meal is never halal-certified');
});

// The counts at publication 78 were Vegan 12, Halal 57, Gluten Free 3, Soft 2, Regular 93, the same as publication 77; the
// counts follow the resident list, so only the sections are locked (the chili's Spicy opens no Bland plate: the meal has
// no bland plate, so No Spicy residents stay on the regular plate with a note).
test('F4-4 routing for Wk1 THU lunch keeps its sections', () => {
  const r = routing['1'].THURSDAY.lunch;
  const sections = Object.keys(r).filter((k) => !k.startsWith('_')).sort();
  assert.deepEqual(sections, ['Gluten Free', 'Halal', 'Regular', 'Soft Meals', 'Vegan / Vegetarian']);
  assert.ok(Object.values(r).filter((n) => typeof n === 'number').every((n) => Number.isInteger(n) && n >= 0));
});
