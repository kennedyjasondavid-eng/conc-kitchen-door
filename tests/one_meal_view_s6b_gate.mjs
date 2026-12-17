// S6b of the Edit Menu redesign (docs/DOOR_MENU_EDIT_REDESIGN_PLAN_2026-11-19.md): one meal view.
// D5, Jason 2026-11-19: "Follow lean". Node half; the browser half is tests/browser/one_meal_view_s6b.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync('index.html', 'utf8');
const fn = (name) => {
  const i = html.indexOf('function ' + name + '(');
  assert.ok(i >= 0, name + ' is defined');
  return html.slice(i, html.indexOf('\n}\n', i) + 2);
};

test('S6b-1 a meal cell opens the meal view; the old panel and Test Meal are retired, with their code', () => {
  // Re-pinned 2026-12-17 (D30c slice 2b, Jason, rulings index): a cell that shows a dated meal opens that meal as itself;
  // every other cell opens the meal view as before. Behaviour: tests/browser/d30c_change_or_replace.mjs (6c).
  assert.match(fn('handleMealCellClick'), /if \(!slotSwapMode\) \{\s*if \(datedKey && typeof doorOpenDatedMeal === 'function' && doorDatedEntry\(datedKey\)\) \{ doorOpenDatedMeal\(datedKey\); return; \}[^\n]*\n\s*openMenuEdit\(week, day, period\);/);
  for (const gone of ['function openMealEdit(', 'function makePermanent(', 'function saveEditFlags(', 'function applyMealSwap(',
    'function revertMealSwap(', 'function openTestMeal(', 'function generateTestPlating(', 'id="mc-edit-panel"', 'id="mc-test-meal-panel"',
    'testMealActive', 'mcEditKey']) assert.ok(!html.includes(gone), gone + ' is gone');
});

test('S6b-2 what stays: the banner Make Permanent and Revert, the footer Put back, the Just on writer', () => {
  for (const kept of ['makeSwapPermanentFromBanner', 'revertSwapFromBanner', 'revertMenuEdit', 'doorSaveJustOn']) fn(kept);
});

// Re-pinned 2026-12-16 (D30c slice 2a, Jason, rulings index): a changed halal plate rewrites the halal words from the boxes,
// and an emptied halal main box now clears them (it kept the stored line, which kept a replaced dish). Behaviour:
// tests/browser/d30c_halal_cleared.mjs.
test('S6b-3 a halal plate changed since the meal opened rewrites the stored halal line from its boxes', () => {
  assert.match(fn('doorDerivedHalalWords'), /if \(!redundant && !doorHalalChangedSinceOpen\(\)\) return undefined;/, 'unchanged: the stored line stands');
  assert.match(fn('doorDerivedHalalWords'), /if \(redundant \|\| !_slotText\(MEAL_SLOT_STATE\.mainalt\)\) return '';/, 'an emptied box clears it');
  assert.ok(!html.includes('tm-printing'), 'the Test Meal print class is gone');
  assert.match(fn('doorPlatePartChangedSinceOpen'), /if \(!o \|\| o\.key !== mcMenuEditKey \|\| typeof o\.pieces !== 'string'\) return false;/, 'unknown: the stored line is kept');
});
