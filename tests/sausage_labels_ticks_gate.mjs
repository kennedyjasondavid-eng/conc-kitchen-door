// tests/sausage_labels_ticks_gate.mjs — 2026-11-20 (publication 46). Jason read the two meat sausage labels in Wk2 SUN
// dinner's pasta (CODEX #396): the pork sausage (corn syrup solids; lemon juice solids) and the halal turkey sausage
// (modified corn starch, corn syrup solids). The meal gains Corn and Sulphites, add only. Review fold: Beans too, from the
// bean puree in the greens base all three versions share (CODEX lists Beans on the pot; C4, saved ticks follow CODEX).
// 2026-12-04 (docs/DOOR_LIVE_MENU_TESTS_PLAN_2026-12-04.md M2, Jason: "Follow lean"): this protects the dishes, not the
// day. Each is found wherever it is served now; a dish no longer served is reported and checked no further (C1b).
// Recorded 2026-12-04 from publication 46 (as still published in menu_current.json of 2026-12-04T14:18:08Z), checked
// no longer: the pasta was Wk2 SUN dinner, words "Sausage and Vegetable Pasta", vegan line "Vegan Sausage and Vegetable
// Pasta, Pasta"; the meal ticks Gluten, Sulphites, Pork, Carb-swap, Processed Meat, Corn, Beans; the main box (typed)
// carried Corn, Sulphites and Beans with the meal ticks; the halal box "Halal Turkey Sausage" ticked Gluten, Turkey,
// Processed Meat, Corn, Beans; menu_overlay.json carried hasCorn; the kept original (dinner_original) was the meal before
// this change, without Corn. Moved there: SL-1's box and overlay checks, SL-2's words and Carb-swap, all of SL-3.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { servedSlots, byWords, whileServed, plateWarnings, plateOf, where, MEAL_MARKS } from './helpers/served_dish.mjs';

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

test('SL-1 the pork sausage pasta, wherever served, warns Corn, Sulphites and Beans on its plate', (t) => {
  whileServed(t, 'Sausage and Vegetable Pasta', servedSlots(menu, byWords('Sausage and Vegetable Pasta')).filter((h) => plateOf(h) === 'regular'),
    (h) => assertWarned(pw, h, ['hasCorn', 'hasSulphites', 'hasBeans'], 'the pork sausage pasta'));
});
test('SL-1b the halal turkey sausage, wherever served, warns Corn (its label) and Beans (the shared base) on the halal plate', (t) => {
  whileServed(t, 'Halal Turkey Sausage', servedSlots(menu, byWords('Halal Turkey Sausage')),
    (h) => assertWarned(pw, h, ['hasCorn', 'hasBeans'], 'the halal turkey sausage'));
});
test('SL-2 add only: the pasta keeps the families it had (Gluten, Pork, Processed Meat)', (t) => {
  whileServed(t, 'Sausage and Vegetable Pasta', servedSlots(menu, byWords('Sausage and Vegetable Pasta')).filter((h) => plateOf(h) === 'regular'),
    (h) => assertWarned(pw, h, ['hasGluten', 'hasPork', 'hasProcessedMeat'], 'the pork sausage pasta'));
});
