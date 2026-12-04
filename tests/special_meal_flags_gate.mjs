// tests/special_meal_flags_gate.mjs — a special meal keeps every flag its dishes and boxes give it (2026-10-18, v31-standard.31).
// Found while following CODEX's shellfish labels through DOOR. A special meal (a celebration on a date) lost flags three ways:
//   - its Crustaceans / Molluscs / Wheat boxes set hasCrustacean / hasMollusc / hasWheat, which nothing reads, and a
//     linked CODEX shrimp recipe's hasShellfish had no box at all, so a shellfish special meal never warned anyone;
//   - getMealForDate's resolveFlags read nine keys back, so its Soy, Sesame, Tree Nuts, Mustard and Sulphites boxes were
//     dropped too;
//   - the grid shows priority allergens only, so a linked recipe's coconut, nightshades or chicken never reached the meal.
// Now: one Shellfish box (Fish is fish), every box is a meal flag, resolveFlags reads them all (older records' retired
// boxes count as Shellfish / Gluten), and a saved special meal carries every flag its main-meal slots carry
// (smMealFlagsRaw → _flagsRaw), the boxes deciding their own keys. A displaced rotation meal keeps all its flags.
// Nothing moves today: special_meals.json is empty. Authored to fail on main 9cf22d9 (v31-standard.30).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
function between(a, b) { const s = html.indexOf(a); assert.ok(s >= 0, 'missing ' + a); const e = html.indexOf(b, s); assert.ok(e > s, 'missing ' + b); return html.slice(s, e); }
function fn(name) { return between('function ' + name + '(', '\n}\n') + '\n}\n'; }
function fnOpt(name) { return html.includes('function ' + name + '(') ? fn(name) : ''; }
const json = (f) => JSON.parse(fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'));

const smBlock = between('const SM_ALLERGENS = [', '\n];\n') + '\n];\n';
// Re-pinned 2026-10-18 (the routing audit, swap days): getMealForDate's resolveFlags moved to doorDatedMealFlags, which
// the plating engine also reads for a slot's swap or special meal; resolveFlags now calls it.
const resolveFlags = (html.includes('function doorDatedMealFlags(') ? fn('doorDatedMealFlags') + 'function resolveFlags(entry) { return doorDatedMealFlags(entry); }\n'
  : between('  function resolveFlags(entry) {', '\n  }\n') + '\n  }\n');
const ctx = { console: { warn() {} }, window: {}, DOOR_RECIPE_DATA: [] };
vm.createContext(ctx);
vm.runInContext([
  between('const FLAG_DEFS = [', '\n];\n') + '\n];\n',
  smBlock, fnOpt('smMealFlagsRaw'), fnOpt('doorMealFlagsOf'), resolveFlags,
  between('const HUB_ALLERGEN_MAP = {', '// ── Slot rendering'),
  between('const ROUTING_RULES = [', '// ============================================================') + between('function computeSections(', 'let mcWeek ='),
  'this.__SM = SM_ALLERGENS; this.__FLAG_KEYS = FLAG_DEFS.map(d => d.key);',
].join('\n'), ctx, { filename: 'index.html#special-meal-flags', timeout: 5000 });
const out = (v) => JSON.parse(JSON.stringify(v));
const on = (f) => Object.keys(f).filter(k => f[k]).sort();

test('every Special Meal box is a meal flag; Shellfish has a box; Fish is fish', () => {
  const keys = out(ctx.__SM).map(a => a.key), flagKeys = out(ctx.__FLAG_KEYS);
  assert.deepEqual(keys.filter(k => !flagKeys.includes(k)), [], 'no box sets a key nothing reads');
  assert.deepEqual(out(ctx.__SM).find(a => a.key === 'hasShellfish'), { key: 'hasShellfish', label: 'Shellfish' });
  assert.deepEqual(out(ctx.__SM).find(a => a.key === 'hasFish'), { key: 'hasFish', label: 'Fish' });
  assert.equal(keys.length, new Set(keys).size, 'no box twice');
});

test('a special meal saved without _flagsRaw keeps every box it ticked', () => {
  for (const { key } of out(ctx.__SM)) {
    assert.equal(ctx.resolveFlags({ allergens: [key] })[key], true, key);
  }
  assert.equal(ctx.resolveFlags({ allergens: ['hasBeef'] }).hasBeef, true, 'beef, read before, still read');
  assert.deepEqual(on(ctx.resolveFlags({ allergens: [] })), []);
});

test('older records\' Crustaceans, Molluscs and Wheat boxes count as Shellfish and Gluten', () => {
  assert.deepEqual(on(ctx.resolveFlags({ allergens: ['hasCrustacean'] })), ['hasShellfish']);
  assert.deepEqual(on(ctx.resolveFlags({ allergens: ['hasMollusc'] })), ['hasShellfish']);
  assert.deepEqual(on(ctx.resolveFlags({ allergens: ['hasWheat'] })), ['hasGluten']);
  assert.deepEqual(on(ctx.resolveFlags({ allergens: ['hasFish', 'hasCrustacean', 'hasWheat', 'hasGluten'] })), ['hasFish', 'hasGluten', 'hasShellfish']);
});

// Re-pinned 2026-11-29 (A8): the Special Meal editor (smMealFlagsRaw, doorMealFlagsOf, saveSpecialMeal and its
// displace choice) folded into Edit Menu's Just on <date>. A special meal is now the meal Edit Menu builds, so it carries
// every flag the editor gives the meal (its dishes and boxes): _flagsRaw is the whole flag set, and allergens lists every
// flag that is on (the 14-box list dropped Coconut, Nightshades and the meats). There is no displaced entry any more:
// the every-week meal is untouched. Tests 4 to 6 now check the Just on save.
test('a linked CODEX recipe\'s flags travel with the special meal (Just on save)', () => {
  const save = fn('doorSaveJustOn');
  assert.match(save, /_flagsRaw: pnh\(\{ \.\.\.flags \}\)/, 'every flag the editor gives the meal, pork never halal');
  assert.match(save, /const allergens = Object\.keys\(flags \|\| \{\}\)\.filter\(k => flags\[k\] === true && \/\^\(has\|is\)\[A-Z\]\/\.test\(k\)\);/,
    'allergens lists every flag that is on');
  // end to end: a shrimp curry special meal, as resolveFlags reads it, routes a No Shellfish resident to the vegan plate
  const raw = out(ctx.hubAllergenToFlags(['Crustaceans (Shrimp)', 'Tree Nuts (Coconut Milk)', 'Nightshades (Tomato)']));
  const allergens = Object.keys(raw).filter(k => raw[k] === true);
  const meal = ctx.resolveFlags({ allergens, _flagsRaw: raw });
  assert.equal(meal.hasShellfish, true); assert.equal(meal.hasCoconut, true); assert.equal(meal.hasNightshades, true);
  const seats = out(ctx.computeSections(meal, [{ room: '201', tags: ['No Shellfish'] }]).map(s => [s.rule.key, s.residents.map(r => r.room)]));
  assert.deepEqual(seats.find(([, r]) => r.includes('201'))[0], 'vegan');
  assert.ok(allergens.includes('hasCoconut') && allergens.includes('hasNightshades'), 'the list names them too, for a reader without _flagsRaw');
});

test('no displaced entry is written: the every-week meal stays as it is', () => {
  assert.ok(!html.includes('function saveSpecialMeal('), 'the Special Meal editor save is gone');
  assert.ok(!html.includes('function doorMealFlagsOf('), 'its displace helper is gone');
  assert.ok(!/displaced from/i.test(fn('doorSaveJustOn')), 'Just on writes no displaced entry');
  assert.ok(!/saveMenuBaseOverlay\(/.test(fn('doorSaveJustOn')), 'the every-week meal is never written');
});

// 2026-12-04 (docs/DOOR_LIVE_MENU_TESTS_PLAN_2026-12-04.md M4; Jason: "Follow lean"): this test required
// special_meals.json to be empty, so it would go red the day staff save a special meal. Recorded 2026-12-04 from
// publication 2026-12-04T14:18:08.992Z (menu_current.json _meta.exported): special_meals.json was {}. It now checks the
// published file's shape: each key a date and a lunch or dinner (doorDateKey + '-' + period, the only periods
// doorJustOnTarget allows), each entry an object its readers can read (doorDatedMealFor needs specialName; the flag
// readers take allergens as a list and _flagsRaw as an object).
test('the Just on save writes the special meal, and the published special meals have readable dated entries', () => {
  const save = fn('doorSaveJustOn');
  assert.match(save, /meals\[key\] = entry;[\s\S]*saveSpecialMeals\(meals\);/, 'a special meal with an event name');
  assert.match(save, /swaps\[key\] = entry;[\s\S]*saveMealSwaps\(swaps\);/, 'a one-date change without one');
  const published = json('special_meals.json');
  assert.ok(published && typeof published === 'object' && !Array.isArray(published), 'special_meals.json is an object');
  for (const [key, entry] of Object.entries(published)) {
    const m = /^(\d{4})-(\d{2})-(\d{2})-(lunch|dinner)$/.exec(key);
    assert.ok(m, 'a dated lunch or dinner key: ' + key);
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    assert.equal(d.toISOString().slice(0, 10), key.slice(0, 10), 'a real date: ' + key);
    assert.ok(entry && typeof entry === 'object' && !Array.isArray(entry), key + ': an entry object');
    assert.equal(typeof entry.specialName, 'string', key + ': specialName');
    assert.ok(entry.specialName.trim(), key + ': specialName is not empty');
    for (const f of ['veg', 'eventName']) if (entry[f] != null) assert.equal(typeof entry[f], 'string', key + ': ' + f);
    if (entry.allergens != null) assert.ok(Array.isArray(entry.allergens) && entry.allergens.every((a) => typeof a === 'string'), key + ': allergens');
    if (entry._flagsRaw != null) assert.ok(typeof entry._flagsRaw === 'object' && !Array.isArray(entry._flagsRaw), key + ': _flagsRaw');
    assert.doesNotThrow(() => ctx.resolveFlags(entry), key + ': its flags read');
  }
});
