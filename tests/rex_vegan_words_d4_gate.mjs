// tests/rex_vegan_words_d4_gate.mjs — Rex's week sheet: the vegan line and the automatic changes (D4, 2026-11-29).
// HOUSE walkthrough fix plan (conc-kitchen-house docs/HOUSE_WALKTHROUGH_FIX_PLAN_2026-11-28.md) §11 row D4 and the
// review fold §11.1 ("D4 reads Rex's vegan words, not only recipes"). Now:
//   1 Rex's Vegetarian row is read against the vegan line's rules: a recipe it names exactly by doorLineRefusal, plain
//     words by doorRexVeganWordRefusal (dairy milk, egg, fish, shellfish; never oat, soy, coconut or almond milk, never
//     anything named vegan). A refused piece keeps DOOR's vegan version and the review says so in amber; with no DOOR
//     version to keep, the meal is asked.
//   2 the steamed-veg change applies without a question only when the meal row and its Veg row agree
//   3 what the review lists as changing names only what doorRexBuildMeal writes (no "− Butternut Squash" when the
//     vegan plate keeps it)
// Fixtures: Rex's real Week 2 sheet (Week 2 - Menu Nov 29- Dec 05.rows.json) against DOOR's Wk2 before the Nov 29
// import (door_wk2_before_2026-11-29.json). In Wk2 the cereal breakfast moved to Wednesday.
// Authored to fail on origin/main 2dd2c51: 6 of 7 red (5, the build keeping oat milk, was already right through D1's move).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { rexWeekBox, rexCtx } from './helpers/rex_week_box.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').replace(/\r\n?/g, '\n');
const out = (v) => JSON.parse(JSON.stringify(v));
const F = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/fixtures/rex_week', f), 'utf8'));
const api = rexWeekBox(ROOT);
const REAL = F('Week 2 - Menu Nov 29- Dec 05.rows.json');
const WK2 = F('door_wk2_before_2026-11-29.json').days;

// The core functions this slice adds, loaded from the same rex-week block (absent on main).
const core = (() => {
  const s = html.indexOf('/* DOOR_TESTABLE_CORE_START rex-week */');
  const e = html.indexOf('/* DOOR_TESTABLE_CORE_END rex-week */');
  const fn = (name) => { const m = html.slice(s, e).match(new RegExp('\\nfunction ' + name + '\\(')); if (!m) return ''; const i = s + m.index + 1; return html.slice(i, html.indexOf('\n}\n', i)) + '\n}\n'; };
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext([fn('doorRexVeganWordRefusal'), fn('doorRexVeganKeptWords'),
    'this.api = { words: typeof doorRexVeganWordRefusal === "function" ? doorRexVeganWordRefusal : null, kept: typeof doorRexVeganKeptWords === "function" ? doorRexVeganKeptWords : null };'].join('\n'), ctx);
  return ctx.api;
})();
// doorLineRefusal as index.html has it, with what it reads.
const refuse = (() => {
  const fn = (name) => { const m = html.match(new RegExp('\\nfunction ' + name + '\\(')); const s = m.index + 1; return html.slice(s, html.indexOf('\n}\n', s)) + '\n}\n'; };
  const line = (p) => { const s = html.indexOf(p); return html.slice(s, html.indexOf('\n', s)) + '\n'; };
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext([line('function doorAllergenFamily('), line('const DOOR_ANIMAL_FAMILIES = '), line('const DOOR_PORK_NAME_RE = '),
    fn('doorRecipeNamesPork'), fn('doorAnimalFamilyNamed'), fn('doorLineRefusal'), 'this.f = r => doorLineRefusal("vegan", r);'].join('\n'), ctx);
  return ctx.f;
})();
const ctxFor = (extra) => rexCtx(api, Object.assign({ datesFrom: '2026-11-29', today: '2026-11-29', refuse }, extra || {}));
const plan = (rows, wk, extra) => out(api.doorPlanRexWeek(api.doorReadRexWeekRows(rows || REAL), wk || WK2, ctxFor(extra)));
const byKey = (p) => Object.fromEntries(p.meals.map(m => [m.key, m]));
const cell = (rows, text) => { for (let i = 0; i < rows.length; i++) for (let j = 0; j < rows[i].length; j++) if (rows[i][j] === text) return [i, j]; throw new Error('no cell ' + text); };

