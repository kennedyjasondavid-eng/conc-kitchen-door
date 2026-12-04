// The five typed side boxes U1 left are answered (Jason 2026-11-19: "Follow leans, you make them; buns have no soy or
// sesame"), as published (publication 40), through DOOR's own meal view and Save.
// 2026-12-04 (docs/DOOR_LIVE_MENU_TESTS_PLAN_2026-12-04.md M2, Jason: "Follow lean"): this protects the dishes, not the
// days. Each is found wherever it is served now; a dish no longer served is reported and checked no further (C1b). An
// answer is part of what was confirmed: "Nothing to declare" (declared: true) on a dish with no ticks is an answer, so a
// served dish that loses every answer (no declared mark, no tick, no recipe link) fails like a lost warning.
// Recorded 2026-12-04 from publication 40 (as still published in menu_current.json of 2026-12-04T14:18:08Z), checked
// no longer: Wk1 FRI dinner vegside linked Garlic Green Beans (garlic-green-beans), showing "Garlic Green Bean", box tick
// Beans, meal tick Beans; Wk4 SUN lunch vegside "Steamed Carrots" and Wk4 MON lunch xtra "Fruit and Chips" typed, no
// ticks, declared: true; Wk4 MON lunch vegextras "Sub Bun" typed, Gluten only (no Soy, no Sesame: the bun label); Wk4 SAT
// lunch vegextras linked tumeric-quinoa, recipeName "Turmeric Quinoa" (CODEX renamed the record, publication 45),
// displayText "Turmeric Quinoa". Moved there: U1A-1's link and words, U1A-3's no-Soy/no-Sesame, U1A-4's id and words.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { servedSlots, byWords, byRecipeId, whileServed, plateWarnings, plateOf, where, MEAL_MARKS } from './helpers/served_dish.mjs';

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
const ticks = (it) => Object.keys(it.flags || {}).filter((k) => it.flags[k] === true);
const answered = (it) => it.declared === true || ticks(it).length > 0 || !!it.recipeId;

test('U1A-1 the Library Garlic Green Beans, wherever served, warn Beans on every plate that gets them', (t) => {
  whileServed(t, 'Garlic Green Beans', servedSlots(menu, byRecipeId('garlic-green-beans')),
    (h) => assertWarned(pw, h, ['hasBeans'], 'Garlic Green Beans'));
});
test('U1A-2 carrots and fruit and chips, wherever served, keep their answer (Nothing to declare, or ticks)', (t) => {
  for (const [words, box] of [['Steamed Carrots', 'vegside'], ['Fruit and Chips', 'xtra']]) {
    whileServed(t, words, servedSlots(menu, byWords(words)).filter((h) => h.box === box),
      (h) => assert.ok(answered(h.item), words + ' at ' + where(h) + ' lost its answer'));
  }
});
test('U1A-3 the sub bun, wherever served, warns Gluten on its plate', (t) => {
  whileServed(t, 'Sub Bun', servedSlots(menu, byWords('Sub Bun')), (h) => assertWarned(pw, h, ['hasGluten'], 'Sub Bun'));
});
test('U1A-4 the turmeric quinoa, wherever served, keeps an answer (its recipe link, Nothing to declare, or ticks)', (t) => {
  const hits = servedSlots(menu, (it) => byRecipeId('tumeric-quinoa')(it) || byWords('Turmeric Quinoa')(it));
  whileServed(t, 'Turmeric Quinoa', hits, (h) => assert.ok(answered(h.item), 'Turmeric Quinoa at ' + where(h) + ' lost its answer'));
});
