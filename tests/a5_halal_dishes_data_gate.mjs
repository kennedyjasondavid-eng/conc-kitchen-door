// tests/a5_halal_dishes_data_gate.mjs — 2026-11-29 (publication 64; HOUSE walkthrough fix plan §3 A5, the data part).
// The five halal plates named only in words get their dish in the halal box (Jason, 2026-11-29: "follow leans"):
//   Wk1 FRI dinner   Halal Chicken Adobo     → CODEX Halal Chicken Adobo (Adobo Marinade & Sauce), the adobo split edition
//   Wk2 TUE dinner   Chicken Vindaloo        → CODEX Vindaloo Sauce (the chicken adds no allergen)
//   Wk4 SUN lunch    Halal chicken Souvlaki  → CODEX Chicken Souvlaki
//   Wk3 MON lunch    Pulled Chicken Sandwich → typed, Gluten (the bun); salt, granulated garlic and onion, pepper, smoked
//   Wk2 THU dinner   Halal beef sausages     → typed, Beef and Processed Meat, label not checked (red line until read)
//
// 2026-12-04 (docs/DOOR_LIVE_MENU_TESTS_PLAN_2026-12-04.md M2; Jason: "Follow lean"): a check on the live menu protects a
// dish, not a day. Each dish is found wherever it is served now (tests/helpers/served_dish.mjs) and its confirmed
// allergens are checked on the plate that serves it (the halal plate CONTAINS for a halal box, through DOOR's own
// plating code). A dish no longer served is reported and the test passes (ruling C1b).
//
// Recorded 2026-12-04 from publication 2026-12-04T14:18:08.992Z (menu_current.json _meta.exported), no longer
// re-checked (A5D-1 to A5D-4 asserted these):
//   Wk1 FRI dinner mainalt: recipeName "Halal Chicken Adobo (Adobo Marinade & Sauce)", recipeId
//     halal-chicken-adobo-adobo-marinade-and-sauce, displayText "Halal Chicken Adobo", flags on hasCoconut hasCorn
//     hasSoy hasSulphites hasTreeNuts; dinner_halal / dinner_mainAlt "Halal Chicken Adobo"; meal hasPork, hasChicken.
//   Wk2 TUE dinner mainalt: recipeName "Vindaloo Sauce", recipeId vindaloo-sauce, displayText "Chicken Vindaloo", flags on
//     hasMustard hasNightshades isSpicy; meal hasPork.
//   Wk4 SUN lunch mainalt: recipeName "Chicken Souvlaki" (recipeId chicken-souvlaki), displayText "Halal chicken
//     Souvlaki", flags on hasSulphites.
//   Wk3 MON lunch mainalt: manual "Pulled Chicken Sandwich", flags hasGluten only, declared true, no labelUnchecked; the
//     regular line "Pulled Pork Sandwich, Creamy Coleslaw"; meal hasPork.
//   Wk2 THU dinner mainalt: manual "Halal beef sausages", flags hasBeef hasProcessedMeat, labelUnchecked true, not
//     declared; the regular line "Sausages, Roasted Potatoes, Gravy, Peas & Carrots"; meal hasPork and hasBeef.
//   menu_overlay.json held the same boxes on those days. The exact words, full tick sets, recipe links, which day each
//   meal is on, and the meal gaining only the halal dish meat moved here.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { servedSlots, byWords, byDish, whileServed, plateWarnings, warns, where, plateOf } from './helpers/served_dish.mjs';

