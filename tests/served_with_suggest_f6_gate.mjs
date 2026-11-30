// tests/served_with_suggest_f6_gate.mjs — F6, DOOR half (HOUSE plate final-state plan
// conc-kitchen-house docs/HOUSE_PLATE_FINAL_STATE_PLAN_2026-11-30.md §5 F6; call C4 ruled Yes, Jason 2026-11-30).
// Linking a main whose CODEX record lists servedWith offers each companion once, under the box: "Bolognese Sauce usually
// comes with Pasta. Add it to the plate?" Add puts it in the box of its role, linked when its recipe ID is on the list,
// else typed; Not this time remembers nothing. Nothing is added by itself. DOOR reads only the record's door block, so the
// shared-recipe reader carries servedWith (additive: a record without it offers nothing; CODEX may ship before or after).
// Authored red on main 01f5ccd (v31-standard.174).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
function between(a, b) { const s = html.indexOf(a); assert.ok(s >= 0, 'missing ' + a); const e = html.indexOf(b, s); assert.ok(e > s, 'missing ' + b); return html.slice(s, e); }
const core = between('/* DOOR_TESTABLE_CORE_START shared-recipes */', '/* DOOR_TESTABLE_CORE_END shared-recipes */');
const J = v => JSON.parse(JSON.stringify(v));
function coreBox() {
  const sb = vm.createContext({});
  vm.runInContext(core + '\nglobalThis.out = { one: doorSharedDoorRecord, overlay: doorOverlaySharedRecipes,'
    + ' list: typeof doorServedWithList === "function" ? doorServedWithList : null,'
    + ' missing: typeof doorServedWithMissing === "function" ? doorServedWithMissing : null,'
    + ' target: typeof doorServedWithTarget === "function" ? doorServedWithTarget : null,'
    + ' recipe: typeof doorServedWithRecipe === "function" ? doorServedWithRecipe : null };', sb);
  return sb.out;
}
const bolo = extra => ({ recipeName: 'Bolognese Sauce', door: Object.assign({ recipeName: 'Bolognese Sauce', allergens: ['Beef'], category: 'sauce', stream: 'regular', recipeId: 'bolognese-sauce',
  servedWith: [{ name: 'Pasta', role: 'starch' }, { name: ' Parmesan ', role: 'garnish', recipeId: 'parm' }, { name: 'pasta', role: 'starch' }, null, { role: 'x' }] }, extra || {}) });

test('the version stamp moves to v31-standard.175 or later', () => {
  const m = html.match(/const DOOR_APP_VERSION = 'v31-standard\.(\d+)';/);
  assert.ok(m && Number(m[1]) >= 175, 'stamp: ' + (m && m[0]));
});

test('the shared reader carries servedWith from the door block, cleaned; a record without it carries none', () => {
  const c = coreBox();
  assert.ok(c.list, 'doorServedWithList exists');
  const one = J(c.one(bolo()));
  assert.deepEqual(one.servedWith, [{ name: 'Pasta', role: 'starch' }, { name: 'Parmesan', role: 'garnish', recipeId: 'parm' }], 'each name once, trimmed, junk left out');
  assert.equal(J(c.one(bolo({ servedWith: undefined }))).servedWith, undefined, 'absent: none');
  assert.equal(J(c.one(bolo({ servedWith: 'Pasta' }))).servedWith, undefined, 'not a list: none');
  assert.equal(J(c.one(bolo({ servedWith: [] }))).servedWith, undefined, 'empty: none');
  const o = c.overlay([{ recipeName: 'Pasta Primavera', allergens: [], category: 'main', stream: 'regular' }], { recipes: [bolo()] });
  const b = J(o.list).find(r => r.recipeName === 'Bolognese Sauce');
  assert.equal(b.servedWith.length, 2, 'the overlay keeps it on the recipe');
  const same = c.overlay([{ recipeName: 'Bolognese Sauce', allergens: ['Beef'], category: 'sauce', stream: 'regular' }], { recipes: [bolo()] });
  assert.deepEqual(J(same.receipt.replaced), ['Bolognese Sauce'], 'a new servedWith counts as a change');
});

