// tests/rex_week_moves_d1_gate.mjs — Rex's week sheet: meals that moved within the week (D1, 2026-11-29).
// HOUSE walkthrough fix plan (conc-kitchen-house docs/HOUSE_WALKTHROUGH_FIX_PLAN_2026-11-28.md) §11 row D1 and the
// review fold §11.1 (Jason, 2026-11-29: "yes add to plan, review proposed action, implement"). On Nov 29 Rex's Week 2
// sheet rotated the Tue, Wed and Thu breakfasts; the review asked about each on its own and moved only the words, so the
// gluten-free plates stayed behind (Thursday's frittata day kept "GF roll, scrambled eggs, pork sausage") and were moved
// by hand. Now:
//   1 meals that moved within one period of the week are one group (a cycle of unique moves; breakfast included), each
//     member planned against the day its meal came from, one answer, no breakfast "This week only"
//   2 a moved meal is written whole (doorMealCopy), so its plates travel; Thursday keeps no pork plate
//   3 a dish that repeats in the week is never a move
//   4 the group is remembered as one; an older answer on one member asks again
//   5 a changed main with no group lists its kitchen plates: a plate naming a meat the new main doesn't starts on Clear,
//     the halal and no-pork lines are never listed, and a cleared plate names its fallback in the plating sheet's words
//   6 Rex's Week 1 and Week 4 sheets plan exactly as before; a Week 1 lunch pair is a group of two moving whole meals
// Fixtures: a frozen made-up sheet in Rex's shape (tests/fixtures/rex_week/Week 2 made-up D1 rotation.rows.json: DOOR's
// Wk2 with the breakfasts in Rex's Nov 29 order, and one made-up lunch main) against DOOR's Wk2 as published before the
// Nov 29 import (door_wk2_before_2026-11-29.json: menu_current.json at dd5a1b4^). Rex's real file is added later.
// Authored to fail on origin/main 6990d24: 6 of 7 red (3 locks that a repeat is never a move).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { historical } from './helpers/historical_menu.mjs';
import { rexWeekBox, rexCtx } from './helpers/rex_week_box.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').replace(/\r\n?/g, '\n');
const out = (v) => JSON.parse(JSON.stringify(v));
const F = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/fixtures/rex_week', f), 'utf8'));
const api = rexWeekBox(ROOT);
const W2 = F('Week 2 made-up D1 rotation.rows.json');
const WK2 = F('door_wk2_before_2026-11-29.json').days;
const TODAY = '2026-11-29';
const plan = (rows, extra) => out(api.doorPlanRexWeek(api.doorReadRexWeekRows(rows), WK2, rexCtx(api, Object.assign({ datesFrom: '2026-11-29', today: TODAY }, extra || {}))));
const byKey = (p) => Object.fromEntries(p.meals.map(m => [m.key, m]));
const GROUP = '2-TUESDAY+WEDNESDAY+THURSDAY-breakfast';

// The save side: the whole-meal copy and writer (shell), loaded as they are in index.html.
function shellBox() {
  const fn = (name) => { const m = html.match(new RegExp('\\nfunction ' + name + '\\(')); if (!m) return ''; const s = m.index + 1; return html.slice(s, html.indexOf('\n}\n', s)) + '\n}\n'; };
  const line = (prefix) => { const s = html.indexOf(prefix); return s < 0 ? '' : html.slice(s, html.indexOf('\n', s)) + '\n'; };
  const block = (a, b) => { const s = html.indexOf(a); return s < 0 ? '' : html.slice(s, html.indexOf(b, s) + b.length) + '\n'; };
  const src = [
    line('const DOOR_KITCHEN_ALT_FIELDS = '),
    block('const DOOR_DISH_PART_EMPTY = Object.assign({', '));'),
    line('const DOOR_MEAL_FIELDS = '),
    block('const DOOR_KITCHEN_ALT_NOT_MADE = {', '\n};'),
    'function doorSetMealFlags(day, period, flags) { day[period + "_flags"] = flags; }',
    fn('doorCopyValue'), fn('doorMealCopy'), fn('doorWriteMealCopy'),
    fn('doorRexMovedMeal'), fn('doorRexPlateDefaults'), fn('doorRexPlateFallback'),
    'this.api = { doorMealCopy, doorWriteMealCopy, doorRexMovedMeal: typeof doorRexMovedMeal === "function" ? doorRexMovedMeal : null,' +
    ' doorRexPlateDefaults: typeof doorRexPlateDefaults === "function" ? doorRexPlateDefaults : null,' +
    ' doorRexPlateFallback: typeof doorRexPlateFallback === "function" ? doorRexPlateFallback : null };',
  ].join('\n');
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return ctx.api;
}
const shell = shellBox();
// What Save writes for one meal of the plan, with the given answers (the overlay node for that day).
function saved(m, ans) {
  const src = WK2[m.moveFrom || m.day];
  const built = api.doorRexBuildMeal(m, src, ans || {}, rexCtx(api));
  const node = {};
  if (m.moveFrom) {
    assert.ok(shell.doorRexMovedMeal, 'doorRexMovedMeal exists');
    shell.doorWriteMealCopy(node, m.period, shell.doorRexMovedMeal(shell.doorMealCopy(src, m.period), m.period, built));
  } else {
    Object.assign(node, out(built.fields));
    node[m.period + '_flags'] = built.flags;
  }
  return node;
}

