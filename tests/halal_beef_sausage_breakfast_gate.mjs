// The halal plate of the sausage breakfast says what it is (Jason, 2026-12-10: "Make the Wednesday halal sausage say
// halal beef sausage"). Raised by the breakfast rows b1a review: the Wk1 WED breakfast had no halal line, so the sheet
// printed "Halal Scrambled eggs & sausage, fruit & yoghurt, roll". Written as Edit Menu's writer writes a permanent
// change (only breakfast_halal set, the original kept, the change-log entry), then one publish through DOOR's publisher
// (publication 106). Receipt: docs/receipts/door_halal_beef_sausage_breakfast_2026-12-10.md.
// The same sausage breakfast is also served on other days (2026-12-10: Wk2 TUE, Wk3 THU, Wk4 THU); asked whether their
// halal sausage is halal beef sausage too, Jason answered "just leave as halal", so those keep no halal line and print
// "Halal ..." as before. Live-data rules (CLAUDE.md): this protects the dish, not the day. While the sausage breakfast
// is served, the halal beef sausage is named on one of its halal lines; a halal line that names a sausage names halal
// beef sausage and no pork; the routing file names that dish for its halal plate. A dish no longer served is reported.
// Recorded 2026-12-10 from publication 106, checked no longer: Wk1 WEDNESDAY breakfast, regular "Scrambled eggs &
// sausage, fruit & yoghurt, roll", halal "Scrambled eggs & halal beef sausage, fruit & yoghurt, roll", Halal 57 and
// _components "Scrambled eggs & halal beef sausage" 57 (was "Halal Scrambled eggs & sausage" 57).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { whileServed } from './helpers/served_dish.mjs';
import { datedMealOnSlot } from './helpers/live_data.mjs';

const json = (f) => JSON.parse(fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'));
const menu = json('menu_current.json').menu;
const routing = json('routing_by_meal.json').routing;
const SAUSAGE = /^scrambled eggs\s*(&|and)\s*sausage\b/i;

function breakfasts() {
  const hits = [];
  for (const week of Object.keys(menu)) for (const [day, meal] of Object.entries(menu[week] || {})) {
    if (meal && SAUSAGE.test(meal.breakfast || '')) hits.push({ week, day, period: 'breakfast', box: 'line', index: 0, line: null, item: {}, meal });
  }
  return hits;
}

const ownHalal = () => breakfasts().filter((h) => /sausage/i.test(h.meal.breakfast_halal || ''));

test('HBS-1 while the sausage breakfast is served, one of its halal lines names halal beef sausage', (t) => {
  const served = whileServed(t, 'the sausage breakfast', breakfasts(), () => {});
  if (!served.length) return;
  assert.ok(served.some((h) => /\bhalal beef sausages?\b/i.test(h.meal.breakfast_halal || '')), 'a sausage breakfast names halal beef sausage on its halal line');
});

test('HBS-2 a sausage breakfast halal line that names a sausage names halal beef sausage and no pork', (t) => {
  whileServed(t, 'the halal beef sausage', ownHalal(), (h) => {
    assert.match(h.meal.breakfast_halal, /\bhalal beef sausages?\b/i, 'Wk' + h.week + ' ' + h.day + ' breakfast: halal beef sausage');
    assert.doesNotMatch(h.meal.breakfast_halal, /\bpork\b/i, 'Wk' + h.week + ' ' + h.day + ' breakfast: no pork on the halal line');
  });
});

test('HBS-3 the routing file gives that halal plate the halal beef sausage', (t) => {
  whileServed(t, 'the halal beef sausage', ownHalal(), (h) => {
    const dated = datedMealOnSlot(h.week, h.day, h.period);
    if (dated) { t.diagnostic('Wk' + h.week + ' ' + h.day + ' breakfast not checked: ' + dated + ' replaces it in the routing file'); return; }
    const r = routing[h.week][h.day].breakfast, c = r._components || {};
    const keys = Object.keys(c);
    assert.ok(!keys.some((k) => /^halal scrambled eggs\s*(&|and)\s*sausage$/i.test(k)), 'Wk' + h.week + ' ' + h.day + ': no made-up halal dish');
    if ((r.Halal || 0) > 0) {
      const n = keys.filter((k) => /halal beef sausage/i.test(k)).reduce((a, k) => a + c[k], 0);
      assert.ok(n >= r.Halal, 'Wk' + h.week + ' ' + h.day + ': the halal beef sausage covers the halal plate');
    }
  });
});
