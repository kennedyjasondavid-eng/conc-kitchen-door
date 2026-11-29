// tests/rex_wording_same_d2_gate.mjs — Rex's week sheet: only wording is the same dish (D2, 2026-11-29).
// HOUSE walkthrough fix plan (conc-kitchen-house docs/HOUSE_WALKTHROUGH_FIX_PLAN_2026-11-28.md) §11 row D2 and the
// review fold §11.1, which overrides the row (Jason, 2026-11-29: "yes add to plan, review proposed action, implement").
// On Nov 29 Rex's Week 2 sheet raised questions about meals whose only differences were wording ("Fruit and chips" for
// "Chips, Fruit", "Corn Bread" for Cornbread, "Sauteed" for Sautéed), each starting on Every cycle, so Save would have
// written Rex's words over DOOR's and dropped recipe links. Now:
//   1 case, "and" / "," / "&", a space inside a word and accents are the same dish; two different cooking words are two
//     dishes; another word stays another dish (ruling 3: a vegan breakfast sausage is not the patty)
//   2 on Rex's real Wk2 sheet the wording-only meals (Sun, Wed and Fri lunch) raise no question and keep DOOR's words
//     and recipe links; Tue lunch's main and soup are the same dish, and a meal with a real difference never starts on
//     Keep DOOR's
//   3 "Sauteed Cabbage" never takes Braised Cabbage's recipe or its Sulphites; Braised Cabbage is only a suggestion
//   4 "and" splits only into dishes DOOR's line already has (a dish named with "and" stays one)
// Week 1 and Week 4 plans, and the D1 breakfast group, are locked unchanged by rex_week_import_gate and
// rex_week_moves_d1_gate. Authored to fail on origin/main 7c31ceb: 3 of 4 red (4 is the lock).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rexWeekBox, rexCtx } from './helpers/rex_week_box.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = (v) => JSON.parse(JSON.stringify(v));
const F = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/fixtures/rex_week', f), 'utf8'));
const api = rexWeekBox(ROOT);
const REAL = F('Week 2 - Menu Nov 29- Dec 05.rows.json');
const WK2 = F('door_wk2_before_2026-11-29.json').days;
// A made-up Braised Cabbage recipe with Sulphites, as CODEX's Library has one (not in DOOR's offline list).
const BRAISED = { recipeName: 'Braised Cabbage', allergens: ['Sulphites (Vinegar)', 'Brassicas (Cabbage)'], category: 'veg_side', stream: 'regular' };
const RECIPES = api.recipes.concat([BRAISED]);
const plan = (extra) => out(api.doorPlanRexWeek(api.doorReadRexWeekRows(REAL), WK2,
  rexCtx(api, Object.assign({ datesFrom: '2026-11-29', today: '2026-11-29', recipes: RECIPES }, extra || {}))));
const byKey = (p) => Object.fromEntries(p.meals.map(m => [m.key, m]));
const pieces = (t) => String(t || '').split(',').map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);

test('1. wording is the same dish; two cooking words are two dishes', () => {
  const same = [['Corn Bread', 'Cornbread', true], ['Sauteed Cabbage', 'Sautéed Cabbage', true], ['FRIED CHICKEN', 'Oven Fried Chicken', false],
    ['Sauteed Cabbage', 'Sautéed Cabbage (no butter)', true], ['Tuna Salad Sandwich', 'Tuna Salad Sandwich Mix', false]];
  same.forEach(([a, b, side]) => assert.ok(api.doorRexSameDish(a, b, side), a + ' = ' + b));
  assert.ok(api.doorRexSameDish('Corn Bread', 'Vegan Cornbread', 'veg'), 'on the vegan line "vegan" says nothing new');
  assert.ok(!api.doorRexSameDish('Corn Bread', 'Vegan Cornbread', true), 'on the regular line it does');
  const differ = [['Sauteed Cabbage', 'Braised Cabbage'], ['Mashed Potatoes', 'Roasted Potatoes'], ['Steamed Rice', 'Fried Rice'],
    ['Vegan Breakfast Sausage', 'Vegan Breakfast Patty']];
  differ.forEach(([a, b]) => { assert.ok(!api.doorRexSameDish(a, b, true), a + ' ≠ ' + b + ' (side)'); assert.ok(!api.doorRexSameDish(a, b, false), a + ' ≠ ' + b); });
});