test('1. the Tue, Wed and Thu breakfasts read as one group, one answer, every cycle', () => {
  const p = plan(W2);
  const m = byKey(p);
  const asked = p.meals.filter(x => x.status === 'ask');
  ['TUESDAY', 'WEDNESDAY', 'THURSDAY'].forEach(d => {
    const x = m['2-' + d + '-breakfast'];
    assert.ok(x.group, d + ' breakfast is in a group');
    assert.equal(x.group.key, GROUP);
    assert.deepEqual(x.group.members, ['2-TUESDAY-breakfast', '2-WEDNESDAY-breakfast', '2-THURSDAY-breakfast']);
    assert.equal(x.status, 'ask');
    assert.deepEqual(x.choices, ['rotation', 'keep'], 'no breakfast This week only');
    assert.equal(x.defaultChoice, 'rotation');
    assert.equal(x.mainChanged, false, 'planned against the day it came from, nothing else differs');
    assert.deepEqual(x.plateCheck, [], 'a moved meal is not asked about its plates: they move with it');
  });
  assert.equal(m['2-TUESDAY-breakfast'].moveFrom, 'THURSDAY');
  assert.equal(m['2-WEDNESDAY-breakfast'].moveFrom, 'TUESDAY');
  assert.equal(m['2-THURSDAY-breakfast'].moveFrom, 'WEDNESDAY');
  const items = asked.filter(x => !x.group || x.group.members[0] === x.key).map(x => x.key);
  assert.deepEqual(items, ['2-TUESDAY-breakfast', '2-WEDNESDAY-lunch'], 'two items to look at: the group and the changed lunch');
});

test('2. each moved breakfast is written whole: its gluten-free plate moves with its main; Thursday keeps no pork plate', () => {
  const m = byKey(plan(W2));
  const tue = saved(m['2-TUESDAY-breakfast']), wed = saved(m['2-WEDNESDAY-breakfast']), thu = saved(m['2-THURSDAY-breakfast']);
  assert.equal(tue.breakfast, WK2.THURSDAY.breakfast);
  assert.equal(tue.breakfast_gfAlt, WK2.THURSDAY.breakfast_gfAlt, 'Tuesday gets the sausage meal and its plate');
  assert.equal(wed.breakfast, WK2.TUESDAY.breakfast);
  assert.equal(wed.breakfast_gfAlt, WK2.TUESDAY.breakfast_gfAlt, 'Wednesday gets the cereal meal and its Chex plate');
  assert.equal(wed.breakfast_veg, 'Cereal and oat milk, fruit', 'the vegan line travels with it');
  assert.equal(thu.breakfast, WK2.WEDNESDAY.breakfast);
  assert.equal(thu.breakfast_gfAlt, WK2.WEDNESDAY.breakfast_gfAlt, 'Thursday gets the frittata plate');
  assert.ok(!/pork|sausage/i.test(thu.breakfast_gfAlt + ' ' + (thu.breakfast_noPorkAlt || '')), 'Thursday keeps no pork plate');
  assert.ok(!thu.breakfast_flags.hasPork, 'the frittata day is not a pork meal');
  assert.ok(tue.breakfast_flags.hasPork, 'the sausage day is');
  // Re-pinned 2026-11-29 (D3, HOUSE walkthrough fix plan 11.1): a breakfast now saves its dishes as boxes, built
  // against the day the meal came from (that day had none), one dish per box: the boxes name the moved meal.
  const bx = (s) => ['main', 'starch', 'vegside', 'xtra'].map(k => s && s[k] && (s[k].displayText || s[k].recipeName || s[k].manual)).filter(Boolean).sort();
  assert.deepEqual(bx(tue.breakfast_slots), WK2.THURSDAY.breakfast.split(',').map(x => x.trim()).sort(), 'its dish boxes travel');
});

