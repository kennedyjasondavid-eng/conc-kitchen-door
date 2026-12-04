// Edit Menu redesign U1 (D9, Jason 2026-11-19: "Follow lean on D9"): the combined dish boxes are split, the vegan plate
// does not get the tzatziki (Jason: "Follow lean"), and Turmeric is spelled right, as published (publication 39).
// 2026-12-04 (docs/DOOR_LIVE_MENU_TESTS_PLAN_2026-12-04.md M2, Jason: "Follow lean"): this protects the dishes, not the
// days. Each dish is found wherever it is served now; a dish no longer served is reported and checked no further (C1b).
// Recorded 2026-12-04 from publication 39 (as still published in menu_current.json of 2026-12-04T14:18:08Z), checked
// no longer: the main and veganalt boxes of Wk1 FRI dinner, Wk4 SUN lunch, Wk4 MON lunch and Wk4 SAT lunch each held one
// dish (no "&" or ","); Wk4 SUN lunch vegan line "Black bean patty, Naan, Steamed Carrots", its Tzatziki in xtra with
// lines.vegan {mode: none}, ticking Dairy and Sulphites, the main box keeping Dairy; Wk4 SAT lunch vegextras displayText
// "Turmeric Quinoa"; Wk4 MON lunch vegan line "Falafel Sandwich, Fruit and Chips, Sub Bun"; regular lines "Pork Adobo,
// Rice, Garlic Green Bean" (Wk1 FRI dinner, main box Pork), "Pork Souvlaki, Naan, Steamed Carrots, Tzatziki", "Chicken
// Ranch Salad Sandwich, Fruit and Chips", "Lime-Spiced Chicken Legs, Garlic Bread, Steamed Broccoli"; routing Wk4 SUN
// lunch (2026-12-04 list): Tzatziki 147 = Naan 156 - Vegan 9. Moved there: all of U1-1 and U1-4, U1-2's words, U1-3's two
// pinned fields (the falafel line's double space, fixed then, is not a menu-wide rule: Wk2 SUN lunch reads "Chips,
// Fruit" with two spaces), U1-5's box ticks; U1-6 now checks the tzatziki relation wherever it is served.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { servedSlots, byWords, whileServed, plateWarnings, plateOf, where, MEAL_MARKS } from './helpers/served_dish.mjs';
import { datedMealOnSlot } from './helpers/live_data.mjs';

const json = (f) => JSON.parse(fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'));
const menu = json('menu_current.json').menu;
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
const pieces = (s) => String(s || '').split(/\s*[,&]\s*/).map((x) => x.trim().toLowerCase()).filter(Boolean);
const tzatziki = () => servedSlots(menu, byWords('Tzatziki')).filter((h) => !h.line);

test('U1-2 wherever the tzatziki is served, the vegan plate does not get it; the plates that do get it warn Dairy and Sulphites', (t) => {
  whileServed(t, 'Tzatziki', tzatziki(), (h) => {
    if (h.box !== 'veganalt' && h.box !== 'vegextras') {
      assert.deepEqual(h.item.lines && h.item.lines.vegan, { mode: 'none' }, where(h) + ': the vegan line goes without the tzatziki');
    }
    assert.ok(!pieces(h.meal[h.period + '_veg']).includes('tzatziki'), where(h) + ': the vegan line words do not name it');
    assertWarned(pw, h, ['hasDairy', 'hasSulphites'], 'Tzatziki');
  });
});
test('U1-3 no menu words say Tumeric', () => {
  // Review fold: the whole published menu is scanned, skipping only a linked recipe's record name.
  const scan = JSON.stringify(menu, (k, v) => (k === 'recipeName' ? undefined : v));
  assert.ok(!scan.includes('Tumeric'), 'no menu words say Tumeric');
});
test('U1-5 the split kept the safety ticks: the pork adobo and the pork souvlaki, wherever served, still warn their families', (t) => {
  whileServed(t, 'Pork Adobo', servedSlots(menu, byWords('Pork Adobo')).filter((h) => plateOf(h) === 'regular'),
    (h) => assertWarned(pw, h, ['hasPork', 'hasSoy', 'hasTreeNuts', 'hasCoconut'], 'Pork Adobo'));
  whileServed(t, 'Pork Souvlaki', servedSlots(menu, byWords('Pork Souvlaki')).filter((h) => plateOf(h) === 'regular'),
    (h) => assertWarned(pw, h, ['hasPork', 'hasDairy', 'hasGluten', 'hasSulphites'], 'Pork Souvlaki'));
});
test('U1-6 routing: wherever the tzatziki is served, every resident has a plate and the vegan plate is not counted for it', (t) => {
  const r = json('routing_by_meal.json').routing;
  whileServed(t, 'Tzatziki', tzatziki(), (h) => {
    const dated = datedMealOnSlot(h.week, h.day, h.period);
    if (dated) { t.diagnostic(where(h) + ' not checked: ' + dated + ' replaces it in the routing file'); return; }
    const m = r[h.week][h.day][h.period];
    const sections = Object.entries(m).filter(([k, v]) => !k.startsWith('_') && typeof v === 'number');
    const total = sections.reduce((a, [, v]) => a + v, 0);
    assert.ok(total > 0, where(h) + ': every resident still has a plate');
    const words = h.item.displayText || h.item.manual || h.item.recipeName;
    const n = m._components[words];
    assert.ok(Number.isInteger(n) && n > 0, where(h) + ': the plates name ' + words);
    assert.ok(n <= total - (m['Vegan / Vegetarian'] || 0), where(h) + ': ' + words + ' ' + n + ' leaves out the vegan plate');
  });
});