const menu = JSON.parse(fs.readFileSync(new URL('../menu_current.json', import.meta.url), 'utf8')).menu;
const pw = plateWarnings(menu);
// The recipes whose label is checked: DOOR's built-in list, and CODEX's feed when its repository sits beside DOOR.
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/\r\n?/g, '\n');
const fbStart = html.indexOf('const DOOR_RECIPE_DATA_FALLBACK = ');
const fallback = new Function(html.slice(fbStart, html.indexOf('\n', fbStart)) + ';return DOOR_RECIPE_DATA_FALLBACK;')();
const sibling = new URL('../../conc-recipe-hub/DOOR_RECIPE_DATA.json', import.meta.url);
const recipes = fallback.concat(fs.existsSync(sibling) ? JSON.parse(fs.readFileSync(sibling, 'utf8')) : []);
const labelChecked = (item) => {
  const rs = recipes.filter((r) => (item.recipeId && r.recipeId === item.recipeId) || (item.recipeName && String(r.recipeName).toLowerCase() === String(item.recipeName).toLowerCase()));
  return rs.length > 0 && rs.every((r) => Array.isArray(r.allergens) && r.labelUnchecked !== true);
};
const PERIODS = ['breakfast', 'lunch', 'dinner'];
const meals = (periods) => {
  const out = [];
  for (const [wk, days] of Object.entries(menu)) for (const [day, d] of Object.entries(days || {})) for (const p of periods) {
    if (d && (d[p] || d[p + '_flags'])) out.push({ wk, day, p, d, f: d[p + '_flags'] || {} });
  }
  return out;
};
// A flag DOOR prints no word for on the vegan and halal CONTAINS (hasChicken, hasTurkey) cannot be read there: skipped.
function checkPlate(t, hit, flags) {
  for (const flag of flags) {
    if (plateOf(hit) !== 'regular' && !pw.word(flag)) continue;
    assert.ok(warns(pw, hit, flag), where(hit) + ' no longer warns ' + flag);
  }
}

const LINKED = [
  ['Halal Chicken Adobo', { recipeId: 'halal-chicken-adobo-adobo-marinade-and-sauce' }, ['hasCoconut', 'hasCorn', 'hasSoy', 'hasSulphites', 'hasTreeNuts']],
  ['Vindaloo Sauce', { recipeId: 'vindaloo-sauce' }, ['hasMustard', 'hasNightshades', 'isSpicy']],
  ['Chicken Souvlaki', { recipeId: 'chicken-souvlaki', words: 'Chicken Souvlaki' }, ['hasSulphites']],
];

test('A5D-1 the three linked halal dishes: wherever served, their plate warns of the recipe allergens', (t) => {
  for (const [label, dish, flags] of LINKED) {
    whileServed(t, label, servedSlots(menu, byDish(dish)), (h) => checkPlate(t, h, flags));
  }
});
test('A5D-2 the typed Pulled Chicken Sandwich: wherever served, its plate warns of Gluten (the bun)', (t) => {
  whileServed(t, 'Pulled Chicken Sandwich', servedSlots(menu, byWords('Pulled Chicken Sandwich')), (h) => checkPlate(t, h, ['hasGluten']));
});
test('A5D-3 the typed Halal beef sausages: while served, label not checked or answered', (t) => {
  // Its plate reads "not recorded" while the label is unread, so its ticks are not plate-checked here.
  whileServed(t, 'Halal beef sausages', servedSlots(menu, byWords('Halal beef sausages')), (h) => {
    const answered = h.item.declared === true || labelChecked(h.item);
    assert.ok(h.item.labelUnchecked === true || answered, where(h) + ': lost its label-not-checked mark with no answer');
  });
});
test('A5D-4 on every meal: a pork meal is never halal-certified', () => {
  for (const { wk, day, p, f } of meals(PERIODS)) {
    if (f.hasPork !== true) continue;
    assert.notEqual(f.halalCertifiedMeat, true, 'Wk' + wk + ' ' + day + ' ' + p + ' is a pork meal marked halal-certified');
  }
});
test('A5D-5 on every lunch and dinner: a meal that names a halal dish is never halal-certified', () => {
  // A halal dish (its own halal box, or halal line words) means the regular meat is not halal; the mark would merge the
  // halal plate into the regular one (review P1-a, docs/DOOR_LIVE_MENU_TESTS_PLAN_2026-12-04.md §3 M2).
  for (const { wk, day, p, d, f } of meals(['lunch', 'dinner'])) {
    const slots = d[p + '_slots'] || {};
    const names = !!slots.mainalt || !!String(d[p + '_halal'] || '').trim() || !!String(d[p + '_mainAlt'] || '').trim();
    if (!names) continue;
    assert.notEqual(f.halalCertifiedMeat, true, 'Wk' + wk + ' ' + day + ' ' + p + ' names a halal dish and is marked halal-certified');
  }
});
