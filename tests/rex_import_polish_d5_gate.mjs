// tests/rex_import_polish_d5_gate.mjs — Rex's week sheet and Menu Config polish (D5, 2026-11-29).
// HOUSE walkthrough fix plan (conc-kitchen-house docs/HOUSE_WALKTHROUGH_FIX_PLAN_2026-11-28.md) §11 row D5, with the
// review fold §11.1 ("No breakfast This week only", which overrides the row's first clause). One check per item:
//   1 breakfast offers no This week only, on every breakfast item, and one line says breakfast changes are every cycle
//   2 a breakfast plan lists what leaves as well as what comes (DOOR keeps no dish boxes for most breakfasts)
//   3 the recipe picker for a new dish starts on its best match only when that is plainly the same dish
//     (doorRexSameDish); otherwise on "no recipe yet", with the match still offered first
//   4 the review's "N to look at" counts down as items are answered
//   5 Menu Config's More opens on the press, so a page that moves between press and release (the delivery strip after
//     a send) does not cost a second click
//   6 Menu Config folds its two allergen to-do lists into one quiet line with a count; each list stays inside it
//   7 the editor says Gluten, not Wheat
// The browser half (the real review on Rex's Wk2 sheet, More, the folded line, the editor) is
// tests/browser/rex_import_polish_d5.mjs, in CI's browser step.
// Fixtures: Rex's real Week 2 sheet against DOOR's Wk2 before the Nov 29 import, as rex_vegan_words_d4_gate does.
// Authored to fail on origin/main 6e72643: 7 of 7 red.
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
const ctxFor = (extra) => rexCtx(api, Object.assign({ datesFrom: '2026-11-29', today: '2026-11-29' }, extra || {}));
const plan = (extra) => out(api.doorPlanRexWeek(api.doorReadRexWeekRows(REAL), WK2, ctxFor(extra)));
const byKey = (p) => Object.fromEntries(p.meals.map(m => [m.key, m]));
const fnSrc = (name) => { const m = html.match(new RegExp('\\nfunction ' + name + '\\(')); if (!m) return ''; const s = m.index + 1; return html.slice(s, html.indexOf('\n}\n', s)) + '\n}\n'; };
const lineSrc = (p) => { const s = html.indexOf(p); return s < 0 ? '' : html.slice(s, html.indexOf('\n', s)) + '\n'; };
const blockSrc = (a, b) => { const s = html.indexOf(a); return s < 0 ? '' : html.slice(s, html.indexOf(b, s) + b.length) + '\n'; };

test('1. breakfast: no This week only on any breakfast item, and one line on every breakfast item says why', () => {
  const p = plan();
  const bf = p.meals.filter(m => m.period === 'breakfast' && m.status !== 'same');
  assert.ok(bf.length >= 5, 'Wk2 has breakfast items to look at');
  bf.forEach(m => assert.ok(!(m.choices || []).includes('week'), m.key + ' offers no This week only'));
  assert.ok(p.meals.some(m => m.period !== 'breakfast' && (m.choices || []).includes('week')), 'lunch and dinner keep it');
  const q = fnSrc('doorRexQuestionHTML'), g = fnSrc('doorRexGroupHTML'), a = fnSrc('doorRexAutoHTML');
  assert.match(lineSrc('const DOOR_REX_BREAKFAST_LINE = '), /rex-breakfast-cycle[\s\S]*Breakfast changes are every cycle/, 'one line, one owner');
  assert.match(q, /m\.period === 'breakfast' && c === 'week'/, 'the question never draws This week only on a breakfast');
  assert.match(q, /m\.period === 'breakfast' && !inGroup \? DOOR_REX_BREAKFAST_LINE/, 'a breakfast question says why');
  assert.match(g, /g\.period === 'breakfast' \? DOOR_REX_BREAKFAST_LINE/, 'a moved breakfast group says why');
  assert.match(a, /m\.period === 'breakfast' \? DOOR_REX_BREAKFAST_LINE/, 'a breakfast applied without a question says why');
});

