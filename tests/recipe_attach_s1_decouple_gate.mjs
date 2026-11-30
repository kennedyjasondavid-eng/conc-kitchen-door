// Recipe-attach S1 — display decouple gate.
// A menu slot may carry a `displayText` that differs from its bound `recipeName`, so the
// menu shows "Pork Al Pastor Taco" while the allergen flags come from the bound recipe
// "Pork Al Pastor". This extracts the REAL slot builders + snapshot/restore from index.html
// and runs them in a vm. Authored-to-fail: the "shows displayText" assertions FAIL against
// pre-S1 code (which resolved only `recipeName || manual`). The byte-neutrality assertions
// guard that every legacy/unbound/manual slot serializes + renders exactly as before.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

function fn(name) {
  // minimal function-block extractor: `function NAME(...) { ... }` balanced to the first
  // top-level close brace. The builders here are all single-scope, so brace-count works.
  const start = html.indexOf('function ' + name + '(');
  assert.ok(start >= 0, 'could not find function ' + name);
  let depth = 0, i = html.indexOf('{', start);
  for (; i < html.length; i++) {
    if (html[i] === '{') depth++;
    else if (html[i] === '}') { depth--; if (depth === 0) { i++; break; } }
  }
  return html.slice(start, i);
}

const FLAG_KEYS = ['hasNightshades', 'isSpicy', 'hasFish', 'hasDairy'];
function freshCtx() {
  const ctx = {
    MEAL_SLOT_STATE: {},
    MEAL_SLOT_DEFS: ['main', 'mainalt', 'noporkalt', 'veganalt', 'starch', 'vegside', 'xtra', 'extras'].map(id => ({ id })),
    MAIN_SLOT_IDS: ['main', 'starch', 'vegside', 'xtra', 'extras'],
    FLAG_DEFS: FLAG_KEYS.map(key => ({ key })),
  };
  vm.createContext(ctx);
  vm.runInContext([
    fn('_slotText'), fn('buildMealName'), fn('buildMainItem'), fn('buildMainAltItem'),
    fn('buildSides'), fn('buildVegAlt'), fn('buildNoPorkAlt'), fn('buildUnionFlags'),
    fn('_buildSlotSnapshot'), fn('_restoreSlotSnapshot'),
    // 2026-11-08 (W3b): the vegan line is built from each side's line version.
    // Re-pinned 2026-11-30 (plate-items P1): platextras joins the line sides; the words come from DOOR_LINE_WORD_SIDES.
    "const DOOR_LINE_SIDE_IDS = ['starch', 'vegside', 'xtra', 'platextras']; const DOOR_LINE_WORD_SIDES = ['starch', 'vegside', 'xtra']; const DOOR_LINE_EXTRAS = { vegan: 'vegextras', halal: 'halalextras' };",
    fn('doorLinePieces'), fn('doorJoinLine'),
  ].join('\n\n'), ctx, { filename: 'index.html#s1-decouple', timeout: 1000 });
  return ctx;
}
const onFlags = (f) => Object.entries(f).filter(([, v]) => v).map(([k]) => k).sort();

test('a decoupled slot SHOWS displayText yet derives allergens from the recipe (authored-to-fail)', () => {
  const c = freshCtx();
  c.MEAL_SLOT_STATE.main = { recipeName: 'Pork Al Pastor', displayText: 'Pork Al Pastor Taco', flags: { hasNightshades: true, isSpicy: true } };
  c.MEAL_SLOT_STATE.starch = { recipeName: 'Cilantro Rice', flags: {} };
  assert.equal(c.buildMealName(), 'Pork Al Pastor Taco, Cilantro Rice', 'the menu shows the display text, not the recipe name');
  assert.equal(c.buildMainItem(), 'Pork Al Pastor Taco', 'the main-item header shows the display text');
  // allergens come from the bound recipe's flags, NOT from the display text
  assert.deepEqual(onFlags(c.buildUnionFlags()), ['hasNightshades', 'isSpicy'], 'flags derive from the bound recipe, untouched by displayText');
});

test('legacy welded + manual slots resolve byte-identically (no displayText path)', () => {
  const c = freshCtx();
  c.MEAL_SLOT_STATE.main = { recipeName: 'Beef Stew', flags: {} };       // welded, no displayText
  c.MEAL_SLOT_STATE.starch = { manual: 'House Rice', flags: {} };         // manual
  assert.equal(c.buildMainItem(), 'Beef Stew', 'a welded slot shows its recipe name');
  assert.equal(c.buildMealName(), 'Beef Stew, House Rice', 'welded + manual join exactly as before');
  assert.equal(c.buildSides(), 'House Rice');
  // a bound slot whose displayText EQUALS the recipe name is not a decouple → no snapshot key
  c.MEAL_SLOT_STATE.main.displayText = 'Beef Stew';
  const snap = c._buildSlotSnapshot();
  // Assert key INSERTION ORDER (no .sort()) — that is the property JSON.stringify byte-
  // neutrality depends on. A displayText-free slot must serialize keys in the exact
  // pre-S1 order {recipeName, flags}. (Compare a key array, not the whole vm-realm object,
  // to avoid the cross-realm prototype gotcha in strict deepEqual.)
  assert.deepEqual(Object.keys(snap.main), ['recipeName', 'flags'], 'legacy snapshot key order is byte-identical to pre-S1');
  assert.equal(snap.main.recipeName, 'Beef Stew');
  assert.equal('displayText' in snap.starch, false, 'a manual slot never carries displayText');
});

