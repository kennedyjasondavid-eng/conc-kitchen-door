// Wk1 THU lunch: the halal plate names its dish (data, publication 58, 2026-11-24).
// Jason, 2026-11-24 (EXPO plan EXPO_DISH_PARTS_ACTION_PLAN_2026-11-24.md, R10 and C3): the regular dog stays as DOOR ticks it
// (Pork + Beef, not halal-certified), and "C3 follow lean, you make the DOOR change": the halal plate's dish is
// "Halal Beef Hot Dog", in its own halal box, where DOOR used to plate 57 residents a made-up "Halal Chili Cheese Hot Dog".
// Written through Edit Menu's Save and one publish through DOOR's publisher (W6 method). Receipt:
// docs/receipts/door_wk1_thu_halal_dog_2026-11-24.md.
//
// 2026-12-04 (docs/DOOR_LIVE_MENU_TESTS_PLAN_2026-12-04.md M2; Jason: "Follow lean"): a check on the live menu protects a
// dish, not a day. Each dish is found wherever it is served now (tests/helpers/served_dish.mjs) and its confirmed
// warnings are checked on the plate that serves it, through DOOR's own plating code; a dish no longer served is reported
// and the test passes (ruling C1b).
// Recorded 2026-12-04 from publication 2026-12-04T14:18:08.992Z (menu_current.json _meta.exported), no longer
// re-checked (HD1 to HD3 asserted these): on Wk1 THU lunch, lunch "Chili Cheese Hot Dog, Seasonal Side", lunch_veg
// "Vegan Chili Cheese Hotdog, Seasonal Side", lunch_halal and lunch_mainAlt "Halal Beef Hot Dog"; the mainalt box manual
// "Halal Beef Hot Dog", flags hasBeef hasProcessedMeat, declared true; the main box manual "Chili Cheese Hot Dog".
// routing_by_meal.json Wk1 THU lunch: Halal 56, Regular 91, _components "Halal Beef Hot Dog" 56, "Seasonal Side" 158,
// "Chili Cheese Hot Dog" 91. The exact words, the answered mark, which day the meal is on and the counts moved here.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { servedSlots, byWords, whileServed, plateWarnings, warns, where, plateOf } from './helpers/served_dish.mjs';

const read = (f) => JSON.parse(fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'));
const menu = read('menu_current.json').menu;
const pw = plateWarnings(menu);
const halalDog = () => servedSlots(menu, byWords('Halal Beef Hot Dog'));
const regularDog = () => servedSlots(menu, (it) => byWords('Chili Cheese Hot Dog')(it) || byWords('Chili Cheese Hotdog')(it)).filter((h) => plateOf(h) === 'regular');

test('HD1 Halal Beef Hot Dog: wherever served, its plate names Beef and Processed Meat, never Pork', (t) => {
  whileServed(t, 'Halal Beef Hot Dog', halalDog(), (h) => {
    assert.ok(warns(pw, h, 'hasBeef'), where(h) + ' no longer warns beef');
    assert.ok(warns(pw, h, 'hasProcessedMeat'), where(h) + ' no longer warns processed meat');
    if (plateOf(h) === 'halal') assert.ok(!warns(pw, h, 'hasPork'), where(h) + ': the halal plate lists pork');
  });
});

test('HD2 the meal that serves it is never halal-certified; the regular dog keeps Pork and Beef on its meal (R10)', (t) => {
  whileServed(t, 'Halal Beef Hot Dog (its meal)', halalDog(), (h) => {
    assert.notEqual((h.meal[h.period + '_flags'] || {}).halalCertifiedMeat, true, where(h) + ': a meal with its own halal dish is marked halal-certified');
  });
  whileServed(t, 'Chili Cheese Hot Dog (regular plate)', regularDog(), (h) => {
    assert.ok(warns(pw, h, 'hasPork'), where(h) + ': R10, pork as DOOR ticks it');
    assert.ok(warns(pw, h, 'hasBeef'), where(h) + ': beef');
    assert.notEqual((h.meal[h.period + '_flags'] || {}).halalCertifiedMeat, true, where(h) + ': not halal-certified, so the halal plate stays its own plate');
  });
});

test('HD3 the plating counts: wherever the routing names Halal Beef Hot Dog, every halal plate gets it; no made-up name is left', () => {
  const routing = read('routing_by_meal.json').routing || {};
  for (const [wk, days] of Object.entries(routing)) for (const [day, periods] of Object.entries(days || {})) for (const [period, r] of Object.entries(periods || {})) {
    const c = (r && r._components) || {};
    assert.equal(c['Halal Chili Cheese Hot Dog'], undefined, 'Wk' + wk + ' ' + day + ' ' + period + ': a made-up halal name');
    if (c['Halal Beef Hot Dog'] !== undefined) {
      assert.ok(Number.isInteger(c['Halal Beef Hot Dog']) && c['Halal Beef Hot Dog'] === r.Halal, 'Wk' + wk + ' ' + day + ' ' + period + ': every halal plate gets the named dish');
    }
  }
});
