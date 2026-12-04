// Four vegan dishes link CODEX's own vegan records instead of the shared pot (CODEX #392, edition 2026-11-20-vegan-pots;
// Jason 2026-11-19 "Follow lean" on the U1 walkthrough call: the pot links stay until CODEX gives each pot its own vegan
// record). Publication 42.
// 2026-12-04 (docs/DOOR_LIVE_MENU_TESTS_PLAN_2026-12-04.md M2, Jason: "Follow lean"): this protects the dishes, not the
// days. Each vegan record is found by its recipe ID wherever it is served now, and its plate must warn the families
// confirmed for it; a dish no longer served is reported and checked no further (C1b). VR-2 holds on any menu.
// Recorded 2026-12-04 from publication 42 (as still published in menu_current.json of 2026-12-04T14:18:08Z), checked
// no longer: the four were each a dinner veganalt: Wk1 FRI tofu-adobo-adobo-marinade-and-sauce "Tofu Adobo (Adobo
// Marinade & Sauce)" showing "Vegetarian Adobo"; Wk2 SUN vegan-sausage-and-greens-pasta-sauce "Vegan Sausage and Greens
// Pasta Sauce" showing "Vegan Sausage and Vegetable Pasta"; Wk2 MON vegan-african-peanut-stew "Vegan African Peanut
// Stew" showing "Vegetarian Peanut Stew"; Wk2 FRI vegan-arroz-con-pollo "Vegan Arroz con Pollo" showing the same; each
// vegan line began with those words. Box ticks: Wk2 SUN Soy false, Sulphites, Nightshades, Beans (the label Jason read);
// Wk1 FRI Coconut, Corn, Soy, Sulphites, Tree Nuts; Wk2 MON Beans, Coconut, Nightshades, Peanuts, Sulphites, Tree Nuts,
// Spicy; Wk2 FRI Corn, Gluten, Soy. menu_overlay.json carried the same four links, words and Wk2 SUN ticks. Moved
// there: all of VR-1 and VR-5, VR-3's no-Soy, the exact tick sets of VR-3 and VR-4 (now "at least", on the plate).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { servedSlots, byRecipeId, whileServed, plateWarnings, plateOf, where, MEAL_MARKS } from './helpers/served_dish.mjs';

const menu = JSON.parse(fs.readFileSync(new URL('../menu_current.json', import.meta.url), 'utf8')).menu;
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
const checkRecord = (t, id, flags) => whileServed(t, id, servedSlots(menu, byRecipeId(id)), (h) => assertWarned(pw, h, flags, id));

test('VR-2 no vegan slot still links a shared pot', () => {
  const pots = ['adobo-pork-chicken-tofu-adobo-marinade-and-sauce', 'sausage-and-greens-pasta-sauce-pork-halal-chicken-vegan',
    'african-peanut-chicken-stew', 'arroz-con-pollo-regular-vegan'];
  for (const w of Object.keys(menu)) for (const d of Object.keys(menu[w])) for (const p of ['breakfast', 'lunch', 'dinner']) {
    const v = ((menu[w][d][p + '_slots'] || {}).veganalt) || {};
    assert.ok(!pots.includes(v.recipeId), 'Wk' + w + ' ' + d + ' ' + p + ' vegan dish links ' + v.recipeId);
  }
});
test('VR-3 the vegan sausage pasta sauce, wherever served, warns the label Jason read (Sulphites, Nightshades) and Beans', (t) => {
  checkRecord(t, 'vegan-sausage-and-greens-pasta-sauce', ['hasSulphites', 'hasNightshades', 'hasBeans']);
});
test('VR-4 the other three, wherever served, warn the families they had (the same as the pot)', (t) => {
  checkRecord(t, 'tofu-adobo-adobo-marinade-and-sauce', ['hasCoconut', 'hasCorn', 'hasSoy', 'hasSulphites', 'hasTreeNuts']);
  checkRecord(t, 'vegan-african-peanut-stew', ['hasBeans', 'hasCoconut', 'hasNightshades', 'hasPeanuts', 'hasSulphites', 'hasTreeNuts', 'isSpicy']);
  checkRecord(t, 'vegan-arroz-con-pollo', ['hasCorn', 'hasGluten', 'hasSoy']);
});
