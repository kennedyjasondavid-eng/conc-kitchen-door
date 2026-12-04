// tests/veg_chili_mushroom_gate.mjs — 2026-11-25 (publication 60). Wk2 FRI lunch's vegan dish, Vegetarian Chili, is the
// Beef Chili pot's vegan batch: the base set aside before the beef, with the house Vegan Meat Replacement. CODEX's Beef
// Chili record (conc-recipe-hub #418, edition 2026-11-25-beef-chili) lists Mushroom for that replacement's button mushrooms
// (Jason, 2026-11-25: "Add Beans + Mushroom"; every other CODEX dish made with it lists Mushroom too). DOOR's vegan box had
// its six other ticks from the recipe card (Oct 30) but not Mushroom (Jason, 2026-11-25: "Yes, tick Mushroom").
// 2026-12-04 (docs/DOOR_LIVE_MENU_TESTS_PLAN_2026-12-04.md M2, Jason: "Follow lean"): this protects the dish, not the
// day. Vegetarian Chili is found wherever it is served now and its plate must warn every confirmed family; a dish no
// longer served is reported and checked no further (C1b).
// Recorded 2026-12-04 from publication 60 (as still published in menu_current.json of 2026-12-04T14:18:08Z), checked
// no longer: Wk2 FRI lunch, veganalt typed "Vegetarian Chili" ticking Beans, Corn, Gluten, Mushroom, Nightshades,
// Sulphites, Spicy (the same in menu_overlay.json); the meal ticks and the Beef Chili box carried no Mushroom; words
// "Beef Chili, Cornbread, Sautéed Cabbage" / "Vegetarian Chili, Vegan Cornbread, Sautéed Cabbage (no butter)"; the kept
// original (lunch_original) was the meal before the Oct 30 change. Moved there: VC-1's box and overlay checks, all of
// VC-2 and VC-3.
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

test('VC-1 Vegetarian Chili, wherever served, warns Mushroom and its six other families on its plate', (t) => {
  whileServed(t, 'Vegetarian Chili', servedSlots(menu, byWords('Vegetarian Chili')),
    (h) => assertWarned(pw, h, ['hasMushroom', 'hasBeans', 'hasCorn', 'hasGluten', 'hasNightshades', 'hasSulphites', 'isSpicy'], 'Vegetarian Chili'));
});
