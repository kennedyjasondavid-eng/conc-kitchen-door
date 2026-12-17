// tests/served_with_suggest_f6_gate.mjs — F6, DOOR half (HOUSE plate final-state plan
// conc-kitchen-house docs/HOUSE_PLATE_FINAL_STATE_PLAN_2026-11-30.md §5 F6; call C4 ruled Yes, Jason 2026-11-30).
// Linking a main whose CODEX record lists servedWith offers each companion once, under the box: "Bolognese Sauce usually
// comes with Pasta. Add it to the plate?" Add puts it in the box of its role, linked when its recipe ID is on the list,
// else typed; Not this time remembers nothing. Nothing is added by itself. DOOR reads only the record's door block, so the
// shared-recipe reader carries servedWith (additive: a record without it offers nothing; CODEX may ship before or after).
// Authored red on main 01f5ccd (v31-standard.174). Review fold (FIX FIRST, 2026-11-30): a refused or ambiguous companion
// adds nothing and says why (P1); an exact recipe name links (P2); presence is read per plate, list keys never collide, and
// vegan and halal companions go on that plate (P3). Those checks are red on the first push, e2f2714.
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
    + ' resolve: typeof doorServedWithResolve === "function" ? doorServedWithResolve : null };', sb);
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

// The editor block, with the real list, line and refusal helpers it reads (review fold: the refusal is the real one).
const fnOf = name => { const m = html.match(new RegExp('\\nfunction ' + name + '\\([^)]*\\) \\{[\\s\\S]*?\\n\\}')); assert.ok(m, 'missing ' + name); return m[0]; };
const constOf = name => { const m = html.match(new RegExp('\\nconst ' + name + ' = [^\\n]*')); assert.ok(m, 'missing ' + name); return m[0]; };
function editorBox() {
  const ed = between('// F6 (HOUSE plate final-state plan §5 F6', 'function doorPlateItemAnswered(a) {');
  const helpers = ['doorListBoxIds', 'doorSlotIsList', 'doorListItemKey', 'doorListItemBase', 'doorBaseSlotId', 'doorListBoxItems', 'doorSlotsFlat', 'doorIdsFor', 'doorSlotsAt',
    'doorLinePieces', 'doorAnimalFamilyNamed', 'doorRecipeNamesPork', 'doorLineRefusal', 'doorSlotRefusal'].map(fnOf).join('\n');
  const consts = ['DOOR_LINE_SIDE_IDS', 'DOOR_LINE_EXTRAS', 'DOOR_PORK_NAME_RE', 'DOOR_SLOT_LINE'].map(constOf).join('\n');
  const sb = vm.createContext({ console });
  vm.runInContext(core + '\n' + helpers + '\n' + consts + '\n' + ed + `
    var MEAL_SLOT_STATE = {}; var sideCalls = [];
    var DOOR_RECIPE_DATA = [
      { recipeName: 'Plain Rice', recipeId: 'plain-rice', allergens: [], category: 'starch', stream: 'regular' },
      { recipeName: 'Garlic Bread', recipeId: 'garlic-bread', allergens: ['Gluten (Wheat)', 'Milk (Butter)'], category: 'side', stream: 'regular' },
      { recipeName: 'Bacon Bits', recipeId: 'bacon-bits', allergens: [], category: 'side', stream: 'regular' },
      { recipeName: 'Naan', recipeId: 'naan-a', allergens: ['Gluten'], category: 'side', stream: 'regular' },
      { recipeName: 'Naan', recipeId: 'naan-b', allergens: ['Gluten', 'Milk'], category: 'side', stream: 'regular' },
      { recipeName: 'Couscous', recipeId: 'couscous', allergens: ['Gluten'], category: 'starch', stream: 'regular' }];
    function isHubLoaded() { return true; }
    function renderSlots() {} function updateSlotSummary() {}
    function _escAttr(v) { return String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'); }
    function escapeHtml(v) { return _escAttr(v).replace(/>/g, '&gt;'); }
    function _escJsAttrCall(f, a) { return f + '(' + a.map(x => JSON.stringify(x)).join(',') + ')'; }
    function doorSlotDef(k) { return { id: k }; }
    function doorSharedSideOnChange(k) { sideCalls.push(k); }
    function slotSelect(k, name) {
      const hits = DOOR_RECIPE_DATA.filter(r => r.recipeName === name); if (hits.length !== 1) return;
      MEAL_SLOT_STATE[k] = { recipeName: name, recipeId: hits[0].recipeId, flags: {} };
    }
    globalThis.api = { get S() { return MEAL_SLOT_STATE; }, set S(v) { MEAL_SLOT_STATE = v; }, onLink: doorServedWithOnLink, html: doorServedWithHTML,
      add: doorServedWithAdd, skip: doorServedWithSkip, target: doorServedWithTarget, pieces: doorServedWithPlatePieces, get sideCalls() { return sideCalls; },
      notes: id => (DOOR_SERVED_WITH_NOTES[id] || []).slice() };`, sb);
  return sb.api;
}