test('2. Rex’s real Wk2: the wording-only meals raise no question and keep DOOR’s words and links', () => {
  const m = byKey(plan());
  ['2-SUNDAY-lunch', '2-WEDNESDAY-lunch', '2-FRIDAY-lunch'].forEach(k => {
    const x = m[k], d = WK2[x.day];
    assert.equal(x.status, 'same', k + ' raises no question');
    assert.deepEqual(x.lines.reg.merged, pieces(d[x.period]), k + ' keeps DOOR’s words');
    assert.deepEqual(x.lines.veg.merged, pieces(d[x.period + '_veg']), k + ' keeps DOOR’s vegan words');
    assert.deepEqual(x.newDishes, [], k + ' asks for no recipe');
  });
  // Tue lunch: "Tuna Salad Sandwich & Seasonal Soup" is DOOR's main and soup; only the two sides the sheet does not name
  // remain (a real difference, asked).
  const t = m['2-TUESDAY-lunch'];
  const real = (line) => t.lines[line].diffs.filter(x => x.status !== 'same').map(x => x.status + ':' + x.door);
  assert.deepEqual(real('reg'), ['removed:Chips', 'removed:Fruit Cup']);
  assert.deepEqual(real('veg'), ['removed:Chips', 'removed:Fruit Cup']);
  assert.deepEqual(t.newDishes, []);
  const built = out(api.doorRexBuildMeal(t, WK2.TUESDAY, {}, rexCtx(api, { recipes: RECIPES })));
  assert.equal(built.fields.lunch_slots.main.recipeName, 'Tuna Salad Sandwich Mix', 'the main keeps its recipe link');
  assert.equal(built.fields.lunch_slots.veganalt.recipeName, 'Rexdale Falafel', 'the vegan main keeps its recipe link');
  // Never default a meal to Keep DOOR's: a meal with a real difference starts on Every cycle.
  Object.values(m).filter(x => x.status === 'ask' || x.status === 'auto').forEach(x => assert.equal(x.defaultChoice, 'rotation', x.key));
  // The D1 breakfast group is unchanged.
  assert.deepEqual(Object.values(m).filter(x => x.group).map(x => x.key).sort(), ['2-THURSDAY-breakfast', '2-TUESDAY-breakfast', '2-WEDNESDAY-breakfast']);
});

test('3. Sauteed Cabbage never takes Braised Cabbage or its Sulphites', () => {
  const ctx = rexCtx(api, { recipes: RECIPES });
  const r = api.doorRexRecipeFor('Sauteed Cabbage', RECIPES, (x) => ctx.accept('side', x), ctx.known);
  assert.equal(r.exact, null);
  assert.equal(r.same, null, 'not linked by default');
  assert.ok(r.close.some(x => x.recipeName === 'Braised Cabbage'), 'offered only as a suggestion');
  const fri = byKey(plan())['2-FRIDAY-lunch'];
  assert.ok(!fri.addFlags.includes('hasSulphites'), 'no Sulphites from Braised Cabbage');
  // A sheet that writes Sauteed Cabbage where DOOR has another side: still never Braised Cabbage.
  const rows = out(REAL);
  rows[7][6] = 'Halal Beef Chili, Corn Bread, Sauteed Cabbage, Garden Salad';
  const fri2 = byKey(out(api.doorPlanRexWeek(api.doorReadRexWeekRows(rows), Object.assign({}, WK2, { FRIDAY: Object.assign({}, WK2.FRIDAY, { lunch: 'Beef Chili, Cornbread, Garden Salad' }) }),
    rexCtx(api, { datesFrom: '2026-11-29', today: '2026-11-29', recipes: RECIPES }))))['2-FRIDAY-lunch'];
  assert.ok(!fri2.addFlags.includes('hasSulphites'), JSON.stringify(fri2.addFlags));
  assert.ok(!fri2.newDishes.some(n => n.lean === 'Braised Cabbage'), 'Braised Cabbage is not the lean');
});