test('3. a dish that repeats in the week is never a move', () => {
  const rows = out(W2);
  const b = rows.findIndex(r => String(r[0]).trim().toUpperCase() === 'BREAKFAST');
  rows[b][7] = 'Cereal and milk';   // Saturday too: the cereal now repeats on the sheet
  const m = byKey(plan(rows));
  ['TUESDAY', 'WEDNESDAY', 'THURSDAY'].forEach(d => assert.ok(!m['2-' + d + '-breakfast'].group, d + ' is not a move'));
  assert.equal(m['2-WEDNESDAY-breakfast'].status, 'ask', 'still asked, on its own');
});

test('4. the group is remembered as one; an older answer on one member asks again', () => {
  const first = byKey(plan(W2));
  const sig = first['2-TUESDAY-breakfast'].group.rexSig;
  const old = { '2-TUESDAY-breakfast': { rexSig: first['2-TUESDAY-breakfast'].rexSig, answer: 'keep', at: '2026-11-29T12:00:00Z', by: 'Jason' } };
  const again = byKey(plan(W2, { remembered: old }));
  ['TUESDAY', 'WEDNESDAY', 'THURSDAY'].forEach(d => assert.equal(again['2-' + d + '-breakfast'].status, 'ask', d + ' asked again'));
  const kept = { [GROUP]: { rexSig: sig, answer: 'keep', at: '2026-11-29T12:00:00Z', by: 'Jason' } };
  const k = byKey(plan(W2, { remembered: kept }));
  ['TUESDAY', 'WEDNESDAY', 'THURSDAY'].forEach(d => { assert.equal(k['2-' + d + '-breakfast'].status, 'kept'); assert.equal(k['2-' + d + '-breakfast'].keptBy, 'Jason'); });
  assert.deepEqual(Object.keys(out(api.doorMergeRexAnswers({}, kept))), [GROUP], 'the group answer reaches the other computer');
});

test('5. a changed main with no group: its kitchen plates, a meat the new main lacks starts on Clear', () => {
  const m = byKey(plan(W2));
  const wed = m['2-WEDNESDAY-lunch'];
  assert.ok(wed.mainChanged && !wed.group);
  assert.deepEqual(wed.plateCheck.map(x => [x.alt, x.clear, x.meats.join()]), [['gfAlt', true, 'chicken']], 'drumsticks on a basa day');
  assert.ok(shell.doorRexPlateDefaults && shell.doorRexPlateFallback, 'the plate helpers exist');
  const node = saved(wed, { alts: shell.doorRexPlateDefaults(wed) });
  assert.equal(node.lunch_gfAlt, '', 'Clear writes the plate empty');
  assert.match(shell.doorRexPlateFallback('gfAlt'), /house plate/);
  assert.match(shell.doorRexPlateFallback('diabeticAlt'), /regular plate/);
  assert.match(shell.doorRexPlateFallback('anaphAlt'), /NOT READY/);
  // A pork dinner whose main changes: the halal line is never listed, a plate naming the new main's meat stays.
  const rows = out(W2);
  const d = rows.findIndex(r => String(r[0]).trim().toUpperCase() === 'DINNER');
  rows[d][5] = 'Chicken Stew, Roasted Potatoes, Gravy, Peas & Carrots';   // Thursday dinner (soft plate: roasted chicken)
  const thu = byKey(plan(rows))['2-THURSDAY-dinner'];
  assert.deepEqual(thu.plateCheck.map(x => [x.alt, x.clear]), [['softAlt', false]], 'only the kitchen plate; Keep');
  assert.ok(!thu.plateCheck.some(x => /halal|noPork/i.test(x.alt)));
  // Breakfast too: a new main with no group lists its plate (no meat in it: Keep).
  const b = rows.findIndex(r => String(r[0]).trim().toUpperCase() === 'BREAKFAST');
  rows[b][6] = 'French Toast';
  const fri = byKey(plan(rows))['2-FRIDAY-breakfast'];
  assert.deepEqual(fri.plateCheck.map(x => [x.alt, x.clear]), [['gfAlt', false]]);
  assert.ok(api.doorRexMeats, 'doorRexMeats exists');
  assert.deepEqual(out(api.doorRexMeats('Halal beef sausages')), ['beef']);
  assert.deepEqual(out(api.doorRexMeats('Scrambled eggs & veg sausage')), []);
  assert.deepEqual(out(api.doorRexMeats('GF roll, scrambled eggs, pork sausage')), ['pork']);
});

