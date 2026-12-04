// tests/declared_free_vegan_gate.mjs — a soy-free vegan line is not labelled SOY (2026-10-06).
// Jason: "soy-free fried rice should not flag soy." Wk3 FRI dinner serves Chicken and Mushroom Fried Rice (soy sauce)
// on the regular line and Soy-Free Mushroom Fried Rice on the vegan line. computePlatingData copies the main meal's
// allergens (minus proteins) onto the vegan plate as a safety floor, so the regular line's soy labelled the soy-free
// plate SOY. A vegan line that names itself soy-free now drops SOY from that copied floor. Nothing else moves: egg and
// mustard (which decide whether No Egg residents join the vegan pool) are never cleared by a name.
// 2026-12-04 (docs/DOOR_LIVE_MENU_TESTS_PLAN_2026-12-04.md M4, Jason: "Follow lean"): this tests a behaviour, so its
// example meal is read from the frozen menu (tests/fixtures/menu_regressions_2026-11-06.json through historicalMenu), not
// the live one, where staff may move or rename it. Recorded 2026-12-04 from menu_current.json of 2026-12-04T14:18:08Z:
// the live Wk3 FRI dinner was the same meal, "Soy-Free Mushroom Fried Rice, Spring Roll, Bok Choy" with Soy ticked.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { historicalMenu } from './helpers/historical_menu.mjs';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const { menu: frozenMenu } = historicalMenu(html);   // the frozen menu (2026-11-06), never the live one
function between(a, b) { const s = html.indexOf(a); assert.ok(s >= 0, 'missing ' + a); const e = html.indexOf(b, s); assert.ok(e > s, 'missing ' + b); return html.slice(s, e); }
function fn(name) { return between('function ' + name + '(', '\n}\n') + '\n}\n'; }
const sb = vm.createContext({});
vm.runInContext(fn('flagsToAllergenStr') + fn('mergeVegAltAllergenFloor')
  + between('const DOOR_DECLARED_FREE', 'let _LAST_SLOT_FLAGS'), sb);
const strip = (a, v) => vm.runInContext('stripDeclaredFreeAllergens(' + JSON.stringify(a) + ',' + JSON.stringify(v) + ')', sb);

test('a vegan line named soy-free drops SOY and nothing else', () => {
  assert.equal(strip('Wheat, SESAME, SOY, Mushroom, Brassicas', 'Soy-Free Mushroom Fried Rice, Spring Roll, Bok Choy'),
    'Wheat, SESAME, Mushroom, Brassicas');
  assert.equal(strip('SOY', 'soy free noodles'), '', 'case and spacing');
  assert.equal(strip('SOY, Eggs, MUSTARD', 'Soy-Free Tofu'), 'Eggs, MUSTARD', 'egg and mustard stay');
});
test('without a soy-free name the floor is unchanged', () => {
  for (const v of ['Mushroom Fried Rice', 'Soy Glazed Tofu', 'Teriyaki Tofu', '', null])
    assert.equal(strip('Wheat, SOY', v), 'Wheat, SOY', String(v));
});
test('the frozen Wk3 FRI dinner: the vegan plate floor no longer carries SOY, the regular meal still does', () => {
  const d = frozenMenu['3'].FRIDAY;
  assert.match(d.dinner_veg, /Soy-Free/);
  assert.equal(d.dinner_flags.hasSoy, true, 'the regular line keeps its soy');
  const safe = { ...d.dinner_flags };
  for (const k of ['hasPork', 'hasBeef', 'hasChicken', 'hasTurkey', 'hasFish', 'hasShellfish']) safe[k] = false;
  sb.F = safe;
  const floor = vm.runInContext('flagsToAllergenStr(F).toUpperCase()', sb);
  assert.match(floor, /SOY/, 'the copied floor had SOY before');
  const plate = vm.runInContext('mergeVegAltAllergenFloor("", stripDeclaredFreeAllergens(flagsToAllergenStr(F).toUpperCase(), '
    + JSON.stringify(d.dinner_veg) + '))', sb);
  assert.doesNotMatch(plate, /SOY/);
  assert.match(plate, /WHEAT/, 'gluten from the spring roll stays');
});
test('computePlatingData applies it to the copied floor only, so a stored statement and the lookup still win', () => {
  assert.match(html, /vegAllergenFallback = stripDeclaredFreeAllergens\(flagsToAllergenStr\(_safeFlags\)\.toUpperCase\(\), mealVeg\);/);
  // Re-pinned 2026-10-17 (v31-standard.29): the dishes set on the vegan line's slots (getVegAltSlotAllergenStr — linked
  // recipes and typed dishes' tags) join the name lookup before the floor; the stored statement still wins and the floor
  // is still this stripped copy.
  assert.match(html, /vegAllergenStored\s*\|\|\s*\n?\s*mergeVegAltAllergenFloor\(mergeVegAltAllergenFloor\(vegAllergenLookup,\s*vegAllergenSlots\),\s*vegAllergenFallback\)/);
  assert.ok(html.indexOf('const DOOR_DECLARED_FREE') < html.indexOf('function computePlatingData('), 'declared before use');
});
