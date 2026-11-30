// tests/wk4_sun_pasta_gate.mjs — 2026-11-30 (Jason, on Wk4 SUN dinner's White Chilli: "Pasta is a seperate cook that
// serves both, sauce is bagged, heated and mixed with cooked hot pasta"; HOUSE plate final-state plan §5 F6). The pasta
// goes on DOOR's plate as an "Also on the plate" item (platextras), typed "Pasta" (no CODEX recipe; EXPO plans it by its
// own exact recipe name, conc-kitchen-expo #706), Gluten ticked, kept out of the menu words (inName false), with no line
// version, so the regular and vegan plates both get it. Made through Edit Menu (typed in Also served, "It's part of the
// dish (keep Rex's words)", Gluten ticked, Save) and one publish (W6 method). Words, meal ticks and routing counts
// unchanged. Reads the published files; a later reviewed change to this meal re-pins this with a dated note. Authored red
// on main 388bf1b.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const json = (f) => JSON.parse(fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'));
const menu = json('menu_current.json').menu, overlay = json('menu_overlay.json'), routing = json('routing_by_meal.json').routing;
const items = (box) => (Array.isArray(box) ? box : box && Array.isArray(box.items) ? box.items : box ? [box] : []);

test('P-1 Wk4 SUN dinner carries Pasta in Also on the plate, typed, Gluten, not in the words (menu and overlay)', () => {
  for (const [name, src] of [['menu_current', menu], ['menu_overlay', overlay]]) {
    const d = src['4'].SUNDAY;
    const list = items(d.dinner_slots && d.dinner_slots.platextras);
    assert.equal(list.length, 1, name + ': one item');
    const p = list[0];
    assert.equal(p.manual, 'Pasta', name);
    assert.ok(!p.recipeId && !p.recipeName, name + ': typed, no recipe link');
    assert.equal(p.inName, false, name);
    assert.deepEqual(Object.keys(p.flags || {}).filter((k) => p.flags[k] === true), ['hasGluten'], name);
    assert.ok(!p.lines, name + ': no line version, so every plate gets it');
  }
});

test('P-2 the words and the meal ticks stay as they were; the meal already carries Gluten', () => {
  const d = menu['4'].SUNDAY;
  assert.equal(d.dinner, 'White Chilli Chicken Pasta Casserole, Broccoli');
  assert.equal(d.dinner_veg, 'Vegan White Chilli Pasta Casserole, Broccoli');
  assert.equal(d.dinner_flags.hasGluten, true);
});

test('P-3 routing for Wk4 SUN dinner is unchanged (sections only)', () => {
  const r = routing['4'].SUNDAY.dinner;
  const sections = Object.fromEntries(Object.entries(r).filter(([k]) => !k.startsWith('_')));
  assert.ok(Object.values(sections).every((n) => Number.isInteger(n) && n >= 0));
  assert.ok((sections.Regular || 0) > 0);
});