test('1. plain words: dairy milk, egg, fish and shellfish are refused; plant milks and vegan words never are', () => {
  assert.ok(core.words, 'doorRexVeganWordRefusal exists');
  const refused = { 'Cereal and milk': 'Milk', 'Mac & Cheese': 'Milk', 'fruit & yoghurt': 'Milk', 'Scrambled eggs': 'Eggs',
    'Vegetarian Frittata': 'Eggs', 'Tuna Salad': 'Fish', 'Fish Curry': 'Fish', 'Shrimp Fried Rice': 'Shellfish', 'Oyster sauce noodles': 'Shellfish' };
  Object.keys(refused).forEach(t => assert.equal(core.words(t), refused[t], t));
  ['Cereal and oat milk', 'Cereal and soy milk', 'Coconut milk rice', 'Almond milk', 'Vegan cheese', 'vegan yoghurt', 'Vegan Mac & Cheese',
    'Portobello Cheese Melt (vegan cheese)', 'Oat milk porridge', 'Eggplant Curry', 'Oyster mushroom stir fry', 'Peanut butter toast',
    'Buttered Green Beans'.replace('Buttered', 'Roasted'), 'Butternut Squash', 'Dairy-free yoghurt', 'Chickpea Salad', 'Coconut yoghurt']
    .forEach(t => assert.equal(core.words(t), '', t + ' is never refused'));
});

test('2. Wed breakfast: DOOR keeps “Cereal and oat milk”, and the review says so in amber', () => {
  const wed = byKey(plan())['2-WEDNESDAY-breakfast'];
  assert.equal(wed.moveFrom, 'TUESDAY', 'the cereal breakfast moved to Wednesday');
  assert.equal(wed.lines.veg.merged[0], 'Cereal and oat milk');
  assert.deepEqual(wed.veganKept, [{ rex: 'Cereal and milk', door: 'Cereal and oat milk', why: 'names milk' }]);
  assert.equal(core.kept(wed.veganKept[0]), 'Rex’s sheet gives vegans “Cereal and milk”; DOOR keeps “Cereal and oat milk”, since “Cereal and milk” names milk.');
  assert.match(html, /function doorRexVeganKeptHTML\(m\)[\s\S]{0,300}rex-vegan-kept[\s\S]{0,120}amber-text/, 'drawn amber');
  assert.match(html, /notes \+= doorRexVeganKeptHTML\(m\);/, 'in the question');
  assert.match(html, /m\.edited \? '' : doorRexVeganKeptHTML\(m\)/, 'in a moved group row');
  assert.match(html, /doorRexVeganKeptHTML\(m\) \+ doorRexKeptSlot\(m\)/, 'beside an applied change');
});