test('4. "and" splits only into dishes DOOR’s line already has', () => {
  const a = out(api.doorRexAlignLine('Salt and Pepper Tofu, Rice', 'Salt and Pepper Tofu, Rice', []));
  assert.deepEqual(a.diffs.map(x => x.status), ['same', 'same']);
  const b = out(api.doorRexAlignLine('Mac & Cheese, Peas', 'Mac & Cheese, Peas', []));
  assert.deepEqual(b.merged, ['Mac & Cheese', 'Peas']);
  const c = out(api.doorRexAlignLine('Sweet and Sour Pork', 'Pork Tacos, Rice', []));
  assert.equal(c.diffs[0].rex, 'Sweet and Sour Pork', 'not split: DOOR has no such dishes');
});

// Independent review of #310 (SHIP WITH FIXES), folded 2026-11-29. 5a–5c are red on 3bc59fd; 5d is a lock.
test('5a. P2: on the vegan line only the word "vegan" is dropped', () => {
  assert.ok(api.doorRexSameDish('Corn Bread', 'Vegan Cornbread', 'veg'));
  assert.ok(!api.doorRexSameDish('Rice', 'Vegetable Rice', 'veg'), 'Rice ≠ Vegetable Rice');
  assert.ok(!api.doorRexSameDish('Soup', 'Vegetable Soup', 'veg'), 'Soup ≠ Vegetable Soup');
  assert.ok(!api.doorRexSameDish('Rice', 'Veggie Rice', 'veg'));
});
test('5b. P3: "mix" is wording only on a name of two words or more', () => {
  assert.ok(api.doorRexSameDish('Tuna Salad', 'Tuna Salad Mix', false));
  assert.ok(!api.doorRexSameDish('Cake', 'Cake Mix', false), 'Cake ≠ Cake Mix');
  assert.ok(!api.doorRexSameDish('Salad', 'Salad Mix', true), 'Salad ≠ Salad Mix');
});
test('5c. P3: "Rice and Peas", and a dish DOOR knows whole, never split', () => {
  const a = out(api.doorRexAlignLine('Jerk Chicken, Rice and Peas', 'Jerk Chicken, Rice, Peas', []));
  assert.ok(a.diffs.some(x => x.rex === 'Rice and Peas'), JSON.stringify(a.diffs));
  const b = out(api.doorRexAlignLine('Fish, Chips and Salsa', 'Fish, Chips, Salsa', [], { whole: (p) => /chips and salsa/i.test(p) }));
  assert.ok(b.diffs.some(x => x.rex === 'Chips and Salsa'), 'a dish known whole stays whole');
  // In a plan: a piece on another DOOR day is known whole.
  const rows = out(REAL);
  rows[7][1] = 'Philly Cheese Melt, Fruit and Chips';
  const wk = out(WK2); wk.MONDAY.lunch = wk.MONDAY.lunch + ', Fruit and Chips';
  const sun = byKey(out(api.doorPlanRexWeek(api.doorReadRexWeekRows(rows), wk, rexCtx(api, { datesFrom: '2026-11-29', today: '2026-11-29', recipes: RECIPES }))))['2-SUNDAY-lunch'];
  assert.ok(sun.lines.reg.diffs.some(x => x.rex === 'Fruit and Chips'), 'known whole on Monday: not split');
});
test('5d. P3 lock: steamed veg drift still needs no question', () => {
  assert.deepEqual(out(api.doorRexAlignLine('Chicken, Broccoli', 'Chicken, Steamed Broccoli', [])).diffs.map(x => x.status), ['same', 'same']);
  assert.deepEqual(out(api.doorRexAlignLine('Chicken, Steamed Broccoli', 'Chicken, Broccoli', [])).diffs.map(x => x.status), ['same', 'same']);
  // Re-pinned 2026-11-29 (D4, HOUSE walkthrough fix plan 11): on Rex's real sheet the Veg dinner row still says Roasted
  // Zucchini, so the meal row and its veg row disagree and Sat dinner is asked. The drift itself still needs no question
  // when the two rows agree (the Veg dinner row saying Steamed vegetables).
  assert.equal(byKey(plan())['2-SATURDAY-dinner'].status, 'ask', 'the sheet disagrees with itself: asked');
  const rows = out(REAL);
  rows[18][7] = 'Steamed vegetables';
  const sat = byKey(out(api.doorPlanRexWeek(api.doorReadRexWeekRows(rows), WK2, rexCtx(api, { datesFrom: '2026-11-29', today: '2026-11-29' }))))['2-SATURDAY-dinner'];
  assert.equal(sat.status, 'auto', 'Steamed vegetables for Roasted Zucchini applies without a question when both rows say it');
});