test('Add goes to the box of its role, else Also on the plate; from the vegan or halal main, that plate only; a gap never collides', () => {
  const a = editorBox();
  const empty = { main: { recipeName: 'Bolognese Sauce' }, starch: null, vegside: null, xtra: null, platextras: null };
  assert.equal(a.target('main', 'starch', empty), 'starch');
  assert.equal(a.target('main', 'vegside', empty), 'vegside');
  assert.equal(a.target('main', 'veg', empty), 'vegside');
  assert.equal(a.target('main', 'garnish', empty), 'platextras');
  assert.equal(a.target('main', '', empty), 'platextras');
  const full = Object.assign({}, empty, { starch: { manual: 'Rice' }, platextras: { manual: 'Strips' } });
  assert.equal(a.target('main', 'starch', full), 'platextras_2', 'no free starch box: the next free item of Also on the plate');
  assert.equal(a.target('main', 'starch', Object.assign({}, full, { platextras_2: null })), 'platextras_2', 'an empty item is used');
  assert.equal(a.target('main', 'x', Object.assign({}, full, { platextras_3: { manual: 'Bun' } })), 'platextras_2', 'a gap: the free key, never the filled platextras_3');
  assert.equal(a.target('main', 'x', Object.assign({}, full, { platextras_2: { manual: 'A' }, platextras_3: { manual: 'B' } })), 'platextras_4');
  assert.equal(a.target('veganalt', 'starch', empty), 'vegextras', 'vegan main: only on the vegan plate');
  assert.equal(a.target('mainalt', 'starch', { halalextras: { manual: 'Naan' } }), 'halalextras_2', 'halal main: only on the halal plate');
});

test('a companion links by recipe ID, else by its exact name when one fitting recipe has it; else typed only when no recipe matches', () => {
  const c = coreBox();
  assert.ok(c.resolve, 'doorServedWithResolve exists');
  const list = [{ recipeName: 'Plain Rice', recipeId: 'plain-rice' }, { recipeName: 'Pasta Primavera', recipeId: 'pp' }, { recipeName: 'Twin', recipeId: 'twin' }, { recipeName: 'Twin', recipeId: 'twin2' },
    { recipeName: 'Dup A', recipeId: 'dup' }, { recipeName: 'Dup B', recipeId: 'dup' }, { recipeName: 'Milk Bun', recipeId: 'mb' }];
  const none = () => '';
  const k = (c2, refuse) => { const r = J(c.resolve(c2, list, refuse || none)); return r.kind + (r.recipe ? ':' + r.recipe.recipeName : '') + (r.reason ? ':' + r.reason : ''); };
  assert.equal(k({ name: 'Rice', recipeId: 'plain-rice' }), 'link:Plain Rice', 'by its recipe ID');
  assert.equal(k({ name: 'pasta primavera' }), 'link:Pasta Primavera', 'P2: no recipe ID, the exact name (any case) links');
  assert.equal(k({ name: 'Pasta Primavera', recipeId: 'gone' }), 'link:Pasta Primavera', 'P2: an ID not on the list falls back to the exact name');
  assert.equal(k({ name: 'Pasta' }), 'typed', 'no recipe of that name: typed');
  assert.equal(k({ name: 'Twin' }), 'ambiguous', 'two recipes of that name: nothing added');
  assert.equal(k({ name: 'X', recipeId: 'dup' }), 'ambiguous', 'two recipes hold the ID: nothing added');
  assert.equal(k({ name: 'Twin' }, r => r.recipeId === 'twin2' ? 'lists Milk' : ''), 'link:Twin', 'one of the two fits the box: that one');
  assert.equal(k({ name: 'Milk Bun' }, r => r.recipeId === 'mb' ? 'lists Milk' : ''), 'refused:Milk Bun:lists Milk', 'refused by name: never typed');
  assert.equal(k({ name: 'Bun', recipeId: 'mb' }, r => r.recipeId === 'mb' ? 'lists Milk' : ''), 'refused:Milk Bun:lists Milk', 'refused by ID: never typed');
});

