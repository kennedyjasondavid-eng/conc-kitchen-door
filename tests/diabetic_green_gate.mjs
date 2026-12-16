// tests/diabetic_green_gate.mjs — every diabetic is a green row on the plating sheet, on screen, in print and in Excel
// (2026-12-07, Joan: "Can you ensure Door flags any diabetic to be in green?"). The browser half, every Week 3 meal from
// the frozen publication, is tests/browser/diabetic_green.mjs. Authored to fail on main 7aa8092.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
test('DG-1 a diabetic on the regular plate is listed at every meal, marked diabetic', () => {
  assert.match(html, /const diab = hasCarbAccommodation\(r\);\n\s*if \(conflicts\.length \|\| svcNote \|\| \(label && label\.note\) \|\| bfNote \|\| diab\) \{/);
  assert.match(html, /serviceNote: svcNote, diabetic: diab \};/);
});
test('DG-2 green on screen, in print and in the Excel file; red still wins', () => {
  assert.match(html, /: r\.diabetic\n\s*\? `<tr class="ps-notes-row ps-diabetic">/, 'screen and print use the green class');
  assert.match(html, /r\.labelRed\n\s*\? `<tr class="ps-anaph-row">/, 'a check-label row stays red, first');
  assert.match(html, /\.ps-diabetic\{background:#92d050;\}/, 'the printed copy is green');
  assert.ok(!/\.ps-diabetic\{background:#e8f0ff;\}/.test(html), 'not pale blue');
  assert.match(html, /else if \(r\.diabetic\) addRow\(xCell\(r\.rawRestriction, F\.std, '92D050'/, 'the Excel row is filled green');
});
// Review fold (2026-12-07): dark mode kept the notes rows grey over the green; an Excel breakfast row with an amber note
// lost its green; an empty note cell said nothing; the Diabetics total left out Low Carb.
test('DG-3 dark mode, the Excel breakfast row, the empty note and the total', () => {
  assert.match(html, /\[data-theme="dark"\] \.ps-notes-row \{[^}]*\}\n\s*\[data-theme="dark"\] \.ps-notes-row\.ps-diabetic \{ background:#2a5a1a/, 'dark green wins over the dark notes row');
  assert.match(html, /else if \(bfAmber\(r\.room\)\) \{ const _g = r\.diabetic \? '92D050'/, 'Excel: green beside an amber breakfast note');
  // B30f (2026-12-16): the plating words say "Diabetic" when nothing else is said; without them, the old note.
  assert.match(html, /noteCell\(r\.diabetic \? \(note \|\| 'diabetic'\) : note, bfNotes\[r\.room\]\)/, 'an empty note cell says diabetic');
  assert.match(html, /if \(diab && !diet\.length && !other\.some\(Boolean\)\) other\.push\(doorPlatingOtherWord\('diabetic'\)\);/, 'the plating words say Diabetic when nothing else is said');
  assert.match(html, /const diabCount = registry\.filter\(r => hasCarbAccommodation\(r\)\)\.length;/, 'the total counts Low Carb too');
});