// The review summary model (doorRexKeptModel) with the rex-week core it reads.
const kept = (() => {
  const ctx = { console };
  vm.createContext(ctx);
  vm.runInContext([
    blockSrc('/* DOOR_TESTABLE_CORE_START rex-week */', '/* DOOR_TESTABLE_CORE_END rex-week */'),
    blockSrc('const DOOR_REX_KEPT_LINES = [', '\n];'),
    fnSrc('doorRexSlotWords'), fnSrc('doorRexKeptByWords'), fnSrc('doorRexKeptModel'),
    'this.model = doorRexKeptModel;',
  ].join('\n'), ctx);
  return ctx.model;
})();
const summary = (key) => {
  const m = byKey(plan())[key];
  const door = WK2[m.day];
  const built = out(api.doorRexBuildMeal(m, door, { removeFlags: [], links: {}, ticks: {}, alts: {} }, ctxFor()));
  const p = m.period, bf = built.fields || {};
  const texts = { before: { reg: door[p] || '', veg: door[p + '_veg'] || '' }, after: { reg: bf[p], veg: bf[p + '_veg'] } };
  const model = out(kept(door[p + '_slots'] || {}, built.slots || {}, door[p + '_flags'] || {}, built.flags || {}, texts));
  const rows = (label) => ((model.lines.find(l => l.label === label) || {}).rows || []).map(r => r.kind + ':' + (r.was || r.now));
  return { reg: rows('Regular plate'), veg: rows('Vegan plate') };
};

test('2. a breakfast plan lists what leaves as well as what comes', () => {
  assert.equal(WK2.SUNDAY.breakfast_slots, undefined, 'DOOR keeps no boxes for this breakfast');
  const sun = summary('2-SUNDAY-breakfast');
  assert.deepEqual(sun.veg, ['removed:Vegan Breakfast Patty Sandwich', 'added:Vegan Breakfast Sausage Sandwich', 'kept:fruit & yoghurt']);
  assert.deepEqual(sun.reg, ['kept:Chicken Deli Breakfast Sandwich', 'kept:fruit & yoghurt'], 'the regular plate keeps its dishes, not "+" them');
  const mon = summary('2-MONDAY-breakfast');
  assert.deepEqual(mon.veg, ['removed:Vegan Breakfast Patty', 'kept:Pancakes', 'added:Vegan Breakfast Sausage', 'kept:fruit & yoghurt']);
  assert.ok(mon.reg.every(r => r.startsWith('kept:')), 'nothing leaves the regular plate');
  // A meal with boxes on the DOOR side is compared box by box, as before.
  const sat = summary('2-SATURDAY-lunch');
  assert.ok(sat.reg.some(r => r.startsWith('replaced:')), 'Sat lunch still compares its boxes');
});

test('3. the picker starts on its best match only when that is plainly the same dish', () => {
  const vg = api.recipes.find(r => r.recipeName === 'Vegan Chili');
  const add = (name) => Object.assign({}, vg, { recipeName: name, recipeId: 'd5-' + name.toLowerCase().replace(/\W+/g, '-'), allergens: ['Soy'] });
  const nd = (name) => byKey(plan({ recipes: api.recipes.concat([add(name)]) }))['2-SATURDAY-lunch'].newDishes.find(n => n.piece === 'Vegan Nuggets');
  // "Vegan Chickpea Nuggets" names a dish the sheet does not ("chickpea"): offered first, never picked.
  const loose = nd('Vegan Chickpea Nuggets');
  assert.equal(loose.suggest[0], 'Vegan Chickpea Nuggets', 'the match is offered first');
  assert.equal(loose.lean, '', 'the picker starts on no recipe yet');
  assert.equal(api.doorRexSameDish('Vegan Nuggets', 'Vegan Chickpea Nuggets', 'veg'), false);
  // "Baked Vegan Nuggets" is plainly the same dish: it starts on it.
  const plain = nd('Baked Vegan Nuggets');
  assert.equal(api.doorRexSameDish('Vegan Nuggets', 'Baked Vegan Nuggets', 'veg'), true);
  assert.equal(plain.lean, 'Baked Vegan Nuggets', 'the picker starts on the same dish');
  // Save, with no answer read, links what the picker starts on.
  const m = byKey(plan({ recipes: api.recipes.concat([add('Vegan Chickpea Nuggets')]) }))['2-SATURDAY-lunch'];
  const built = out(api.doorRexBuildMeal(m, WK2.SATURDAY, {}, ctxFor({ recipes: api.recipes.concat([add('Vegan Chickpea Nuggets')]) })));
  assert.ok(!built.slots.veganalt.recipeName, 'no link to a recipe that is not plainly the dish');
  assert.match(fnSrc('doorRexQuestionHTML'), /no recipe yet: tick its allergens/);
});

