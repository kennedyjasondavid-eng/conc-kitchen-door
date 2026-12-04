// tests/link_legs_green_beans_gate.mjs — 2026-11-30 (Jason, "follow lean"). EXPO's F2b (conc-kitchen-expo #704) plans a
// typed DOOR box only by its exact name, else a needs-a-plan card. Four typed boxes are linked through Edit Menu's own
// path (pick, then Save, defaults taken) and one publish (W6 method), keeping the menu's words as displayText:
//   - Wk1 THU dinner main "Spiced Roast Chicken Legs" -> CODEX Roast Chicken Legs (roast-chicken-legs);
//   - the "Green Beans" veg side on Wk1 WED, Wk2 MON and Wk3 MON dinner -> the Library's Garlic Green Beans.
// Meal ticks: each Green Beans meal gains Beans (the recipe lists it); Wk1 THU keeps every tick (the halal-certified
// meal mark re-ticked in the editor, see the receipt). Words and routing counts unchanged.
// Reads the published files; a later reviewed change to these meals re-pins this with a dated note. Authored red on main
// 6d46259.
// 2026-12-04 (docs/DOOR_LIVE_DATA_TESTS_PLAN_2026-12-04.md, Jason: "follow leans"): LGB-4 pinned the routing counts of
// the day these links were published, and every later resident change turned it red. The record of publication 75
// (4203903): Wk1 THU Regular 153, Vegan 10, GF 4, legs 153; Wk1 WED Regular 152, Vegan 10, GF 4, Anaphylactic 1, Green
// Beans 162; Wk2 MON Regular 154, Vegan 10, Anaphylactic 3, Green Beans 164; Wk3 MON Regular 157, Vegan 10, Green Beans
// 167. LGB-4 now checks how each dish is served, which holds on any day's resident list.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { datedMealOnSlot } from './helpers/live_data.mjs';

const json = (f) => JSON.parse(fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'));
const on = (flags) => Object.keys(flags || {}).filter((k) => flags[k] === true).sort();
const menu = json('menu_current.json').menu, overlay = json('menu_overlay.json'), routing = json('routing_by_meal.json').routing;

const LINKS = [
  { w: '1', day: 'THURSDAY', box: 'main', recipeName: 'Roast Chicken Legs', recipeId: 'roast-chicken-legs', shown: 'Spiced Roast Chicken Legs',
    text: 'Spiced Roast Chicken Legs, Couscous, Vegetable Cacciatore', veg: 'Roast Tofu, Couscous, Vegetable Cacciatore',
    flags: ['halalCertifiedMeat', 'hasChicken', 'hasGluten', 'hasMushroom', 'hasNightshades', 'hasSulphites', 'isCarb'] },
  { w: '1', day: 'WEDNESDAY', box: 'vegside', recipeName: 'Garlic Green Beans', recipeId: 'garlic-green-beans', shown: 'Green Beans',
    text: 'Butter Chicken, Naan, Green Beans', veg: 'Butter Chickpeas, Naan, Green Beans',
    flags: ['halalCertifiedMeat', 'hasBeans', 'hasChicken', 'hasCoconut', 'hasGluten', 'hasNightshades', 'hasTreeNuts', 'isCarb'] },
  { w: '2', day: 'MONDAY', box: 'vegside', recipeName: 'Garlic Green Beans', recipeId: 'garlic-green-beans', shown: 'Green Beans',
    text: 'West African Peanut Stew, Green Beans, Rice', veg: 'Vegetarian Peanut Stew, Green Beans, Rice',
    flags: ['hasBeans', 'hasCoconut', 'hasNightshades', 'hasPeanuts', 'hasSulphites', 'hasTreeNuts', 'isCarb', 'isSpicy'] },
  { w: '3', day: 'MONDAY', box: 'vegside', recipeName: 'Garlic Green Beans', recipeId: 'garlic-green-beans', shown: 'Green Beans',
    text: 'Roast Chicken, Moroccan Rice, Green Beans', veg: 'Roasted Portobello Mushrooms, Moroccan Rice, Green Beans',
    flags: ['halalCertifiedMeat', 'hasBeans', 'hasChicken', 'hasNightshades', 'hasSulphites', 'isCarb'] },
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

test('LGB-4 the plate still names the menu words, served as the dish is: the main to every Regular plate, a shared side to Regular and Vegan', (t) => {
  for (const L of LINKS) {
    const dated = datedMealOnSlot(L.w, L.day, 'dinner');
    if (dated) { t.diagnostic(where(L) + ' not checked: ' + dated + ' replaces it in the routing file'); continue; }
    const r = routing[L.w][L.day].dinner;
    const n = r._components[L.shown];
    assert.ok(Number.isInteger(n) && n > 0, where(L) + ': the plate names ' + L.shown);
    const need = (r.Regular || 0) + (L.box === 'main' ? 0 : (r['Vegan / Vegetarian'] || 0));
    // at least: a plate that eats the main meal (modified, diabetic or bland with no dish of its own) adds to it
    assert.ok(n >= need, where(L) + ': ' + L.shown + ' ' + n + ' covers ' + need);
  }
});
