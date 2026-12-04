// tests/wk4_sun_pasta_gate.mjs — 2026-11-30 (Jason, on Wk4 SUN dinner's White Chilli: "Pasta is a seperate cook that
// serves both, sauce is bagged, heated and mixed with cooked hot pasta"; HOUSE plate final-state plan §5 F6). The pasta
// goes on DOOR's plate as an "Also on the plate" item (platextras), typed "Pasta" (no CODEX recipe; EXPO plans it by its
// own exact recipe name, conc-kitchen-expo #706), Gluten ticked, kept out of the menu words (inName false), with no line
// version, so the regular and vegan plates both get it. Made through Edit Menu and one publish (W6 method). Authored red
// on main 388bf1b.
// 2026-12-04 (docs/DOOR_LIVE_MENU_TESTS_PLAN_2026-12-04.md M2, Jason: "Follow lean"): this protects the dish, not the
// day. "Pasta" is a generic word (Wk3 SUN dinner has a Pasta starch too), so the dish is the Pasta in Also on the plate
// of a meal whose line names the White Chilli; it is found wherever that is served now, and a dish no longer served is
// reported and checked no further (C1b).
// Recorded 2026-12-04 from publication 77 (as still published in menu_current.json of 2026-12-04T14:18:08Z), checked
// no longer: Wk4 SUN dinner, dinner_slots.platextras one item (the same in menu_overlay.json): manual "Pasta", no recipe,
// inName false, ticks Gluten only, no line version (declared: true since a later save); words "White Chilli Chicken
// Pasta Casserole, Broccoli" / "Vegan White Chilli Pasta Casserole, Broccoli"; meal tick Gluten; routing (2026-12-04
// list) Vegan 9, Gluten Free 4, Diabetic 16, Regular 134, no "Pasta" component. Moved there: P-1's box fields, P-2's
// words; P-3 now checks the routing relation wherever the pasta is served.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { servedSlots, byWords, whileServed, plateWarnings, plateOf, where, MEAL_MARKS } from './helpers/served_dish.mjs';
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
const pasta = () => servedSlots(menu, byWords('Pasta')).filter((h) => h.box === 'platextras' && /\bwhite chill?i\b/i.test(h.meal[h.period] || ''));

test('P-1 the pasta on the White Chilli plate, wherever served, warns Gluten on every plate that gets it (regular and vegan)', (t) => {
  whileServed(t, 'Pasta (Also on the plate, White Chilli)', pasta(), (h) => {
    assert.ok(platesServed(pw, h).includes('vegan'), where(h) + ': the vegan plate gets the pasta too');
    assertWarned(pw, h, ['hasGluten'], 'Pasta');
  });
});

test('P-3 routing: the pasta is part of the plate, not a dish of its own, and every count is a whole number', (t) => {
  whileServed(t, 'Pasta (Also on the plate, White Chilli)', pasta(), (h) => {
    const dated = datedMealOnSlot(h.week, h.day, h.period);
    if (dated) { t.diagnostic(where(h) + ' not checked: ' + dated + ' replaces it in the routing file'); return; }
    const r = routing[h.week][h.day][h.period];
    const lines = ['', '_veg', '_halal'].flatMap((s) => String(h.meal[h.period + s] || '').split(/\s*,\s*/)).map(norm);
    if (!lines.includes('pasta')) assert.ok(!Object.keys(r._components || {}).some((k) => norm(k) === 'pasta'), where(h) + ': Pasta is not a component');
    const sections = Object.entries(r).filter(([k]) => !k.startsWith('_'));
    assert.ok(sections.every(([, n]) => Number.isInteger(n) && n >= 0), where(h));
    assert.ok((r.Regular || 0) > 0, where(h) + ': the regular plate is served');
  });
});