test('the editor offers on a link and adds only on Add; Not this time adds nothing; a re-confirm offers nothing again', () => {
  const a = editorBox();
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
  // a fresh link, starch now taken: the typed companion goes to Also on the plate, and the line says to tick it
  a.S = { main: { recipeName: recipe.recipeName, recipeId: 'bolo' }, starch: { manual: 'Couscous' }, platextras: null };
  a.onLink('main', recipe, false);
  a.add('main', 'Pasta & Co');
  assert.deepEqual(J(a.S.platextras), { manual: 'Pasta & Co', flags: {} }, 'typed, in Also on the plate');
  assert.ok(a.sideCalls.includes('platextras'), 'its line defaults follow #314 (doorSharedSideOnChange)');
  assert.ok(/went in typed.*tick what it contains/.test(a.notes('main').join(' ')) && /served-with-note/.test(a.html('main')), 'a typed one says to tick its allergens');
  // the main box changes: the suggestion lapses
  a.onLink('main', recipe, false);
  a.S.main = { manual: 'Something else' };
  assert.equal(a.html('main'), '', 'the box no longer holds the recipe: the suggestion lapses');
});

test('review fold P2: a companion named exactly like one recipe goes in linked, with its allergens', () => {
  const a = editorBox();
  const r = { recipeName: 'Stew', recipeId: 'stew', servedWith: [{ name: 'garlic bread', role: 'bread' }] };
  a.S = { main: { recipeName: 'Stew', recipeId: 'stew' }, starch: null, platextras: null };
  a.onLink('main', r, false);
  a.add('main', 'garlic bread');
  assert.equal(a.S.platextras && a.S.platextras.recipeName, 'Garlic Bread', 'linked by its exact name, not typed with no ticks');
});

test('review fold P1: a refused or ambiguous companion adds nothing and says why', () => {
  const a = editorBox();
  // vegan main: Garlic Bread lists Milk, so the vegan plate refuses it
  const vr = { recipeName: 'Vegan Stew', recipeId: 'vstew', servedWith: [{ name: 'Garlic Bread', role: 'bread', recipeId: 'garlic-bread' }] };
  a.S = { veganalt: { recipeName: 'Vegan Stew', recipeId: 'vstew' }, vegextras: null, starch: null };
  a.onLink('veganalt', vr, false);
  a.add('veganalt', 'Garlic Bread');
  assert.equal(a.S.vegextras, null, 'nothing on the vegan plate (never a typed dish with no allergens)');
  assert.ok(a.notes('veganalt').some(t => t === 'Garlic Bread can’t go on the vegan plate: lists Milk. Nothing was added.'), JSON.stringify(a.notes('veganalt')));
  assert.equal((a.html('veganalt').match(/class="served-with-ask"/g) || []).length, 0, 'the suggestion is dropped');
  // halal main: a recipe named for pork
  const hr = { recipeName: 'Halal Chicken', recipeId: 'hc', servedWith: [{ name: 'Bacon Bits', role: 'garnish' }] };
  a.S = { mainalt: { recipeName: 'Halal Chicken', recipeId: 'hc' }, halalextras: null };
  a.onLink('mainalt', hr, false);
  a.add('mainalt', 'Bacon Bits');
  assert.equal(a.S.halalextras, null, 'nothing on the halal plate');
  assert.ok(a.notes('mainalt').some(t => /^Bacon Bits can’t go on the halal plate: pork\./.test(t)), JSON.stringify(a.notes('mainalt')));
  // an ambiguous name
  const ar = { recipeName: 'Curry', recipeId: 'curry', servedWith: [{ name: 'Naan', role: 'bread' }] };
  a.S = { main: { recipeName: 'Curry', recipeId: 'curry' }, starch: null, platextras: null };
  a.onLink('main', ar, false);
  a.add('main', 'Naan');
  assert.equal(a.S.platextras, null, 'nothing added');
  assert.ok(a.notes('main').some(t => /Naan matches more than one recipe, so nothing was added\. Pick it in the box\./.test(t)), JSON.stringify(a.notes('main')));
});

