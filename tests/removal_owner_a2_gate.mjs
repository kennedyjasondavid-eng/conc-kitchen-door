// tests/removal_owner_a2_gate.mjs — the allergen-removal question names a likely owner (A2, 2026-11-28).
// HOUSE walkthrough fix plan (conc-kitchen-house docs/HOUSE_WALKTHROUGH_FIX_PLAN_2026-11-28.md §3 A2, P1-1 interim;
// friction log 21, 32, 47, 48). A meal's allergens sat on its main dish, so replacing or linking the main took off
// allergens a side still carried (the broccoli's Brassicas, the creamy coleslaw's Dairy), and the question only offered
// Keep or Take off, with nothing to say which dish had them.
//   1. doorRemovalOwners: a dish still on the regular plate whose words or linked recipe name the allergen owns it; a
//      typed owner is preferred; an allergen nothing names has no owner
//   2. Wk2 WED lunch (Oven Fried Chicken replaced by Butter Chicken): Brassicas moves to the typed Broccoli, never offered off
//   3. Wk3 MON lunch (Suya Chicken Skewers linked): Dairy and Brassicas go to Creamy Coleslaw with no Take-off; Egg has
//      no owner and keeps Keep as the default; a linked owner keeps the allergen and names its recipe to check
//   4. Save asks the owner question first and writes the typed owner's tick; "You linked … to its recipe"; What changes
//      and the plate summary draw the default answers (kept)
// Frozen fixtures: Wk2 WED and Wk3 MON lunch as published in menu_current.json on 2026-11-28. Authored to fail on main
// deca215 (1–4). Env: A2_HTML (another index.html).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(process.env.A2_HTML || new URL('../index.html', import.meta.url), 'utf8');
function between(a, b) { const s = html.indexOf(a); assert.ok(s >= 0, 'missing ' + a); const e = html.indexOf(b, s); assert.ok(e > s, 'missing ' + b); return html.slice(s, e); }
function fn(name) { return between('function ' + name + '(', '\n}\n') + '\n}\n'; }
const has = (name) => html.includes('function ' + name + '(');
const out = (v) => JSON.parse(JSON.stringify(v));

// Frozen recipe allergens the two cases read (CODEX feed, 2026-11-28: Butter Chicken lists Milk and coconut; the gate's
// stand-in Suya record lists Peanuts only).
const RECIPES = [
  { recipeName: 'Butter Chicken', recipeId: 'butter-chicken', allergens: ['Milk (Cream, Butter)', 'Tree Nuts (Coconut, Coconut Milk)'] },
  { recipeName: 'Suya Chicken Skewers', recipeId: 'suya-chicken-skewers', allergens: ['Peanuts (Suya Spice)'] },
  { recipeName: 'House Coleslaw', recipeId: 'house-coleslaw', allergens: ['Egg (Mayonnaise)', 'Mustard (Mayonnaise)'] },
];

function box() {
  const sb = { console, MEAL_SLOT_STATE: {}, DOOR_RECIPE_DATA: RECIPES,
    FLAG_DEFS: [{ key: 'hasBrassicas', label: 'Brassicas' }, { key: 'hasDairy', label: 'Dairy' }, { key: 'hasEgg', label: 'Egg' }] };
  vm.createContext(sb);
  const src = [between('const HUB_ALLERGEN_MAP', '\nfunction hubAllergenToFlags('), fn('hubAllergenToFlags'),
    between('const DOOR_BRASSICA_RE', '\n'), fn('nameDetectFlags'), fn('doorRexPieceFlags'),
    'function doorSlotRecipesToday(s) { return DOOR_RECIPE_DATA.filter(r => r.recipeName === s.recipeName); }'];
  if (has('doorRemovalOwners')) src.push(between('const DOOR_REGULAR_BOX_IDS', '\nfunction doorRemovalQuestion('));
  src.push(fn('doorRemovalQuestion'));
  vm.runInContext(src.join('\n'), sb, { filename: 'index.html#a2', timeout: 5000 });
  return sb;
}

