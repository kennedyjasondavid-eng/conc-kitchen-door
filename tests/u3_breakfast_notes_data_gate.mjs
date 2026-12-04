// U3 S1 data: the two breakfast notes Jason confirmed (2026-11-19, "Follow leans on all four"; entering them in the public
// repository confirmed 2026-11-20), entered through DOOR's resident editor (the notes-only save) and published through DOOR's
// publisher. Reads the published door_state.json; a later reviewed resident change that touches these notes re-pins this
// with a dated note.
// 2026-12-04 (docs/DOOR_LIVE_DATA_TESTS_PLAN_2026-12-04.md, Jason: "follow leans"): BN-1 to BN-3 pinned who held a note
// and room 1007's section on the day of publication 41 (40418b4, PR #268), and the next resident change turned them red
// (1007 was updated on Dec 2; BN-1 would fail when 301a or 1007 leaves, BN-3 when staff enter a new note). The record of
// publication 41: 301a "oat milk only", section Vegan / Vegetarian, tags GF, Lactose Intolerant, Vegetarian, No Beans;
// 1007 "smaller breakfast starch portion plus extra protein", section Diabetic, tags Low Sodium, Low Carb; no other note.
// Live checks now hold on any day's resident list: a note is a plain, non-empty string, and no served file carries one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const state = JSON.parse(fs.readFileSync('door_state.json', 'utf8'));
const NOTES = { '301a': 'oat milk only', '1007': 'smaller breakfast starch portion plus extra protein' };

test('BN-1 every breakfast note on the resident list is a plain, non-empty line, as DOOR writes it', () => {
  for (const r of state.residents) {
    if (!('breakfastNote' in r)) continue;
    assert.equal(typeof r.breakfastNote, 'string', 'a breakfast note is text');
    assert.ok(r.breakfastNote.trim().length > 0, 'an empty note is left off the record, not saved empty');
    assert.equal(r.breakfastNote, r.breakfastNote.replace(/\s+/g, ' ').trim(), 'one line, as doorApplyBreakfastNote writes it');
  }
});

test('BN-4 no file Pages serves holds a breakfast note', () => {
  const served = new Set();
  for (const line of fs.readFileSync('.github/workflows/pages.yml', 'utf8').split('\n')) {
    if (/^\s*#/.test(line)) continue;
    for (const m of line.matchAll(/[\w.-]+\.json/g)) served.add(m[0]);
  }
  assert.ok(served.has('registry_summary.json') && served.has('menu_current.json'), 'the served list was read');
  for (const f of served) {
    if (!fs.existsSync(f)) continue;
    const text = fs.readFileSync(f, 'utf8');
    assert.ok(!text.includes('breakfastNote'), f + ' has no breakfastNote field');
    for (const note of Object.values(NOTES)) assert.ok(!text.includes(note), f + ' does not carry a note');
  }
});