test('6. Rex’s Week 1 and Week 4 plan as before; a Week 1 lunch pair moves whole meals', () => {
  const MENU = out(historical.menu);
  const W1 = F('Week 1 - Menu Oct 25 - Oct 31 -.rows.json'), W4 = F('Week 4 18 Oct - 24 Oct.rows.json');
  const p = (rows, start) => { const rex = api.doorReadRexWeekRows(rows); return out(api.doorPlanRexWeek(rex, MENU[String(rex.week)], rexCtx(api, { datesFrom: start, today: '2026-10-29' }))); };
  const sum = (pl) => pl.meals.filter(m => m.status !== 'same').map(m => m.key + ':' + m.status + ':' + m.defaultChoice + ':' + m.choices.join('/'));
  // Frozen from origin/main (6990d24) before D1.
  assert.deepEqual(sum(p(W1, '2026-10-25')), ['1-SUNDAY-dinner:ask:rotation:rotation/keep', '1-MONDAY-dinner:ask:rotation:rotation/keep', '1-TUESDAY-lunch:ask:rotation:rotation/keep',
    '1-THURSDAY-lunch:ask:rotation:rotation/week/keep', '1-FRIDAY-breakfast:ask:rotation:rotation/keep', '1-FRIDAY-lunch:ask:rotation:rotation/week/keep']);
  assert.deepEqual(sum(p(W4, '2026-10-18')), ['4-SUNDAY-breakfast:ask:rotation:rotation/keep', '4-TUESDAY-dinner:ask:rotation:rotation/keep', '4-FRIDAY-lunch:auto:rotation:']);
  const rows = out(W1);
  const l = rows.findIndex(r => String(r[0]).trim().toUpperCase() === 'LUNCH');
  [l, l + 1].forEach(r => { const t = rows[r][5]; rows[r][5] = rows[r][6]; rows[r][6] = t; });
  const m = byKey(p(rows, '2026-10-25'));
  assert.equal(m['1-THURSDAY-lunch'].group && m['1-THURSDAY-lunch'].group.key, '1-THURSDAY+FRIDAY-lunch');
  assert.equal(m['1-THURSDAY-lunch'].moveFrom, 'FRIDAY');
  assert.equal(m['1-FRIDAY-lunch'].moveFrom, 'THURSDAY');
  assert.equal(m['1-THURSDAY-lunch'].halal.result, String(MENU['1'].FRIDAY.lunch_halal || '').trim(), 'the halal line travels with its meal');
});

// Added 2026-11-29: Rex's real Week 2 sheet (Nov 29 – Dec 5), read with SheetJS header:1 / defval:'' as the app reads it
// (tests/fixtures/rex_week/Week 2 - Menu Nov 29- Dec 05.rows.json), against the same DOOR Wk2. The made-up fixture
// stays for the cases the real sheet has no example of (a repeat, a changed main with no group, a remembered group).
test('7. Rex’s real Week 2 sheet: the Tue, Wed and Thu breakfasts are one group; each plate moves; Thursday no pork plate', () => {
  const REAL = F('Week 2 - Menu Nov 29- Dec 05.rows.json');
  const m = byKey(plan(REAL));
  ['TUESDAY', 'WEDNESDAY', 'THURSDAY'].forEach(d => {
    const x = m['2-' + d + '-breakfast'];
    assert.ok(x.group, d + ' breakfast is in a group');
    assert.equal(x.group.key, GROUP);
    assert.deepEqual(x.choices, ['rotation', 'keep'], 'no breakfast This week only');
  });
  assert.equal(m['2-TUESDAY-breakfast'].moveFrom, 'THURSDAY');
  assert.equal(m['2-WEDNESDAY-breakfast'].moveFrom, 'TUESDAY');
  assert.equal(m['2-THURSDAY-breakfast'].moveFrom, 'WEDNESDAY');
  const tue = saved(m['2-TUESDAY-breakfast']), wed = saved(m['2-WEDNESDAY-breakfast']), thu = saved(m['2-THURSDAY-breakfast']);
  assert.equal(tue.breakfast_gfAlt, WK2.THURSDAY.breakfast_gfAlt);
  assert.equal(wed.breakfast_gfAlt, WK2.TUESDAY.breakfast_gfAlt);
  assert.equal(thu.breakfast_gfAlt, WK2.WEDNESDAY.breakfast_gfAlt);
  assert.ok(!/pork|sausage/i.test(thu.breakfast_gfAlt + ' ' + (thu.breakfast_noPorkAlt || '')), 'Thursday keeps no pork plate');
  assert.ok(!thu.breakfast_flags.hasPork);
  assert.equal(wed.breakfast_veg, 'Cereal and oat milk, fruit', 'the vegan cereal keeps its oat milk as it moves');
  // No other meal of the real sheet is read as a move.
  assert.deepEqual(Object.values(m).filter(x => x.group).map(x => x.key).sort(), ['2-THURSDAY-breakfast', '2-TUESDAY-breakfast', '2-WEDNESDAY-breakfast']);
});

