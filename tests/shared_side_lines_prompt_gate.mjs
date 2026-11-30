// Shared side lines prompt (Jason, 2026-11-30: "we should prompt the user about that when adding also served items").
// A dish typed or picked in a shared side box (starch, vegside, xtra) that is not vegan sets the vegan line to
// "doesn't get it"; one named for pork does the same for the halal line; anything else gets a quiet line. A person's
// own line version is never overwritten, and opening a meal sets nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync('index.html', 'utf8');
const fn = (name) => {
  const i = html.indexOf('function ' + name + '(');
  assert.ok(i >= 0, name + ' is defined');
  return html.slice(i, html.indexOf('\n}\n', i) + 2);
};
const line = (start) => { const i = html.indexOf(start); assert.ok(i >= 0, start); return html.slice(i, html.indexOf('\n', i)) + '\n'; };
const out = (x) => JSON.parse(JSON.stringify(x));

function box() {
  const c = { MEAL_SLOT_STATE: {}, DOOR_ANIMAL_FAMILIES: { milk: 1, dairy: 1, eggs: 1, egg: 1, fish: 1, shellfish: 1 } };
  vm.createContext(c);
  const src = line('const DOOR_EDITOR_MEAT_DETECT') + html.slice(html.indexOf('const DOOR_EDITOR_MEAT_DETECT'), html.indexOf('];', html.indexOf('const DOOR_EDITOR_MEAT_DETECT')) + 2).replace(/^const DOOR_EDITOR_MEAT_DETECT[^\n]*\n/, '')
    + '\n' + line('const DOOR_PORK_NAME_RE') + line('const DOOR_LINE_SIDE_IDS') + line('const DOOR_VEGAN_FAMILY_WORD')
    + 'const DOOR_LINE_AUTO = new Set(); const DOOR_LINE_NOTE = {};\n'
    + 'function doorAllergenFamily(a) { return String(a || "").split(" (")[0].trim().toLowerCase(); }\n'
    + ['doorDetectMeatInWords', 'doorRecipeNamesPork', 'doorAnimalFamilyNamed', 'doorLineRefusal', 'doorRexVeganWordRefusal',
      'doorSharedSideReasons', 'doorSharedSideApply', 'doorSharedSideOnChange'].map(fn).join('\n')
    + '\nthis.AUTO = DOOR_LINE_AUTO; this.NOTE = DOOR_LINE_NOTE;';
  vm.runInContext(src, c);
  return c;
}
const typed = (c, id, manual, prev, recipe) => { const next = recipe ? { recipeName: recipe.recipeName, flags: {} } : { manual, flags: {} }; c.doorSharedSideOnChange(id, next, prev || null, recipe || null, false); return next; };

test('SL-1 "Fajita Chicken Strips" typed in Also served: the vegan plate does not get it, the halal plate does', () => {
  const c = box();
  const n = typed(c, 'xtra', 'Fajita Chicken Strips');
  assert.deepEqual(out(n.lines), { vegan: { mode: 'none' } });
  assert.equal(c.NOTE.xtra.set.vegan, 'names chicken');
  assert.equal(c.NOTE.xtra.set.halal, undefined, 'chicken never takes it off the halal plate');
});

test('SL-2 a dairy or egg dish leaves the vegan plate; a plant milk or vegan cheese does not', () => {
  const c = box();
  assert.deepEqual(out(typed(c, 'starch', 'Cheese Scones').lines), { vegan: { mode: 'none' } });
  assert.equal(c.NOTE.starch.set.vegan, 'names dairy');
  assert.deepEqual(out(typed(c, 'xtra', 'Chocolate milk').lines), { vegan: { mode: 'none' } });
  assert.deepEqual(out(typed(c, 'vegside', 'Egg salad').lines), { vegan: { mode: 'none' } });
  assert.equal(typed(c, 'xtra', 'Oat milk').lines, undefined);
  assert.equal(typed(c, 'xtra', 'Vegan cheese').lines, undefined);
  assert.equal(typed(c, 'xtra', 'Vegan chikn tenders').lines, undefined, 'anything named vegan stays');
  // a linked recipe the vegan line refuses
  const n = typed(c, 'starch', null, null, { recipeName: 'Buttery Biscuit', allergens: ['Milk (Butter)', 'Gluten'] });
  assert.deepEqual(out(n.lines), { vegan: { mode: 'none' } });
  assert.equal(c.NOTE.starch.set.vegan, 'lists Milk');
});

