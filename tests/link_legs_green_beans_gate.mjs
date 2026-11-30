// tests/link_legs_green_beans_gate.mjs — 2026-11-30 (Jason, "follow lean"). EXPO's F2b (conc-kitchen-expo #704) plans a
// typed DOOR box only by its exact name, else a needs-a-plan card. Four typed boxes are linked through Edit Menu's own
// path (pick, then Save, defaults taken) and one publish (W6 method), keeping the menu's words as displayText:
//   - Wk1 THU dinner main "Spiced Roast Chicken Legs" -> CODEX Roast Chicken Legs (roast-chicken-legs);
//   - the "Green Beans" veg side on Wk1 WED, Wk2 MON and Wk3 MON dinner -> the Library's Garlic Green Beans.
// Meal ticks: each Green Beans meal gains Beans (the recipe lists it); Wk1 THU keeps every tick (the halal-certified
// meal mark re-ticked in the editor, see the receipt). Words and routing counts unchanged.
// Reads the published files; a later reviewed change to these meals re-pins this with a dated note. Authored red on main
// 6d46259.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const json = (f) => JSON.parse(fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'));
const on = (flags) => Object.keys(flags || {}).filter((k) => flags[k] === true).sort();
const menu = json('menu_current.json').menu, overlay = json('menu_overlay.json'), routing = json('routing_by_meal.json').routing;

const LINKS = [
  { w: '1', day: 'THURSDAY', box: 'main', recipeName: 'Roast Chicken Legs', recipeId: 'roast-chicken-legs', shown: 'Spiced Roast Chicken Legs',
    text: 'Spiced Roast Chicken Legs, Couscous, Vegetable Cacciatore', veg: 'Roast Tofu, Couscous, Vegetable Cacciatore',
    flags: ['halalCertifiedMeat', 'hasChicken', 'hasGluten', 'hasMushroom', 'hasNightshades', 'hasSulphites', 'isCarb'],
    routing: { 'Vegan / Vegetarian': 10, 'Gluten Free': 4, Regular: 153 }, portions: 153 },
  { w: '1', day: 'WEDNESDAY', box: 'vegside', recipeName: 'Garlic Green Beans', recipeId: 'garlic-green-beans', shown: 'Green Beans',
    text: 'Butter Chicken, Naan, Green Beans', veg: 'Butter Chickpeas, Naan, Green Beans',
    flags: ['halalCertifiedMeat', 'hasBeans', 'hasChicken', 'hasCoconut', 'hasGluten', 'hasNightshades', 'hasTreeNuts', 'isCarb'],
    routing: { 'Vegan / Vegetarian': 10, 'Gluten Free': 4, Regular: 152, 'Anaphylactic Alternative': 1 }, portions: 162 },
  { w: '2', day: 'MONDAY', box: 'vegside', recipeName: 'Garlic Green Beans', recipeId: 'garlic-green-beans', shown: 'Green Beans',
    text: 'West African Peanut Stew, Green Beans, Rice', veg: 'Vegetarian Peanut Stew, Green Beans, Rice',
    flags: ['hasBeans', 'hasCoconut', 'hasNightshades', 'hasPeanuts', 'hasSulphites', 'hasTreeNuts', 'isCarb', 'isSpicy'],
    routing: { 'Vegan / Vegetarian': 10, Regular: 154, 'Anaphylactic Alternative': 3 }, portions: 164 },
  { w: '3', day: 'MONDAY', box: 'vegside', recipeName: 'Garlic Green Beans', recipeId: 'garlic-green-beans', shown: 'Green Beans',
    text: 'Roast Chicken, Moroccan Rice, Green Beans', veg: 'Roasted Portobello Mushrooms, Moroccan Rice, Green Beans',
    flags: ['halalCertifiedMeat', 'hasBeans', 'hasChicken', 'hasNightshades', 'hasSulphites', 'isCarb'],
    routing: { 'Vegan / Vegetarian': 10, Regular: 157 }, portions: 167 },
];
const where = (L) => 'Wk' + L.w + ' ' + L.day + ' dinner';

test('LGB-1 each typed box links its recipe, keeping the menu words as what it shows (menu and overlay)', () => {
  for (const L of LINKS) for (const [name, src] of [['menu_current', menu], ['menu_overlay', overlay]]) {
    const s = src[L.w][L.day].dinner_slots[L.box];
    assert.equal(s.recipeName, L.recipeName, name + ' ' + where(L));
    assert.equal(s.recipeId, L.recipeId, name + ' ' + where(L));
    assert.equal(s.displayText, L.shown, name + ' ' + where(L) + ': the menu words stay what it shows');
    assert.equal(s.manual, undefined, name + ' ' + where(L) + ': no longer typed');
  }
  for (const L of LINKS.filter((x) => x.box === 'vegside')) assert.deepEqual(on(menu[L.w][L.day].dinner_slots.vegside.flags), ['hasBeans'], where(L) + ': the recipe lists Beans');
});

test('LGB-2 the menu words do not change', () => {
  for (const L of LINKS) {
    const d = menu[L.w][L.day];
    assert.equal(d.dinner, L.text, where(L));
    assert.equal(d.dinner_veg, L.veg, where(L));
  }
});

test('LGB-3 the meal ticks: Beans comes on with the green beans; Wk1 THU keeps every tick, halal-certified included', () => {
  for (const L of LINKS) {
    assert.deepEqual(on(menu[L.w][L.day].dinner_flags), L.flags, where(L));
    assert.deepEqual(on(overlay[L.w][L.day].dinner_flags), L.flags, where(L) + ' (overlay)');
  }
});

test('LGB-4 routing counts are unchanged', () => {
  for (const L of LINKS) {
    const r = routing[L.w][L.day].dinner;
    const counts = Object.fromEntries(Object.entries(r).filter(([k]) => k !== '_components'));
    assert.deepEqual(counts, L.routing, where(L));
    assert.equal(r._components[L.shown], L.portions, where(L) + ': the plate still names the menu words');
  }
});