test('a companion on the plate already (recipe ID or words, any box, list item or line version) is not offered', () => {
  const c = coreBox();
  assert.ok(c.missing, 'doorServedWithMissing exists');
  const sw = [{ name: 'Pasta', role: 'starch' }, { name: 'Garlic Bread', role: 'bread', recipeId: 'gb' }];
  const names = (slots) => J(c.missing(sw, slots)).map(x => x.name);
  assert.deepEqual(names({ main: { recipeName: 'Bolognese Sauce' }, starch: null }), ['Pasta', 'Garlic Bread'], 'nothing on the plate: both');
  assert.deepEqual(names({ starch: { manual: '  pasta ' } }), ['Garlic Bread'], 'typed words, any case');
  assert.deepEqual(names({ starch: { recipeName: 'Penne', displayText: 'Pasta' } }), ['Garlic Bread'], 'shown words');
  assert.deepEqual(names({ platextras_2: { recipeName: 'Bread loaf', recipeId: 'gb' } }), ['Pasta'], 'a list item by its recipe ID');
  assert.deepEqual(names({ platextras: [{ manual: 'Pasta' }] }), ['Garlic Bread'], 'a stored list');
  assert.deepEqual(names({ starch: { manual: 'Rice', lines: { vegan: { mode: 'swap', manual: 'Pasta' } } } }), ['Garlic Bread'], 'a line version');
  assert.deepEqual(names({ starch: { manual: 'Pasta Salad' } }), ['Pasta', 'Garlic Bread'], 'only whole words: Pasta Salad is not Pasta');
});

test('Add goes to the box of its role, else Also on the plate; from the vegan or halal main, that plate only', () => {
  const c = coreBox();
  assert.ok(c.target, 'doorServedWithTarget exists');
  const empty = { main: { recipeName: 'Bolognese Sauce' }, starch: null, vegside: null, xtra: null, platextras: null };
  assert.equal(c.target('main', 'starch', empty), 'starch');
  assert.equal(c.target('main', 'vegside', empty), 'vegside');
  assert.equal(c.target('main', 'veg', empty), 'vegside');
  assert.equal(c.target('main', 'garnish', empty), 'platextras');
  assert.equal(c.target('main', '', empty), 'platextras');
  const full = Object.assign({}, empty, { starch: { manual: 'Rice' }, platextras: { manual: 'Strips' } });
  assert.equal(c.target('main', 'starch', full), 'platextras_2', 'no free starch box: the next free item of Also on the plate');
  assert.equal(c.target('main', 'starch', Object.assign({}, full, { platextras_2: null })), 'platextras_2', 'an empty item is used');
  assert.equal(c.target('veganalt', 'starch', empty), 'vegextras', 'vegan main: only on the vegan plate');
  assert.equal(c.target('mainalt', 'starch', { halalextras: { manual: 'Naan' } }), 'halalextras_2', 'halal main: only on the halal plate');
});

test('a companion links only by a recipe ID one recipe holds; otherwise it is typed', () => {
  const c = coreBox();
  assert.ok(c.recipe, 'doorServedWithRecipe exists');
  const list = [{ recipeName: 'Plain Rice', recipeId: 'plain-rice' }, { recipeName: 'Pasta Primavera', recipeId: 'pp' }, { recipeName: 'Twin A', recipeId: 'twin' }, { recipeName: 'Twin B', recipeId: 'twin' }];
  assert.equal(c.recipe({ name: 'Rice', recipeId: 'plain-rice' }, list).recipeName, 'Plain Rice');
  assert.equal(c.recipe({ name: 'Pasta Primavera' }, list), null, 'no recipe ID: typed, never a name guess');
  assert.equal(c.recipe({ name: 'X', recipeId: 'twin' }, list), null, 'two recipes hold the ID: typed');
  assert.equal(c.recipe({ name: 'X', recipeId: 'gone' }, list), null, 'not on the list: typed');
});