test('4. "N to look at" counts down as items are answered', () => {
  const src = fnSrc('doorRexToLookWords');
  assert.ok(src, 'doorRexToLookWords exists');
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(src + 'this.f = doorRexToLookWords;', ctx);
  const strip = (h) => h.replace(/<[^>]+>/g, '');
  assert.equal(strip(ctx.f(5, 0)), '5 to look at');
  assert.equal(strip(ctx.f(5, 1)), '4 to look at (1 answered)');
  assert.equal(strip(ctx.f(5, 5)), 'all 5 answered');
  const r = fnSrc('doorRenderRexWeekReview');
  assert.match(r, /id="rex-to-look" data-total="' \+ askItems\.length/, 'the count has its own element');
  assert.match(r, /closest\('input\[data-rex-choice\]'\)[\s\S]{0,200}answered\.add\(el\.dataset\.rexChoice\)[\s\S]{0,200}doorRexToLookWords\(/, 'an answer picked counts the item');
});

test('5. More opens on the press, not the click', () => {
  const s = html.indexOf('var _mcMorePressed = null;');
  assert.ok(s > 0, 'the press state exists');
  const block = html.slice(s, html.indexOf('\n}\n', s));
  assert.match(block, /addEventListener\('pointerdown'[\s\S]{0,400}details\.mc-more > summary[\s\S]{0,300}d\.open = !d\.open/, 'a press on More toggles it');
  assert.match(block, /if \(_mcMorePressed\) \{[\s\S]{0,300}e\.preventDefault\(\)[\s\S]{0,80}return;/, 'the click after the press is not counted again');
  assert.match(block, /'keydown'[\s\S]{0,60}_mcMorePressed = null/, 'keyboard still toggles on the click');
});

test('6. Menu Config folds the two allergen to-do lists into one quiet line with a count', () => {
  const m = html.match(/<details id="mc-allergen-todo"[\s\S]*?<\/details>/);
  assert.ok(m, 'one fold');
  assert.match(m[0], /<summary id="mc-allergen-todo-summary"[^>]*color:var\(--muted\)/, 'a quiet line');
  assert.match(m[0], /id="mc-typed-unanswered"/, 'the typed dishes list is inside');
  assert.match(m[0], /id="mc-sort-allergens"/, 'the sort list is inside');
  const sync = fnSrc('doorSyncAllergenTodo');
  assert.match(sync, /'Allergen to-dos: ' \+ total/, 'the line carries the count');
  assert.match(fnSrc('renderTypedUnansweredList'), /el\.dataset\.n = String\(n\)[\s\S]*doorSyncAllergenTodo\(\)/);
  assert.match(fnSrc('renderSortAllergens'), /el\.dataset\.n = String\(n\)[\s\S]*doorSyncAllergenTodo\(\)/);
});

test('7. the editor says Gluten, not Wheat', () => {
  const src = fnSrc('doorEditorAllergenWords');
  assert.ok(src, 'doorEditorAllergenWords exists');
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(src + fnSrc('flagsToAllergenStr') + 'this.w = doorEditorAllergenWords; this.f = flagsToAllergenStr;', ctx);
  assert.equal(ctx.w('SOY, WHEAT, BEANS, SPICY'), 'Soy, Gluten, Beans, Spicy');
  assert.equal(ctx.w(['WHEAT', 'GLUTEN', 'DAIRY']), 'Gluten, Dairy', 'named once');
  assert.equal(ctx.w(ctx.f({ hasGluten: true, hasSoy: true })), 'Soy, Gluten');
  assert.match(ctx.f({ hasGluten: true }), /Wheat/, 'the plating sheet keeps its own word (doorAllergenStrFlags reads it back)');
  assert.match(fnSrc('doorPlateSummaryHTML'), /const words = s => doorEditorAllergenWords\(s\)/, 'the plate summary');
  assert.match(fnSrc('doorWhatChangesHTML'), /const words = a => doorEditorAllergenWords\(a\)/, 'What changes');
  assert.match(fnSrc('doorRenderAltEditorFeedback'), /'Contains: '\+escapeHtml\(doorEditorAllergenWords\(flagsToAllergenStr/, 'Other plates the kitchen makes');
});