test('snapshot carries displayText for any decoupled BOUND slot (main group + alt slots)', () => {
  const c = freshCtx();
  c.MEAL_SLOT_STATE.main = { recipeName: 'Pork Al Pastor', displayText: 'Pork Al Pastor Taco', flags: { hasNightshades: true } };
  // an ALT slot with a display override now persists it too (shown-as generalized to all bound slots)
  c.MEAL_SLOT_STATE.veganalt = { recipeName: 'Tofu Al Pastor', displayText: 'Vegan Al Pastor Taco', flags: {} };
  const snap = c._buildSlotSnapshot();
  assert.equal(snap.main.displayText, 'Pork Al Pastor Taco', 'decoupled main-group slot persists displayText');
  assert.deepEqual(Object.keys(snap.main), ['recipeName', 'flags', 'displayText'], 'displayText is APPENDED last, never inserted before the byte-neutral pair');
  assert.deepEqual(snap.main.flags, { hasNightshades: true }, 'flags still carried');
  assert.equal(snap.veganalt.displayText, 'Vegan Al Pastor Taco', 'a bound alt slot now persists its display override');
  // an unbound / display===recipe slot still adds no key (byte-neutral)
  c.MEAL_SLOT_STATE.starch = { recipeName: 'Rice', displayText: 'Rice', flags: {} };
  const snap2 = c._buildSlotSnapshot();
  assert.equal('displayText' in snap2.starch, false, 'display === recipe adds no key');
});

test('save → snapshot → restore round-trip preserves displayText', () => {
  const c = freshCtx();
  c.MEAL_SLOT_STATE.main = { recipeName: 'Pork Al Pastor', displayText: 'Pork Al Pastor Taco', flags: { hasNightshades: true } };
  const snap = c._buildSlotSnapshot();
  c.MEAL_SLOT_STATE = {};                       // simulate re-open into a clean editor
  vm.createContext(c);                          // rebind globals to the reset state object
  vm.runInContext([fn('_slotText'), fn('buildMainItem'), fn('_restoreSlotSnapshot')].join('\n\n'), c, { timeout: 1000 });
  assert.equal(c._restoreSlotSnapshot(snap), true);
  assert.equal(c.MEAL_SLOT_STATE.main.displayText, 'Pork Al Pastor Taco', 'displayText survives the round-trip');
  assert.equal(c.buildMainItem(), 'Pork Al Pastor Taco', 'and still resolves after restore');
});

test('restore mirrors the write-side guard: bound-slot displayText is kept, an unbound stray is stripped', () => {
  const c = freshCtx();
  c._restoreSlotSnapshot({
    main: { recipeName: 'Pork Al Pastor', displayText: 'Pork Al Pastor Taco', flags: {} },
    veganalt: { recipeName: 'Tofu Al Pastor', displayText: 'Vegan Taco', flags: {} },
    // a hand-edited / imported _slots the write path would never produce: displayText on a
    // MANUAL (unbound) slot — no recipe to stay linked to, so it must be dropped
    starch: { manual: 'Rice', displayText: 'Sneaky Rice', flags: {} },
  });
  assert.equal(c.MEAL_SLOT_STATE.main.displayText, 'Pork Al Pastor Taco', 'bound main-group displayText is honoured');
  assert.equal(c.MEAL_SLOT_STATE.veganalt.displayText, 'Vegan Taco', 'bound alt-slot displayText is honoured on restore');
  assert.equal('displayText' in c.MEAL_SLOT_STATE.starch, false, 'an UNBOUND slot displayText is dropped on restore (bound-only invariant holds on read too)');
});

test('displayText never leaks into allergen flags or the veg-alt string', () => {
  const c = freshCtx();
  // veg main is its own recipe; the SHARED sides carry a display override
  c.MEAL_SLOT_STATE.veganalt = { recipeName: 'Tofu Al Pastor', flags: { hasSoy: true } };
  c.MEAL_SLOT_STATE.xtra = { recipeName: 'Pico de Gallo', displayText: 'Fresh Salsa', flags: { hasNightshades: true } };
  assert.equal(c.buildVegAlt(), 'Tofu Al Pastor, Fresh Salsa', 'the vegan plate shows the shared side\'s display text too');
  // union flags read s.flags only — displayText is inert to allergens
  assert.deepEqual(onFlags(c.buildUnionFlags()), ['hasNightshades'], 'xtra flags union in; displayText irrelevant');
});