test('1. doorRemovalOwners: words or a linked recipe name the owner; typed preferred; nothing named, no owner', () => {
  assert.ok(has('doorRemovalOwners'), 'doorRemovalOwners');
  const sb = box();
  sb.MEAL_SLOT_STATE = { main: { recipeName: 'Butter Chicken', flags: { hasDairy: true } }, starch: { manual: 'Sweet Potato Biscuit', flags: { hasGluten: true } },
    vegside: { manual: 'Broccoli', flags: {} }, xtra: { recipeName: 'House Coleslaw', flags: {} } };
  const o = out(vm.runInContext('doorRemovalOwners(["hasBrassicas", "hasEgg", "hasCorn"])', sb));
  assert.deepEqual(o.hasBrassicas, { id: 'vegside', name: 'Broccoli', linked: false, recipe: '', how: 'words', always: true });
  assert.equal(o.hasEgg.id, 'xtra', 'a linked recipe that lists it owns it'); assert.equal(o.hasEgg.linked, true); assert.equal(o.hasEgg.how, 'recipe');
  assert.equal(o.hasCorn, undefined, 'nothing names Corn');
});

test('2. Wk2 WED lunch: Brassicas moves to the typed Broccoli by default and is never offered off (the menu reader reads it)', () => {
  const sb = box();
  // After Oven Fried Chicken (which carried the meal's Brassicas) is relinked to Butter Chicken.
  sb.MEAL_SLOT_STATE = { main: { recipeName: 'Butter Chicken', flags: { hasDairy: true, hasTreeNuts: true, hasCoconut: true } },
    starch: { manual: 'Sweet Potato Biscuit', flags: { hasGluten: true } }, vegside: { manual: 'Broccoli', flags: {} } };
  const owners = out(vm.runInContext('doorRemovalOwners(["hasBrassicas", "hasEgg", "hasCorn"])', sb));
  assert.equal(owners.hasBrassicas.name, 'Broccoli');
  const q = out(vm.runInContext('doorOwnerQuestion(["hasBrassicas"], ' + JSON.stringify(owners) + ')', sb));
  assert.equal(q.goLabel, 'Move them', 'Move is the default');
  assert.match(q.items[0], /Brassicas: moves to “Broccoli” \(its name says so\)/);
  // Brassicas is read from the dish name at the meal level on every meal (the menu reader), so it is owned outright: no
  // way out from here, and the question says to change the dish.
  assert.equal(q.altLabel, undefined);
  assert.match(q.lines.join(' '), /change that dish or its recipe/);
});

test('3. Wk3 MON lunch: Dairy and Brassicas go to Creamy Coleslaw; a recipe that lists it owns it outright; Egg keeps Keep', () => {
  const sb = box();
  sb.MEAL_SLOT_STATE = { main: { recipeName: 'Suya Chicken Skewers', flags: { hasPeanuts: true } }, starch: { manual: 'Creamy Coleslaw', flags: {} } };
  const owners = out(vm.runInContext('doorRemovalOwners(["hasDairy", "hasBrassicas", "hasEgg"])', sb));
  assert.equal(owners.hasDairy.name, 'Creamy Coleslaw', '"creamy" reads as Dairy');
  assert.equal(owners.hasBrassicas.name, 'Creamy Coleslaw', '"slaw" reads as Brassicas');
  assert.equal(owners.hasEgg, undefined, 'nothing DOOR can read names Egg');
  // Review fold (P1): Dairy read from "creamy" alone can be wrong ("Butternut Squash" reads as butter), so it has a way
  // out, said about the dish. Brassicas from "slaw" is read by the menu reader too: owned outright.
  const q = out(vm.runInContext('doorOwnerQuestion(["hasDairy"], ' + JSON.stringify(owners) + ')', sb));
  assert.equal(q.goLabel, 'Move them');
  assert.equal(q.altLabel, '“Creamy Coleslaw” doesn’t have it: take it off', 'the only way off says the dish does not have it');
  assert.equal(owners.hasBrassicas.always, true);
  assert.equal(out(vm.runInContext('doorOwnerQuestion(["hasBrassicas"], ' + JSON.stringify(owners) + ')', sb)).altLabel, undefined);
  const plain = out(vm.runInContext('doorRemovalQuestion(["hasEgg"])', sb));
  assert.equal(plain.goLabel, 'Keep them', 'no owner: Keep is the default'); assert.equal(plain.altLabel, 'Take them off');
  // A linked owner: no Move; the allergen stays and the question names the CODEX record to check.
  const linked = { hasDairy: { id: 'starch', name: 'Coleslaw', linked: true, recipe: 'House Coleslaw', how: 'words' } };
  const lq = out(vm.runInContext('doorOwnerQuestion(["hasDairy"], ' + JSON.stringify(linked) + ')', sb));
  assert.equal(lq.goLabel, 'Keep them');
  assert.match(lq.items[0], /its name says so, but its CODEX recipe “House Coleslaw” does not list it; check that recipe/);
  // Review fold (P2): a recipe that lists it owns it outright, said so, with no way off from here.
  const rq = out(vm.runInContext('doorOwnerQuestion(["hasEgg"], { hasEgg: { id: "xtra", name: "Coleslaw", linked: true, recipe: "House Coleslaw", how: "recipe" } })', sb));
  assert.match(rq.items[0], /its CODEX recipe “House Coleslaw” lists it/); assert.equal(rq.altLabel, undefined);
  // A dish someone said does not have it is never its owner by its words again (no loop).
  sb.MEAL_SLOT_STATE = { main: { recipeName: 'Suya Chicken Skewers', flags: {} }, starch: { manual: 'Butternut Squash', flags: {}, notIn: ['hasDairy'] } };
  assert.equal(out(vm.runInContext('doorRemovalOwners(["hasDairy"])', sb)).hasDairy, undefined);
});