test('review fold P3: presence is read on the plate the companion joins; vegan and halal companions go on that plate', () => {
  const a = editorBox();
  // Couscous only on the vegan plate (a line version) does not count for the regular main
  const reg = { recipeName: 'Tagine', recipeId: 'tagine', servedWith: [{ name: 'Couscous', role: 'starch' }] };
  a.S = { main: { recipeName: 'Tagine', recipeId: 'tagine' }, starch: { manual: 'Rice', lines: { vegan: { mode: 'swap', manual: 'Couscous' } } }, platextras: null };
  a.onLink('main', reg, false);
  assert.equal((a.html('main').match(/class="served-with-ask"/g) || []).length, 1, 'regular main: the vegan version does not count');
  // the vegan main: a shared Couscous the vegan plate does not get is not on the vegan plate
  const vr = { recipeName: 'Vegan Tagine', recipeId: 'vt', servedWith: [{ name: 'Couscous', role: 'starch' }] };
  a.S = { veganalt: { recipeName: 'Vegan Tagine', recipeId: 'vt' }, starch: { recipeName: 'Couscous', recipeId: 'couscous', lines: { vegan: { mode: 'none' } } }, vegextras: null };
  a.onLink('veganalt', vr, false);
  assert.equal((a.html('veganalt').match(/class="served-with-ask"/g) || []).length, 1, 'vegan main: offered, the vegan plate does not get the shared one');
  a.add('veganalt', 'Couscous');
  assert.equal(a.S.vegextras && a.S.vegextras.recipeName, 'Couscous', 'Add: only on the vegan plate, linked');
  assert.equal(a.S.starch.recipeName, 'Couscous', 'the regular plate is untouched');
  // the vegan main, shared Couscous the vegan plate gets: nothing offered
  a.S = { veganalt: { recipeName: 'Vegan Tagine', recipeId: 'vt' }, starch: { recipeName: 'Couscous', recipeId: 'couscous' }, vegextras: null };
  a.onLink('veganalt', vr, false);
  assert.equal(a.html('veganalt'), '', 'vegan main: the vegan plate gets the shared side already');
  // the halal main: Add goes on the halal plate only
  const hr = { recipeName: 'Halal Tagine', recipeId: 'ht', servedWith: [{ name: 'Rice', role: 'starch', recipeId: 'plain-rice' }] };
  a.S = { mainalt: { recipeName: 'Halal Tagine', recipeId: 'ht' }, starch: null, halalextras: { manual: 'Naan bread' } };
  a.onLink('mainalt', hr, false);
  a.add('mainalt', 'Rice');
  assert.equal(a.S.halalextras_2 && a.S.halalextras_2.recipeName, 'Plain Rice', 'Add: the next item of the halal plate, linked');
  assert.equal(a.S.starch, null, 'the shared starch box is untouched');
});

test('wiring: a pick and an exact-name link offer; opening a meal does not; the handlers are allowed; the line shows under the box', () => {
  const sel = (html.match(/function slotSelect\(slotId, recipeName\) \{[\s\S]*?\n\}/) || [''])[0];
  const auto = (html.match(/function slotAutoSave\(slotId, val, how\) \{[\s\S]*?\n\}/) || [''])[0];
  const open = (html.match(/function openMenuEdit\(week, day, period(?:, opts)?\) \{[\s\S]*?\n\}/) || [''])[0];   // D30c 2b: opts (a dated meal)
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
