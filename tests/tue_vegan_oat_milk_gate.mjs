// The Tuesday vegan breakfast names oat milk (Jason, 2026-11-20: "yes, make the Tuesday vegan breakfast oat milk"),
// written as Edit Menu's writer writes a permanent change, without its box rebuild, and one publish through DOOR's
// publisher (publication 43). Re-pinned 2026-11-29 (Jason's import of Rex's Week 2 sheet, DOOR's publish of 21:01Z):
// Wk2's breakfasts rotated, so Wk2's cereal breakfast (and its oat milk) moved whole to Wednesday.
// 2026-12-04 (docs/DOOR_LIVE_MENU_TESTS_PLAN_2026-12-04.md M2, Jason: "Follow lean"): this protects the dish, not the
// day. Breakfasts have no dish boxes, so the rule is read from the words: wherever a breakfast's regular line serves
// cereal and milk, its vegan line names oat milk. A dish no longer served is reported and checked no further (C1b).
// Recorded 2026-12-04 from publication 43 and DOOR's publish of 2026-11-29T21:01Z (as still published in
// menu_current.json of 2026-12-04T14:18:08Z), checked no longer: the cereal breakfast was Wk1, Wk3 and Wk4 TUESDAY and
// Wk2 WEDNESDAY, "Cereal and milk, fruit" / "Cereal and oat milk, fruit", gluten-free plate "Chex cereal with milk (soy
// milk where noted), whole fruit"; on the weeks still on Tuesday no soft plate was set and none marked "not needed", and
// every field but _veg equalled the kept original; menu_overlay.json kept TUESDAY breakfast_original in all four weeks,
// its _veg "Cereal and milk, fruit"; Wk2's moved breakfast kept its original's words, gluten-free plate and allergen
// ticks (Carb-swap aside), and Wk2 THURSDAY (Vegetarian Frittata) kept a gluten-free plate with no pork ("Vegetable
// frittata, GF bread, yoghurt, fresh fruit"); routing (2026-12-04 list) Wk1/3/4 TUE Vegan 11, Regular 144, Cereal and
// oat milk 11, Cereal and milk 144; Wk2 WED Vegan 11, Regular 148, 11 / 148. Moved there: TO-1's day names, all of TO-2,
// TO-3 and TO-6, TO-7's kept-original comparisons; TO-4 is now a relation.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { whileServed } from './helpers/served_dish.mjs';
import { datedMealOnSlot } from './helpers/live_data.mjs';

const json = (f) => JSON.parse(fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'));
const menu = json('menu_current.json').menu;
const routing = json('routing_by_meal.json').routing;
const norm = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().toLowerCase();

// Every breakfast whose regular line matches re, as hits whileServed can name.
function breakfasts(re, weeks = Object.keys(menu)) {
  const hits = [];
  for (const week of weeks) for (const [day, meal] of Object.entries(menu[week] || {})) {
    if (meal && re.test(meal.breakfast || '')) hits.push({ week, day, period: 'breakfast', box: 'line', index: 0, line: null, item: {}, meal });
  }
  return hits;
}
const CEREAL = /^cereal and milk\b/i;

test('TO-1 wherever a breakfast serves cereal and milk, its vegan line names oat milk', (t) => {
  whileServed(t, 'the cereal breakfast', breakfasts(CEREAL), (h) => {
    assert.match(h.meal.breakfast_veg || '', /\boat ?milk\b/i, 'Wk' + h.week + ' ' + h.day + ' breakfast: the vegan line names oat milk');
  });
});

test('TO-4 the routing file splits the cereal: the vegan plate gets the oat milk, the regular plate the milk', (t) => {
  whileServed(t, 'the cereal breakfast', breakfasts(CEREAL), (h) => {
    const dated = datedMealOnSlot(h.week, h.day, h.period);
    if (dated) { t.diagnostic('Wk' + h.week + ' ' + h.day + ' breakfast not checked: ' + dated + ' replaces it in the routing file'); return; }
    const r = routing[h.week][h.day].breakfast, c = r._components || {};
    const count = (re) => Object.keys(c).filter((k) => re.test(k)).reduce((a, k) => a + c[k], 0);
    const where = 'Wk' + h.week + ' ' + h.day;
    assert.ok(count(/^cereal and oat ?milk$/i) >= (r['Vegan / Vegetarian'] || 0), where + ': the oat milk covers the vegan plate');
    assert.ok(count(/^cereal and milk$/i) >= (r.Regular || 0), where + ': the milk covers the regular plate');
  });
});

test('TO-5 an "oat milk only" breakfast note reads the vegan plate without a CHECK', (t) => {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/\r\n?/g, '\n');
  const a = html.indexOf('/* DOOR_TESTABLE_CORE_START breakfast-note */'), b = html.indexOf('/* DOOR_TESTABLE_CORE_END breakfast-note */');
  assert.ok(a >= 0 && b > a, 'the breakfast-note core');
  const ctx = vm.createContext({});
  vm.runInContext(html.slice(a, b) + '\nthis.conflict = doorBreakfastNoteConflict;', ctx);
  whileServed(t, 'the cereal breakfast', breakfasts(CEREAL), (h) => {
    assert.equal(ctx.conflict('oat milk only', h.meal.breakfast_veg), '', 'Wk' + h.week + ' ' + h.day);
    assert.match(ctx.conflict('oat milk only', h.meal.breakfast), /CHECK/, 'Wk' + h.week + ' ' + h.day + ' regular still names plain milk');
  });
});

test('TO-7 Wk2: the moved cereal breakfast keeps a gluten-free plate, and neither it nor the frittata breakfast has a pork plate', (t) => {
  whileServed(t, 'Wk2 cereal breakfast', breakfasts(CEREAL, ['2']), (h) => {
    assert.ok(norm(h.meal.breakfast_gfAlt), 'Wk2 ' + h.day + ': the cereal breakfast keeps its gluten-free plate');
    assert.ok(!/pork|sausage/i.test(h.meal.breakfast_gfAlt || ''), 'Wk2 ' + h.day + ': no pork on the gluten-free plate');
  });
  whileServed(t, 'Wk2 frittata breakfast', breakfasts(/frittata/i, ['2']), (h) => {
    assert.ok(!/pork|sausage/i.test(h.meal.breakfast_gfAlt || ''), 'Wk2 ' + h.day + ': the frittata day keeps no pork plate');
  });
});
