// tests/naan_vegan_off_bc_gate.mjs — 2026-12-19 (Jason, 2026-12-19: "Vd+BC pending physical label verification. Keep the
// unverified status explicit. Account for A8 before service if applicable. The DOOR change goes first.")
// Receipt: docs/receipts/door_naan_vegan_off_2026-12-19.md (DRAFT until published).
//
// The naan served with Butter Chickpeas probably contains dairy; its label has not been read. Until it is:
//   Vd  the naan is off the vegan plate (the shared starch box's vegan version is "none"), and the vegan line words no
//       longer name it;
//   B   the naan box carries Dairy, and so does the meal it is served on, so every plate that still gets it warns DAIRY;
//   C   the naan box keeps its "label not checked" mark, so the unverified status stays explicit on every plate that gets it.
//
// A check on the live menu protects a dish, not a day (docs/DOOR_LIVE_MENU_TESTS_PLAN_2026-12-04.md): the dish is a typed
// "Naan" in a meal's shared starch box, on a meal whose vegan box is linked to Butter Chickpeas (recipeId butter-chickpeas),
// found wherever it is served now (tests/helpers/served_dish.mjs). A dish no longer served is reported and the test passes
// (ruling C1b). Other naan on the menu is not this ruling's dish and is not checked here.
//
// When someone reads the label (Edit Menu, Label read: it asks "Does the label list only this?" and then the mark goes and
// the ticks stand as the answer), NB-3 accepts the answered dish, as A5D-3 does for the halal beef sausages. The naan's
// return to the vegan plate is a menu decision after that, not this gate's.
//
// Authored red on main 5078ee8 (publication 119, menu exported 2026-12-18T15:05:41.170Z): Wk1 SAT lunch then held
// starch { manual "Naan", flags hasGluten }, no vegan version, no label mark; lunch_veg "Butter Chickpeas, Naan, Green
// Beans"; meal hasDairy false. Those words, that day and the full tick sets are recorded here, never re-checked.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { servedSlots, byWords, where, whileServed } from './helpers/served_dish.mjs';

const menu = JSON.parse(fs.readFileSync(new URL('../menu_current.json', import.meta.url), 'utf8')).menu;
const norm = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().toLowerCase();
// The vegan box of the meal, read as one item or a list (as DOOR stores boxes).
const veganBox = (slots) => [].concat((slots && slots.veganalt) || []).flatMap((v) => (v && Array.isArray(v.items) ? v.items : [v]));
const withButterChickpeas = (h) => veganBox(h.meal[h.period + '_slots']).some((v) => v && (v.recipeId === 'butter-chickpeas' || norm(v.recipeName) === 'butter chickpeas'));
// This ruling's dish: a typed Naan in the shared starch box (not a line version) of a meal served with Butter Chickpeas.
const hits = servedSlots(menu, byWords('Naan')).filter((h) => h.box === 'starch' && !h.line && !h.item.recipeName && withButterChickpeas(h));
// The dish names in line words, as DOOR splits them (commas, "&", "and", "with").
const pieces = (words) => String(words || '').split(/\s*(?:,|&|\band\b|\bwith\b)\s*/i).map(norm).filter(Boolean);
const labelRead = (item) => item.labelUnchecked !== true && item.declared === true;

test('NB-1 Vd: the naan is off the vegan plate, and the vegan line words do not name it', (t) => {
  whileServed(t, 'Naan with Butter Chickpeas', hits, (h) => {
    if (labelRead(h.item)) return;   // label read: whether it goes back on the vegan plate is a menu decision
    assert.equal(h.item.lines && h.item.lines.vegan && h.item.lines.vegan.mode, 'none', where(h) + ': the naan is still on the vegan plate');
    assert.ok(!pieces(h.meal[h.period + '_veg']).includes('naan'), where(h) + ': the vegan line words still name Naan ("' + h.meal[h.period + '_veg'] + '")');
  });
});
test('NB-2 B: the naan and its meal carry Dairy, so every plate that gets it warns DAIRY', (t) => {
  whileServed(t, 'Naan with Butter Chickpeas', hits, (h) => {
    if (labelRead(h.item)) return;   // label read: its ticks are the answer, a Dairy taken off then is a person's removal
    assert.equal(h.item.flags && h.item.flags.hasDairy, true, where(h) + ': the naan box does not carry Dairy');
    assert.equal((h.meal[h.period + '_flags'] || {}).hasDairy, true, where(h) + ': the meal it is served on does not carry Dairy');
    // At least what it carried before (allergen families are "at least" on the live menu).
    assert.equal(h.item.flags.hasGluten, true, where(h) + ': the naan box lost Gluten');
  });
});
test('NB-3 C: the unverified status stays explicit until someone reads the label', (t) => {
  whileServed(t, 'Naan with Butter Chickpeas', hits, (h) => {
    assert.ok(h.item.labelUnchecked === true || labelRead(h.item), where(h) + ': the naan lost its label-not-checked mark with no label read');
  });
});
