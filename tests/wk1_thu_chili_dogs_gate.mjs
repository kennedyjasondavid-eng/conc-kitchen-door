// tests/wk1_thu_chili_dogs_gate.mjs — 2026-11-30 (HOUSE plate final-state plan §5 F4; Jason on C3: "Not sure on
// toppings, keep vague for now and categorical, and don't worry about allergens for now"). Wk1 THU lunch, the chili
// cheese dogs, gets its parts as "Also on the plate" items (platextras): Vegan Chili, linked to CODEX vegan-chili (one
// batch for every plate, dish-parts R1/R9), and Toppings, typed, no recipe, no ticks and not answered (not "Nothing to
// declare") and marked label not checked (C2, review fold). Neither has a line version, so the regular, vegan and halal
// plates all get both. Buns are stock (R5): no item, the meal keeps Gluten. Made through Edit Menu and one publish (W6
// method). Authored red on main 1045df8 (F4-1, F4-3).
// 2026-12-04 (docs/DOOR_LIVE_MENU_TESTS_PLAN_2026-12-04.md M2, Jason: "Follow lean"): this protects the dishes, not the
// day. Each is found wherever it is served now; a dish no longer served is reported and checked no further (C1b).
// "Toppings" is a generic word, so it is the Toppings in Also on the plate of a meal whose line names a hot dog.
// Recorded 2026-12-04 from publication 78 (as still published in menu_current.json of 2026-12-04T14:18:08Z), checked
// no longer: Wk1 THU lunch, lunch_slots.platextras a list of two (the same in menu_overlay.json): Vegan Chili
// (vegan-chili, ticks Beans, Nightshades, Spicy, no label mark) and Toppings (typed, no recipe, no ticks, not declared,
// labelUnchecked), both inName false with no line version; words "Chili Cheese Hot Dog, Seasonal Side" / "Vegan Chili
// Cheese Hotdog, Seasonal Side" / halal "Halal Beef Hot Dog", lunch_mainItem "Chili Cheese Hot Dog", lunch_sides
// "Seasonal Side", boxes main, mainalt, veganalt and xtra typed with those words; meal ticks Beans, Beef, Dairy, Gluten,
// Nightshades, Pork, Processed Meat, Spicy, halal-certified false; routing sections Gluten Free, Halal, Regular, Soft
// Meals, Vegan / Vegetarian (publication 78: Vegan 12, Halal 57, Gluten Free 3, Soft 2, Regular 93). Moved there: F4-1's
// list shape, words and box fields, all of F4-2, F4-3's full tick set, F4-4's section names.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { servedSlots, byWords, byRecipeId, whileServed, plateWarnings, plateOf, where, MEAL_MARKS } from './helpers/served_dish.mjs';
import { datedMealOnSlot } from './helpers/live_data.mjs';

const json = (f) => JSON.parse(fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'));
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const menu = json('menu_current.json').menu, routing = json('routing_by_meal.json').routing;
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
// The label rule (plan §2, P2-c): a dish confirmed as "label not checked" keeps the mark, or has an answer (declared, or a
// link to a recipe whose label is checked on DOOR's built-in list).
const norm = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().toLowerCase();
const RECIPES = (() => { const s = html.indexOf('const DOOR_RECIPE_DATA_FALLBACK = '); return vm.runInNewContext(html.slice(s, html.indexOf('\n', s)) + ';DOOR_RECIPE_DATA_FALLBACK'); })();
const checkedRecipe = (it) => RECIPES.some((r) => ((it.recipeId && r.recipeId === it.recipeId) || (it.recipeName && norm(r.recipeName) === norm(it.recipeName)))
  && Array.isArray(r.allergens) && !r.labelUnchecked);
const keptOrAnswered = (it) => it.labelUnchecked === true || it.declared === true || checkedRecipe(it);
const chili = () => servedSlots(menu, byRecipeId('vegan-chili')).filter((h) => h.box === 'platextras');
const toppings = () => servedSlots(menu, byWords('Toppings')).filter((h) => h.box === 'platextras' && /\bhot ?dog/i.test(h.meal[h.period] || ''));

test('F4-1 the Vegan Chili on the plate, wherever served, warns Beans, Nightshades and Spicy on every plate that gets it; Toppings keeps its label mark or an answer', (t) => {
  whileServed(t, 'Vegan Chili (Also on the plate)', chili(), (h) => assertWarned(pw, h, ['hasBeans', 'hasNightshades', 'isSpicy'], 'Vegan Chili'));
  whileServed(t, 'Toppings (Also on the plate)', toppings(),
    (h) => assert.ok(keptOrAnswered(h.item), 'Toppings at ' + where(h) + ' lost its label-not-checked mark with no answer'));
});

test('F4-3 the chili cheese dog, wherever served, keeps Gluten from its bun; a pork meal is never halal-certified', (t) => {
  whileServed(t, 'Chili Cheese Hot Dog', servedSlots(menu, byWords('Chili Cheese Hot Dog')).filter((h) => plateOf(h) === 'regular'),
    (h) => assertWarned(pw, h, ['hasGluten'], 'Chili Cheese Hot Dog'));
  for (const w of Object.keys(menu)) for (const d of Object.keys(menu[w])) for (const p of ['breakfast', 'lunch', 'dinner']) {
    const f = menu[w][d][p + '_flags'] || {};
    if (f.hasPork === true) assert.notEqual(f.halalCertifiedMeat, true, 'Wk' + w + ' ' + d + ' ' + p + ' is a pork meal marked halal-certified');
  }
});

test('F4-4 routing: an Also-on-the-plate item is not a dish of its own, and every count is a whole number', (t) => {
  whileServed(t, 'the chili dog plate items', [...chili(), ...toppings()], (h) => {
    const dated = datedMealOnSlot(h.week, h.day, h.period);
    if (dated) { t.diagnostic(where(h) + ' not checked: ' + dated + ' replaces it in the routing file'); return; }
    const r = routing[h.week][h.day][h.period];
    const words = norm(h.item.displayText || h.item.manual || h.item.recipeName);
    const lines = ['', '_veg', '_halal'].flatMap((s) => String(h.meal[h.period + s] || '').split(/\s*,\s*/)).map(norm);
    if (!lines.includes(words)) assert.ok(!Object.keys(r._components || {}).some((k) => norm(k) === words), where(h) + ': ' + words + ' is not a component');
    assert.ok(Object.entries(r).filter(([k]) => !k.startsWith('_')).every(([, n]) => Number.isInteger(n) && n >= 0), where(h));
  });
});
