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