test('4. Save asks the owner question first and writes a typed owner tick; linked wording; the draft draws kept', () => {
  const save = between('async function saveMenuEdit(', '\n}\n');
  const a = save.indexOf('doorOwnerQuestion(_group, _owners)'), b = save.indexOf('doorRemovalQuestion(_removed)');
  assert.ok(a > 0 && b > a, 'the owner question comes before the plain removal question');
  assert.match(save, /if \(!o\.linked && box\) MEAL_SLOT_STATE\[o\.id\] = \{ \.\.\.box, flags: \{ \.\.\.\(box\.flags \|\| \{\}\), \[k\]: true \}, moved:/, 'a typed owner takes the tick, marked moved');
  assert.match(save, /notIn: \[\.\.\.new Set\(\[\.\.\.\(box\.notIn \|\| \[\]\), k\]\)\]/, 'the way out records the answer on the dish');
  assert.match(save, /const _removed = _removedAll\.filter\(k => !_owners\[k\]\);/, 'an owned allergen is never in the plain removal question');
  // A moved tick is not an answer to what the dish contains (S3); notIn and moved are saved with the dish.
  const s3 = { console, FLAG_DEFS: [{ key: 'hasBrassicas' }, { key: 'hasDairy' }] }; vm.createContext(s3); vm.runInContext(fn('doorTypedDishUnanswered'), s3);
  assert.equal(vm.runInContext('doorTypedDishUnanswered({ manual: "Broccoli", flags: { hasBrassicas: true }, moved: ["hasBrassicas"] }, "vegside")', s3), true);
  assert.equal(vm.runInContext('doorTypedDishUnanswered({ manual: "Broccoli", flags: { hasBrassicas: true } }, "vegside")', s3), false);
  assert.match(fn('_buildSlotSnapshot'), /snap\[d\.id\]\.notIn = s\.notIn\.slice\(\)/); assert.match(fn('_buildSlotSnapshot'), /snap\[d\.id\]\.moved = /);
  const sb = { console, FLAG_DEFS: [] }; vm.createContext(sb); vm.runInContext(fn('doorTicksQuestion'), sb);
  const q = out(vm.runInContext('doorTicksQuestion({ oldMain: "Suya Chicken Skewers", newMain: "Suya Chicken Skewers", sameDish: true, linked: true }, ["hasPork"])', sb));
  assert.match(q.lines[0], /You linked “Suya Chicken Skewers” to its recipe\./);
  const q2 = out(vm.runInContext('doorTicksQuestion({ oldMain: "Suya", newMain: "suya", sameDish: true, linked: false }, ["hasPork"])', sb));
  assert.doesNotMatch(q2.lines[0], /linked/, 'only a real link reads as linked');
  const sum = fn('updateSlotSummary');
  assert.match(sum, /_askedOff\.forEach\(k => \{ flags\[k\] = true; \}\);/, 'the whole summary draws the default answers');
  assert.match(fn('doorWhatChangesHTML'), /Save will ask about/, 'What changes says what Save will ask');
});
