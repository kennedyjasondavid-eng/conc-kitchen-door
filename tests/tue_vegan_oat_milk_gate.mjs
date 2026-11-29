// The Tuesday vegan breakfast names oat milk (Jason, 2026-11-20: "yes, make the Tuesday vegan breakfast oat milk"),
// written as Edit Menu's writer writes a permanent change, without its box rebuild, and one publish through DOOR's
// publisher (publication 43). Reads the published
// menu_current.json, menu_overlay.json and routing_by_meal.json; a later reviewed menu change that touches these
// breakfasts re-pins this with a dated note.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const menu = JSON.parse(fs.readFileSync('menu_current.json', 'utf8')).menu;
const overlay = JSON.parse(fs.readFileSync('menu_overlay.json', 'utf8'));
const routing = JSON.parse(fs.readFileSync('routing_by_meal.json', 'utf8')).routing;
const WEEKS = ['1', '2', '3', '4'];
// Re-pinned 2026-11-29 (Jason's import of Rex's Week 2 sheet, DOOR's publish of 21:01Z): Wk2's breakfasts rotated, so
// the cereal breakfast (and its oat milk) is now Wednesday's. The checks read the day that serves the cereal breakfast
// in each week, not Tuesday by name; the kept originals of publication 43 stay on the Tuesdays where they were made.
const CEREAL = (w) => Object.keys(menu[w]).find(d => /^Cereal and milk\b/.test(menu[w][d].breakfast || ''));
// TO-2 and TO-6 record publication 43's write, so they read the weeks whose cereal is still on Tuesday. Wk2's cereal
// breakfast was rewritten by the Nov 29 import (empty plate parts, slots, "no soft plate needed", Carb-swap): TO-7 checks
// that what serves there is still the same meal, with its gluten-free plate.
const AS_WRITTEN = WEEKS.filter(w => CEREAL(w) === 'TUESDAY');
const ORIGINAL_ON = (w) => ((overlay.menu || overlay)[w] || {}).TUESDAY.breakfast_original.meal;

test('TO-1 each cereal vegan breakfast names oat milk; the regular line is unchanged', () => {
  for (const w of WEEKS) {
    assert.equal(CEREAL(w), w === '2' ? 'WEDNESDAY' : 'TUESDAY', 'Wk' + w + ' the cereal day');
    assert.equal(menu[w][CEREAL(w)].breakfast_veg, 'Cereal and oat milk, fruit', 'Wk' + w);
    assert.equal(menu[w][CEREAL(w)].breakfast, 'Cereal and milk, fruit', 'Wk' + w + ' regular');
  }
});

test('TO-2 the soft plate is as it was: none set, and none marked "not needed"', () => {
  // Only the vegan line was written; the soft-plate state (no soft plate, none marked "not needed") is as it was.
  for (const w of AS_WRITTEN) {
    const b = menu[w][CEREAL(w)];
    assert.notEqual(b.breakfast_altMealsNone, true, 'Wk' + w);
    assert.ok(!(b.breakfast_altMeals || []).length, 'Wk' + w);
  }
});

test('TO-3 each meal keeps its original, so Put back the original works', () => {
  for (const w of WEEKS) {
    const o = ((overlay.menu || overlay)[w] || {}).TUESDAY || {};
    assert.ok(o.breakfast_original && o.breakfast_original.meal, 'Wk' + w + ' has a kept original');
    assert.equal(o.breakfast_original.meal._veg, 'Cereal and milk, fruit', 'Wk' + w + ' the original vegan line');
  }
});

test('TO-4 the routing file splits the cereal: the vegan plate gets the oat milk', () => {
  for (const w of WEEKS) {
    const c = routing[w][CEREAL(w)].breakfast._components;
    assert.ok(c['Cereal and oat milk'] > 0, 'Wk' + w);
    assert.ok(c['Cereal and milk'] > 0, 'Wk' + w);
  }
});

test('TO-5 an "oat milk only" breakfast note reads the vegan plate without a CHECK', () => {
  const html = fs.readFileSync('index.html', 'utf8').replace(/\r\n?/g, '\n');
  const a = html.indexOf('/* DOOR_TESTABLE_CORE_START breakfast-note */'), b = html.indexOf('/* DOOR_TESTABLE_CORE_END breakfast-note */');
  assert.ok(a >= 0 && b > a, 'the breakfast-note core');
  const ctx = vm.createContext({});
  vm.runInContext(html.slice(a, b) + '\nthis.conflict = doorBreakfastNoteConflict;', ctx);
  for (const w of WEEKS) {
    assert.equal(ctx.conflict('oat milk only', menu[w][CEREAL(w)].breakfast_veg), '', 'Wk' + w);
    assert.match(ctx.conflict('oat milk only', menu[w][CEREAL(w)].breakfast), /CHECK/, 'Wk' + w + ' regular still names plain milk');
  }
});

test('TO-6 nothing else on the four breakfasts moved: every other field is the kept original', () => {
  for (const w of AS_WRITTEN) {
    const orig = ORIGINAL_ON(w);
    const b = menu[w][CEREAL(w)];
    for (const s of Object.keys(orig)) {
      if (s === '_veg') continue;
      assert.deepEqual(b['breakfast' + s], orig[s], 'Wk' + w + ' breakfast' + s);
    }
    for (const s of ['_slots', '_altMeals', '_altMealsNone', '_softAlt']) if (!(s in orig)) assert.ok(!(('breakfast' + s) in b), 'Wk' + w + ' gained breakfast' + s);
  }
});

test('TO-7 Wk2: the cereal breakfast moved to Wednesday whole, its gluten-free plate with it (2026-11-29)', () => {
  const orig = ORIGINAL_ON('2'), b = menu['2'][CEREAL('2')];
  assert.equal(b.breakfast, orig['']);
  assert.equal(b.breakfast_gfAlt, orig._gfAlt, 'the Chex plate moved with it');
  assert.ok(!/pork|sausage/i.test(menu['2'].THURSDAY.breakfast_gfAlt || ''), 'the frittata Thursday keeps no pork plate');
  for (const k of Object.keys(orig._flags || {})) if (orig._flags[k] && k !== 'isCarb') assert.ok(b.breakfast_flags[k], 'keeps ' + k);
});
