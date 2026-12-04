// tests/halal_dish_box_gate.mjs — 2026-11-20 (publication 47; Jason: "Follow lean"). Wk2 SUN dinner's halal plate had no
// dish box, so its section printed no CONTAINS line, and a No Turkey resident on it got no note. The halal plate now has
// its own box, "Halal Turkey Sausage" (Turkey, Corn, Gluten, Beans, Processed Meat), and the halal section's notes also
// read that box's ticks: the allergen line has no word for Turkey or Chicken, so the plate's line alone could not carry
// it. (2026-11-20: No Turkey itself now warns nowhere; HD-3 shows the box path on No Corn.) The meal's own ticks and every line's words do not move. Residents here are made up. Authored red on main 4da2c52.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { servedSlots, byWords, whileServed, plateWarnings, warns, where, plateOf } from './helpers/served_dish.mjs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/\r\n?/g, '\n');
const menu = JSON.parse(fs.readFileSync(new URL('../menu_current.json', import.meta.url), 'utf8')).menu;
function fn(name) {
  const s = html.indexOf('function ' + name + '('); assert.ok(s >= 0, 'missing ' + name);
  return html.slice(s, html.indexOf('\n}\n', s)) + '\n}\n';
}

// 2026-12-04 (docs/DOOR_LIVE_MENU_TESTS_PLAN_2026-12-04.md M2; Jason: "Follow lean"): a check on the live menu protects a
// dish, not a day. HD-1 finds Halal Turkey Sausage wherever it is served now and checks its halal plate CONTAINS through
// DOOR's own plating code; a dish no longer served is reported and the test passes (ruling C1b).
// Recorded 2026-12-04 from publication 2026-12-04T14:18:08.992Z (menu_current.json _meta.exported), no longer
// re-checked (HD-1 and HD-2 asserted these): Wk2 SUN dinner mainalt manual "Halal Turkey Sausage", flags on hasTurkey
// hasCorn hasGluten hasBeans hasProcessedMeat, hasPork / hasChicken / hasBeef false, the same box in menu_overlay.json;
// the meal hasPork true and hasTurkey false; dinner "Sausage and Vegetable Pasta"; dinner_halal "Halal Turkey Sausage";
// the kept dinner_original held no mainalt. "The meal Turkey stays off a pork meal" is a record, not an invariant: since
// 2026-11-20 No Turkey warns nowhere, and an Edit Menu Save may tick the halal box meat on the meal (over-warns only).
const pw = plateWarnings(menu);

test('HD-1 Halal Turkey Sausage: wherever served, its plate names Corn, Gluten, Beans and Processed Meat, never Pork', (t) => {
  whileServed(t, 'Halal Turkey Sausage', servedSlots(menu, byWords('Halal Turkey Sausage')), (h) => {
    // hasTurkey prints no word on a CONTAINS line (pw.word is empty), so it is not read on the halal plate.
    for (const k of ['hasCorn', 'hasGluten', 'hasBeans', 'hasProcessedMeat']) assert.ok(warns(pw, h, k), where(h) + ' no longer warns ' + k);
    if (plateOf(h) === 'halal') assert.ok(!warns(pw, h, 'hasPork'), where(h) + ': the halal plate lists pork');
  });
});
test('HD-3 the halal section notes read the halal dish box; other sections and the meal do not', () => {
  const c = {
    // 2026-11-20 (Jason: the no turkey note is noise): No Turkey warns nowhere now, so the mechanism is shown on No Corn,
    // which the halal box also carries.
    CONFLICT_MAP: [{ mealFlag: 'hasCorn', residentTag: 'No Corn', note: 'no corn' }],
    doorAllergenStrFlags: () => ({}), hasCarbAccommodation: () => false,
  };
  vm.createContext(c);
  vm.runInContext(fn('doorSectionLineNotes'), c);
  const r = { tags: ['Halal', 'No Corn'] };
  const f = { hasPork: true };
  Object.defineProperty(f, '_halalDishFlags', { value: { hasCorn: true }, enumerable: false });
  assert.equal(c.doorSectionLineNotes(r, { rule: { key: 'halal' } }, f, 'WHEAT'), 'no corn');
  assert.equal(c.doorSectionLineNotes(r, { rule: { key: 'vegan' } }, f, 'WHEAT'), '', 'only the halal plate eats the halal box');
  assert.equal(c.doorSectionLineNotes(r, { rule: { key: 'halal' } }, { hasPork: true }, 'WHEAT'), '', 'no box, no note');
});
test('HD-4 the plate facts hand the box ticks to the notes without publishing them (not enumerable, pork never)', () => {
  const s = html.indexOf("Object.defineProperty(mealFlags, '_halalDishFlags'");
  assert.ok(s > 0, 'doorPlateFacts does not hand the halal box ticks on');
  assert.match(html.slice(s, s + 200), /hasPork: false[\s\S]*enumerable: false/);
});