test('the editor offers on a link and adds only on Add; Not this time adds nothing; a re-confirm offers nothing again', () => {
  const ed = between('// F6 (HOUSE plate final-state plan §5 F6', 'function doorPlateItemAnswered(a) {');
  const sb = vm.createContext({ console });
  vm.runInContext(core + '\n' + ed + `
    var MEAL_SLOT_STATE = {}; var renders = 0; var sideCalls = [];
    var DOOR_RECIPE_DATA = [{ recipeName: 'Plain Rice', recipeId: 'plain-rice', allergens: [], category: 'starch', stream: 'regular' }];
    function isHubLoaded() { return true; }
    function renderSlots() { renders++; } function updateSlotSummary() {}
    function _escAttr(v) { return String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'); }
    function escapeHtml(v) { return _escAttr(v).replace(/>/g, '&gt;'); }
    function _escJsAttrCall(f, a) { return f + '(' + a.map(x => JSON.stringify(x)).join(',') + ')'; }
    function doorSlotDef(k) { return { id: k }; } function doorSlotRefusal() { return ''; }
    function doorSharedSideOnChange(k, n, p, r, same) { sideCalls.push(k); }
    function slotSelect(k, name) { MEAL_SLOT_STATE[k] = { recipeName: name, recipeId: 'plain-rice', flags: {} }; }
    globalThis.api = { get S() { return MEAL_SLOT_STATE; }, set S(v) { MEAL_SLOT_STATE = v; }, onLink: doorServedWithOnLink, html: doorServedWithHTML,
      add: doorServedWithAdd, skip: doorServedWithSkip, get asks() { return DOOR_SERVED_WITH_ASKS; }, get sideCalls() { return sideCalls; } };`, sb);
  const a = sb.api;
  const recipe = { recipeName: 'Bolognese Sauce <b>', recipeId: 'bolo', servedWith: [{ name: 'Pasta & Co', role: 'starch' }, { name: 'Rice', role: 'starch', recipeId: 'plain-rice' }] };
  a.S = { main: { recipeName: recipe.recipeName, recipeId: 'bolo' }, starch: null, platextras: null };
  assert.equal(a.html('main'), '', 'nothing before a link (opening offers nothing)');
  a.onLink('starch', recipe, false);
  assert.equal(a.html('starch'), '', 'only a main box offers');
  a.onLink('main', recipe, false);
  const h = a.html('main');
  assert.equal((h.match(/class="served-with-ask"/g) || []).length, 2, 'one line per companion');
  assert.ok(h.includes('Bolognese Sauce &lt;b&gt; usually comes with Pasta &amp; Co. Add it to the plate?'), 'the words, escaped: ' + h.slice(0, 300));
  assert.ok(/doorServedWithAdd\(/.test(h) && /doorServedWithSkip\(/.test(h), 'Add and Not this time');
  assert.equal(a.S.starch, null, 'nothing added by itself');
  a.skip('main', 'Pasta & Co');
  assert.equal((a.html('main').match(/class="served-with-ask"/g) || []).length, 1, 'Not this time: that line goes');
  assert.equal(a.S.starch, null, 'Not this time adds nothing');
  a.add('main', 'Rice');
  assert.equal(a.S.starch.recipeName, 'Plain Rice', 'Add: the starch box, linked by its recipe ID');
  assert.equal(a.html('main'), '', 'every companion answered: no line left');
  a.onLink('main', recipe, true);
  assert.equal(a.html('main'), '', 'a re-confirm of the same recipe offers nothing again');
  // a fresh link, starch now taken: the typed companion goes to Also on the plate
  a.S = { main: { recipeName: recipe.recipeName, recipeId: 'bolo' }, starch: { manual: 'Couscous' }, platextras: null };
  a.onLink('main', recipe, false);
  a.add('main', 'Pasta & Co');
  assert.deepEqual(J(a.S.platextras), { manual: 'Pasta & Co', flags: {} }, 'typed, in Also on the plate');
  assert.ok(a.sideCalls.includes('platextras'), 'its line defaults follow #314 (doorSharedSideOnChange)');
  // the main box changes: the suggestion lapses
  a.onLink('main', recipe, false);
  a.S.main = { manual: 'Something else' };
  assert.equal(a.html('main'), '', 'the box no longer holds the recipe: the suggestion lapses');
});

test('wiring: a pick and an exact-name link offer; opening a meal does not; the handlers are allowed; the line shows under the box', () => {
  const sel = (html.match(/function slotSelect\(slotId, recipeName\) \{[\s\S]*?\n\}/) || [''])[0];
  const auto = (html.match(/function slotAutoSave\(slotId, val, how\) \{[\s\S]*?\n\}/) || [''])[0];
  const open = (html.match(/function openMenuEdit\(week, day, period\) \{[\s\S]*?\n\}/) || [''])[0];
  assert.ok(/doorServedWithOnLink\(slotId, recipe, sameRecipe\)/.test(sel), 'slotSelect offers');
  assert.ok(/doorServedWithOnLink\(slotId, match, sameRecipe\)/.test(auto), 'slotAutoSave (Enter on an exact name) offers');
  assert.ok(open && !/doorServedWith/.test(open), 'openMenuEdit offers nothing');
  const init = (html.match(/function initSlotState\(\) \{[\s\S]*?\n\}/) || [''])[0];
  assert.ok(/DOOR_SERVED_WITH_ASKS = \{\}/.test(init), 'a new meal starts with no suggestion');
  const allow = between('const DOOR_INLINE_HANDLER_ALLOWLIST = {', '};');
  assert.ok(/doorServedWithAdd: true/.test(allow) && /doorServedWithSkip: true/.test(allow), 'both handlers allowlisted');
  assert.ok(/doorServedWithHTML\(def\.id\)/.test(html), 'the line is drawn under its box');
  const callers = html.split('\n').filter(l => /doorServedWithAdd\(/.test(l) && !/function doorServedWithAdd/.test(l) && !/_escJsAttrCall\('doorServedWithAdd'/.test(l));
  assert.deepEqual(callers, [], 'Add runs only from its button');
});
