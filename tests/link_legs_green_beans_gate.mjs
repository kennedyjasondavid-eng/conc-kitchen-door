// tests/link_legs_green_beans_gate.mjs — 2026-11-30 (Jason, "follow lean"). EXPO's F2b (conc-kitchen-expo #704) plans a
// typed DOOR box only by its exact name, else a needs-a-plan card. Four typed boxes are linked through Edit Menu's own
// path (pick, then Save, defaults taken) and one publish (W6 method), keeping the menu's words as displayText:
//   - Wk1 THU dinner main "Spiced Roast Chicken Legs" -> CODEX Roast Chicken Legs (roast-chicken-legs);
//   - the "Green Beans" veg side on Wk1 WED, Wk2 MON and Wk3 MON dinner -> the Library's Garlic Green Beans.
// Meal ticks: each Green Beans meal gains Beans (the recipe lists it); Wk1 THU keeps every tick (the halal-certified
// meal mark re-ticked in the editor, see the receipt). Words and routing counts unchanged. Authored red on main 6d46259.
// 2026-12-04 (docs/DOOR_LIVE_DATA_TESTS_PLAN_2026-12-04.md, Jason: "follow leans"): LGB-4 pinned the routing counts of
// the day these links were published, and every later resident change turned it red. The record of publication 75
// (4203903): Wk1 THU Regular 153, Vegan 10, GF 4, legs 153; Wk1 WED Regular 152, Vegan 10, GF 4, Anaphylactic 1, Green
// Beans 162; Wk2 MON Regular 154, Vegan 10, Anaphylactic 3, Green Beans 164; Wk3 MON Regular 157, Vegan 10, Green Beans
// 167. LGB-4 now checks how each dish is served, which holds on any day's resident list.
// 2026-12-04 (docs/DOOR_LIVE_MENU_TESTS_PLAN_2026-12-04.md M2, Jason: "Follow lean"): this protects the dishes, not the
// days. The legs and the green beans are found by recipe ID wherever they are served now (LGB-4 reads that meal's
// routing); a dish no longer served is reported and checked no further (C1b).
// Recorded 2026-12-04 from publication 75 (as still published in menu_current.json of 2026-12-04T14:18:08Z), checked
// no longer: Wk1 THU dinner main recipeName "Roast Chicken Legs", recipeId roast-chicken-legs, displayText "Spiced Roast
// Chicken Legs", no manual; Wk1 WED, Wk2 MON and Wk3 MON dinner vegside recipeName "Garlic Green Beans", recipeId
// garlic-green-beans, displayText "Green Beans", no manual, box ticks Beans only (the same links in menu_overlay.json);
// words: Wk1 THU "Spiced Roast Chicken Legs, Couscous, Vegetable Cacciatore" / "Roast Tofu, Couscous, Vegetable
// Cacciatore"; Wk1 WED "Butter Chicken, Naan, Green Beans" / "Butter Chickpeas, Naan, Green Beans"; Wk2 MON "West African
// Peanut Stew, Green Beans, Rice" / "Vegetarian Peanut Stew, Green Beans, Rice"; Wk3 MON "Roast Chicken, Moroccan Rice,
// Green Beans" / "Roasted Portobello Mushrooms, Moroccan Rice, Green Beans"; meal ticks (menu and overlay): Wk1 THU
// halal-certified, Chicken, Gluten, Mushroom, Nightshades, Sulphites, Carb-swap; Wk1 WED halal-certified, Beans, Chicken,
// Coconut, Gluten, Nightshades, Tree Nuts, Carb-swap; Wk2 MON Beans, Coconut, Nightshades, Peanuts, Sulphites, Tree Nuts,
// Carb-swap, Spicy; Wk3 MON halal-certified, Beans, Chicken, Nightshades, Sulphites, Carb-swap. Moved there: LGB-1's
// links and words, all of LGB-2, LGB-3's full tick sets and meal marks.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { servedSlots, byRecipeId, whileServed, plateWarnings, plateOf, where, MEAL_MARKS } from './helpers/served_dish.mjs';
import { datedMealOnSlot } from './helpers/live_data.mjs';

const json = (f) => JSON.parse(fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'));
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
const norm = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().toLowerCase();
const legs = () => servedSlots(menu, byRecipeId('roast-chicken-legs'));
const beans = () => servedSlots(menu, byRecipeId('garlic-green-beans'));

test('LGB-1 the Roast Chicken Legs, wherever served, warn Chicken on the regular plate', (t) => {
  // Chicken prints no word on a vegan or halal CONTAINS line, so the regular plate's meal ticks are what carry it.
  whileServed(t, 'Roast Chicken Legs', legs(), (h) => assertWarned(pw, h, ['hasChicken'], 'Roast Chicken Legs'));
});

test('LGB-3 the Garlic Green Beans, wherever served, warn Beans on every plate that gets them', (t) => {
  whileServed(t, 'Garlic Green Beans', beans(), (h) => assertWarned(pw, h, ['hasBeans'], 'Garlic Green Beans'));
});

test('LGB-4 the plate still names the menu words, served as the dish is: the main to every Regular plate, a shared side to Regular and Vegan', (t) => {
  whileServed(t, 'the legs and the green beans', [...legs(), ...beans()], (h) => {
    const dated = datedMealOnSlot(h.week, h.day, h.period);
    if (dated) { t.diagnostic(where(h) + ' not checked: ' + dated + ' replaces it in the routing file'); return; }
    const r = routing[h.week][h.day][h.period];
    const shown = h.item.displayText || h.item.manual || h.item.recipeName;
    const key = Object.keys(r._components || {}).find((k) => norm(k) === norm(shown));
    const n = key ? r._components[key] : undefined;
    assert.ok(Number.isInteger(n) && n > 0, where(h) + ': the plate names ' + shown);
    const plates = platesServed(pw, h);
    const need = (plates.includes('regular') ? (r.Regular || 0) : 0) + (plates.includes('vegan') ? (r['Vegan / Vegetarian'] || 0) : 0);
    // at least: a plate that eats the main meal (modified, diabetic or bland with no dish of its own) adds to it
    assert.ok(n >= need, where(h) + ': ' + shown + ' ' + n + ' covers ' + need);
  });
});