test('SL-3 a dish named for pork leaves the halal plate', () => {
  const c = box();
  const n = typed(c, 'xtra', 'Pork Sausage');
  assert.deepEqual(out(n.lines), { vegan: { mode: 'none' }, halal: { mode: 'none' } });
  assert.equal(typed(c, 'xtra', 'Beef sausage').lines.halal, undefined, 'another meat never leaves the halal plate');
  assert.equal(typed(c, 'xtra', 'Halal turkey bacon').lines.halal, undefined);
});

test('SL-4 any other dish sets nothing and says both plates get it', () => {
  const c = box();
  const n = typed(c, 'vegside', 'Steamed Carrots');
  assert.equal(n.lines, undefined);
  assert.deepEqual(out(c.NOTE.vegside.set), {});
  assert.match(fn('doorSharedSideNoteHTML'), /The vegan and halal plates get this too\./);
  assert.match(fn('doorSharedSideNoteHTML'), /so the ' \+ plate\[l\] \+ ' plate doesn’t get it\./);
  assert.match(fn('doorSharedSideNoteHTML'), /escapeHtml\(n\.dish/, 'the dish name is escaped');
  // not a shared side: nothing
  const m = { manual: 'Chicken', flags: {} }; c.doorSharedSideOnChange('main', m, null, null, false);
  assert.equal(m.lines, undefined);
});

test('SL-5 a vegan or halal version a person chose is never overwritten; a default is worked out again', () => {
  const c = box();
  const chosen = { manual: 'Rice', lines: { vegan: { mode: 'swap', manual: 'Vegan Strips', flags: {} } } };
  const n = typed(c, 'xtra', 'Fajita Chicken Strips', chosen);
  assert.deepEqual(out(n.lines.vegan), { mode: 'swap', manual: 'Vegan Strips', flags: {} });
  assert.equal(c.NOTE.xtra.set.vegan, undefined);
  // a default set this session is not a choice: carrots after chicken gives the vegan plate the carrots
  const a = typed(c, 'vegside', 'Fajita Chicken Strips');
  const b = typed(c, 'vegside', 'Steamed Carrots', a);
  assert.equal(b.lines, undefined);
  // a person picking the line (slotLineMode / slotLineText) makes it theirs
  assert.match(fn('slotLineMode'), /DOOR_LINE_AUTO\.delete\(id \+ '-' \+ line\)/);
  assert.match(fn('slotLineText'), /DOOR_LINE_AUTO\.delete\(id \+ '-' \+ line\)/);
});

test('SL-6 opening a meal sets nothing: only a changed dish reaches the default', () => {
  const callers = [...html.matchAll(/function (\w+)\([^)]*\)\s*\{/g)].map(m => m[1])
    .filter(name => name !== 'doorSharedSideOnChange' && fn(name).includes('doorSharedSideOnChange('));
  // Re-pinned 2026-11-30 (plate-items P1 review fold): the dropdown New dish row (slotSaveManual) takes the same defaults; it
  // runs only on a person entering a dish, never on opening a meal.
  // Re-pinned 2026-11-30 (plate final-state F6): Add on a served-with suggestion (doorServedWithAdd) puts the companion in
  // its box with the same defaults; it runs only on a person pressing Add, never on opening a meal.
  assert.deepEqual(callers.sort(), ['doorServedWithAdd', 'slotAutoSave', 'slotSaveManual', 'slotSelect']);
  const open = fn('openMenuEdit');
  assert.ok(!/doorSharedSide(Apply|OnChange)\(/.test(open), 'openMenuEdit never sets a line version');
  assert.match(open, /DOOR_LINE_AUTO\.clear\(\)/, 'a meal opens with no defaults and no notes left over');
  // slotAutoSave: the unchanged-words returns come before the default
  const auto = fn('slotAutoSave');
  assert.ok(auto.indexOf("String(current.manual || '').trim() === val") < auto.indexOf('doorSharedSideOnChange('));
  // the render is read-only
  assert.ok(!/lines\s*=/.test(fn('doorSharedSideNoteHTML')) && !/\.lines\s*=/.test(fn('_slotLinesHTML')));
  // a same-recipe re-confirm keeps the lines as they were, with no note
  const c = box();
  const prev = { recipeName: 'Rice', lines: { vegan: { mode: 'none' } } };
  const next = { recipeName: 'Rice', flags: {} };
  c.doorSharedSideOnChange('starch', next, prev, { recipeName: 'Rice', allergens: [] }, true);
  assert.deepEqual(out(next.lines), { vegan: { mode: 'none' } });
  assert.equal(c.NOTE.starch, undefined);
});