test('3. a changed vegan piece that is refused keeps DOOR’s version (words and recipe); with none to keep it is asked', () => {
  // Friday breakfast: Rex's vegan line gives milk with the cereal, DOOR has Oatmeal.
  const rows = out(REAL);
  const [i, j] = cell(rows, 'Oatmeal');
  rows[i][j] = 'Cereal and milk';
  const fri = byKey(plan(rows))['2-FRIDAY-breakfast'];
  assert.equal(fri.lines.veg.merged[0], 'Oatmeal', 'DOOR’s vegan main stays');
  assert.equal(fri.lines.veg.diffs[0].status, 'same');
  assert.equal(fri.veganKept[0].rex, 'Cereal and milk');
  // A recipe the piece names exactly, refused by doorLineRefusal (its list names Milk), with no telling word.
  const recipes = api.recipes.concat([{ recipeName: 'Garden Medley', allergens: ['Milk (Butter)'], category: 'salad', stream: 'regular' }]);
  const rows2 = out(REAL);
  const [a, b] = cell(rows2, 'Vegan Arroz con pollo, Refried beans');
  rows2[a][b] = 'Vegan Arroz con pollo, Garden Medley';
  const din = byKey(plan(rows2, null, { recipes }))['2-FRIDAY-dinner'];
  assert.deepEqual(din.lines.veg.merged, ['Vegan Arroz con Pollo', 'Refried Beans'], 'DOOR’s refried beans stay');
  assert.ok(din.veganKept.some(k => k.rex === 'Garden Medley' && /lists Milk/.test(k.why)), 'the recipe’s reason');
  // No DOOR version to keep: a refused piece Rex adds is asked, never applied without a question and never dropped.
  const rows3 = out(REAL);
  rows3[a][b] = 'Vegan Arroz con pollo, Refried beans, Tuna and peas';
  const ask = byKey(plan(rows3))['2-FRIDAY-dinner'];
  assert.equal(ask.status, 'ask');
  assert.ok(ask.veganKept.some(k => k.ask && k.rex === 'Tuna and peas' && !k.door));
  assert.match(core.kept(ask.veganKept.find(k => k.ask)), /no vegan version of it to keep, so this is asked/);
});

test('4. Sat dinner: the meal row says Steamed vegetables but the Veg row says Roasted Zucchini, so it is asked', () => {
  const sat = byKey(plan())['2-SATURDAY-dinner'];
  assert.equal(sat.status, 'ask', 'not applied without a question');
  assert.ok(sat.choices.indexOf('keep') >= 0);
  // When both rows say it, the drift still applies without a question.
  const rows = out(REAL);
  const [i, j] = cell(rows, 'Roasted Zucchini');
  rows[i][j] = 'Steamed vegetables';
  assert.equal(byKey(plan(rows))['2-SATURDAY-dinner'].status, 'auto');
});

test('5. Wed breakfast’s vegan plate keeps oat milk with no answer given', () => {
  const wed = byKey(plan())['2-WEDNESDAY-breakfast'];
  const built = out(api.doorRexBuildMeal(wed, WK2[wed.moveFrom], {}, ctxFor()));
  assert.equal(built.veg, 'Cereal and oat milk, fruit');
});

test('6. what the review lists as changing equals what Save writes, on every meal of the real sheet', () => {
  assert.match(html, /function doorRexAutoHTML\(m\) \{\n\s*const what = doorRexChangeList\(m\)/, 'the applied list reads the plan’s change list');
  const pieces = (t) => String(t || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
  plan().meals.forEach(m => {
    const built = out(api.doorRexBuildMeal(m, WK2[m.moveFrom || m.day], {}, ctxFor()));
    ['reg', 'veg'].forEach(ln => {
      const written = pieces(ln === 'reg' ? built.text : built.veg);
      m.lines[ln].diffs.forEach(x => {
        if (x.status === 'removed') assert.ok(written.indexOf(x.door.toLowerCase()) < 0, m.key + ' ' + ln + ': “− ' + x.door + '” but Save writes it');
        if (x.status === 'changed' || x.status === 'added') assert.ok(written.indexOf(x.rex.toLowerCase()) >= 0, m.key + ' ' + ln + ': “' + x.rex + '” is listed but not written');
        if (x.status === 'same' && x.door) assert.ok(written.indexOf(x.door.toLowerCase()) >= 0, m.key + ' ' + ln + ': “' + x.door + '” kept but not written');
      });
    });
  });
});

test('7. Sat dinner: no “− Butternut Squash”, since the vegan plate keeps it', () => {
  const sat = byKey(plan())['2-SATURDAY-dinner'];
  assert.ok(!sat.lines.veg.diffs.some(x => x.status === 'removed' && /butternut/i.test(x.door)), 'not listed as coming off');
  const built = out(api.doorRexBuildMeal(sat, WK2.SATURDAY, {}, ctxFor()));
  assert.match(built.veg, /Butternut Squash/, 'the vegan line Save writes still names it');
  assert.match(String(built.slots.veganalt.displayText || ''), /Butternut Squash/, 'and the vegan main box keeps it');
});