// Independent review of #309 (SHIP WITH FIXES), folded 2026-11-29. Each check below is red on 91b9820.
const SRC = html;
const body = (name) => { const m = SRC.match(new RegExp('\\nfunction ' + name + '\\(')); const s = m.index + 1; return SRC.slice(s, SRC.indexOf('\n}\n', s)); };
test('8. P2: a cleared soft plate says what the plating sheet prints', () => {
  const t = shell.doorRexPlateFallback('softAlt');
  assert.match(t, /\[Supervisor: specify alternative meal\]/, 'the soft section prompt (doorAltMealText soft)');
  assert.match(t, /halal plate/);
  // Re-pinned 2026-12-07 (two lists slice m): the Menu page button reads They can eat the regular plate.
  assert.match(t, /They can eat the regular plate/, 'the only path to "regular plate, noted soft"');
  assert.match(SRC, /return '\[Supervisor: specify alternative meal\]';/, 'the sheet still prints that prompt');
});
test('9. P3: Keep leaves a plate as stored; Clear on the soft plate keeps its plain entries', () => {
  const rows = out(W2);
  const d = rows.findIndex(r => String(r[0]).trim().toUpperCase() === 'DINNER');
  rows[d][5] = 'Chicken Stew, Roasted Potatoes, Gravy, Peas & Carrots';
  const thu = byKey(plan(rows))['2-THURSDAY-dinner'];
  const defs = out(shell.doorRexPlateDefaults(thu));
  assert.deepEqual(defs, {}, 'Keep writes nothing');
  const keep = out(api.doorRexBuildMeal(thu, WK2.THURSDAY, { alts: defs }, rexCtx(api)));
  assert.ok(!('dinner_altMeals' in keep.fields) && !('dinner_softAlt' in keep.fields), 'the alternatives stay as stored');
  const door = Object.assign(out(WK2.THURSDAY), { dinner_altMeals: [{ text: 'Plain chicken', type: 'plain', flags: { hasFish: true } }, { text: 'Soft chicken', type: 'soft', flags: {} }] });
  const clr = out(api.doorRexBuildMeal(thu, door, { alts: { softAlt: '' } }, rexCtx(api)));
  assert.deepEqual(clr.fields.dinner_altMeals, [{ text: 'Plain chicken', type: 'plain', flags: { hasFish: true } }]);
});
test('10. P3: a moved meal Rex also changed shows its questions inside the group', () => {
  const rows = out(W2);
  const s1 = rows.findIndex(r => String(r[0]).trim().toUpperCase() === 'BREAKFAST') + 3;
  rows[s1][4] = 'toast';   // Wednesday's moved cereal gains a side on the sheet
  const m = byKey(plan(rows));
  assert.ok(m['2-WEDNESDAY-breakfast'].group, 'still in the group');
  assert.equal(m['2-WEDNESDAY-breakfast'].edited, true);
  assert.equal(m['2-TUESDAY-breakfast'].edited, false);
  assert.match(body('doorRexGroupHTML'), /ms\.filter\(m => m\.edited\)[\s\S]*doorRexQuestionHTML\(m, [^)]*, true\)/);
  assert.match(body('doorRexQuestionHTML'), /const choices = inGroup \? '' :/, 'the group answer is its answer');
});
test('11. P3: the anaphylactic plate never starts on Clear; a meat it names is said in amber', () => {
  const rows = out(W2);
  const d = rows.findIndex(r => String(r[0]).trim().toUpperCase() === 'DINNER');
  rows[d][2] = 'Vegan Lentil Stew, Green Beans, Rice';   // Monday dinner (anaphylactic plate: plain chicken)
  const mon = byKey(plan(rows))['2-MONDAY-dinner'];
  const a = mon.plateCheck.find(x => x.alt === 'anaphAlt');
  assert.ok(a && a.clear === false && a.meats.join() === 'chicken', JSON.stringify(mon.plateCheck));
  assert.match(body('doorRexPlateCheckHTML'), /rex-plate-amber/);
});
test('12. P3: the plate question says a one-week swap leaves the plates as they are', () => {
  assert.match(body('doorRexPlateCheckHTML'), /a This week only swap leaves the plates as they are/);
});
