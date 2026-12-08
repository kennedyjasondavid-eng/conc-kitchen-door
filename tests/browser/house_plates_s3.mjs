// tests/browser/house_plates_s3.mjs — 2026-12-08. A house plate that changed in the recipe book, slice s3 of the two-lists
// line (docs/DOOR_MEAL_PANEL_TWO_LISTS_PLAN_2026-12-07.md §6 T8; Jason, 2026-12-08: "Say so, follow CODEX").
// A meal keeps which house plate each plate row holds (_slots.alts.<plate>.housePlate { id, name, contains }). The
// plating sheet always prints the recipe as it is now; the record lets the meal say, when opened, that it changed.
// On the frozen publication, with the frozen Library of the nine (tests/fixtures/house_plates_library_2026-12-08.json)
// and made-up residents:
//   1 Save keeps the record for a house plate on a kitchen row and on the soft row, with no plate items (EXPO plans a
//     plate only from its items, so nothing new is planned);
//   2 reopened with the same Library: no line, nothing changed;
//   3 the recipe gains an allergen: the row says what it contains now and what it contained, with Got it; opening
//     changes nothing; the sheet already prints the new allergen; the warning list counts it; Got it is a change, Save
//     keeps the new record, and the line goes;
//   4 a change nobody answered stays across an unrelated Save;
//   5 the soft row: Got it also brings the plate ticks up to date;
//   6 a renamed plate (same recipe ID) offers Use the new name; until then the sheet reads it unverified; after, the box
//     holds the new name, the sheet reads it, and Save stores it;
//   7 a plate gone from the recipe book is named, with no button; with no recipe list read at all, nothing is said;
//   8 the names are escaped;
//   9 at 2000 and 390 px every published meal opens with nothing changed and no line;
//  10 no uncaught browser errors;
//  11 review fold (SHIP WITH FIXES): a plain entry of the soft or plain row keeps its record and says so too (P2-1);
//     a computer that never saw a removed plate name reads it UNVERIFIED from the saved record (P2-2); the
//     alternative plates merge plate by plate (A10); a recipe no longer marked is not called gone; a new label word for
//     the same allergen is no change.
// Nothing sent; no network.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
import { published } from '../helpers/published.mjs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass && detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 1200) : '')); };
const menu = published('menu_current.json').menu, overlay = published('menu_overlay.json');
const library = JSON.parse(fs.readFileSync('tests/fixtures/house_plates_library_2026-12-08.json','utf8'));
const roster = JSON.parse(fs.readFileSync('tests/fixtures/plain_plate_roster_2026-11-17.json','utf8'));
const BASA = 'Plain Basa Plate (Rice, Carrot and Zucchini)', TOFU = 'Plain Tofu Plate (Rice, Carrot and Zucchini)';
const variant = (fn) => { const fx = JSON.parse(JSON.stringify(library)); fn(fx.recipes); return fx; };
const withAllergen = (name, a) => variant((rs) => { const r = rs.find((x) => x.recipeName === name); r.allergens = r.allergens.concat([a]); r.door.allergens = r.door.allergens.concat([a]); });
const renamed = (name, to) => variant((rs) => { const r = rs.find((x) => x.recipeName === name); r.recipeName = to; r.door.recipeName = to; });
const without = (id) => variant((rs) => { rs.splice(rs.findIndex((x) => x.recipeId === id), 1); });
const browser = await chromium.launch();
async function boot(width) {
  const p = await browser.newPage({ viewport: { width, height: 900 }, hasTouch: width < 900 });
  p.on('pageerror', (e) => errors.push(width + ': ' + e.message));
  p.on('dialog', async (x) => { await x.accept(); });
  await p.route(/^https?:/, (r) => r.abort());
  await p.addInitScript(({ m, o }) => {
    localStorage.setItem('concUploadedMenu', JSON.stringify(m)); localStorage.setItem('concMenuBase', JSON.stringify(o));
    localStorage.setItem('concAltFlagSweepV1', 'done'); localStorage.setItem('concOperatorName', 'QA');
    localStorage.removeItem('concMenuShowEveryBox'); localStorage.removeItem('concMealSwaps');
    window.Chart = function () { return { destroy() {}, update() {} }; };
  }, { m: menu, o: overlay });
  await p.goto(pathToFileURL(source).href);
  await p.waitForFunction(() => typeof openMenuEdit === 'function');
  await p.evaluate(() => { window.publishAndSync = function () {}; REGISTRY_LIST.length = 0; anaphRooms = []; showScreen('menu-config'); });
  await p.waitForTimeout(300);
  return p;
}
const load = (p, fx) => p.evaluate((fx) => { _doorSharedLibrary = { _meta: { version: 1 }, recipes: fx.recipes }; _doorSharedLibrarySource = 'test-fixture'; _doorApplySharedRecipes(); }, fx);
const DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
const MEALS = []; for (const w of ['1', '2', '3', '4']) for (const d of DAYS) for (const per of ['breakfast', 'lunch', 'dinner']) MEALS.push([w, d, per]);
// What the meal looks like when opened: its rows lines, the stored house plate records, the gf section CONTAINS.
const look = (p, M) => p.evaluate(([w, d, per]) => {
  openMenuEdit(w, d, per);
  updateSlotSummary();
  const lines = {};
  document.querySelectorAll('.door-hp-change').forEach((el) => { lines[el.getAttribute('data-hp-key')] = { text: el.textContent, html: el.innerHTML, ack: !!el.querySelector('.door-hp-ack'), useNew: !!el.querySelector('.door-hp-use-new') }; });
  const dirty = doorMenuDraftIsDirty();
  const warn = (doorPlateWarnings().other || []).filter((x) => x.kind === 'house-plate-changed').length;
  const stored = doorStoredMenuDay(JSON.parse(localStorage.getItem('concMenuBase') || '{}'), w, d) || {};
  const alts = ((stored[per + '_slots'] || {}).alts) || null;
  const gfBox = (document.getElementById('mc-kalt-gfAlt') || {}).value;
  // What the sheet prints for the plate (doorSectionAllergenStr reads the same facts for a ready plate).
  return { lines, dirty, warn, alts, gfContains: gfBox ? doorTurnkeyAltLabel({ text: gfBox }) : null, gfBox };
}, M);
let MEAL = null;
try {
  const p = await boot(2000);
  await load(p, library);
  MEAL = await p.evaluate((MEALS) => {
    for (const [w, d, per] of MEALS) { if (per === 'breakfast') continue; openMenuEdit(w, d, per); const free = !ALT_MEALS.some((a) => a && String(a.text || '').trim()) && !ALT_MEALS_NONE && !String((document.getElementById('mc-kalt-gfAlt') || {}).value || '').trim(); closeMenuEdit(); if (free) return [w, d, per]; }
    return null;
  }, MEALS);
  check('0 a published lunch or dinner with no soft and no gluten-free plate named exists', !!MEAL, MEAL);
  // ── 1: Save keeps the record on a kitchen row and on the soft row ──
  const t1 = await p.evaluate(async ([w, d, per]) => {
    REGISTRY_LIST.push({ room: 'R9301', tags: ['Soft Meals'], rawRestriction: 'Soft Meals', section: '', restrictions: [], allergenFlags: [], accommodations: [], preferences: [], avoidances: [] });
    REGISTRY_LIST.push({ room: 'R9302', tags: ['GF'], rawRestriction: 'GF', section: 'Gluten Free', restrictions: ['GF'], allergenFlags: [], accommodations: [], preferences: [], avoidances: [] });
    openMenuEdit(w, d, per);
    doorAddPlateRow('gfAlt');
    updateSlotSummary();
    const gfPick = [...document.querySelector('.door-plate-pick[data-pick-target="gfAlt"] select').options].find((o) => o.textContent.startsWith('Plain Basa Plate (Rice'));
    const usedGf = doorUsePlainPlate('gfAlt', gfPick.value);
    renderAltMealsSection();
    const softPick = [...document.getElementById('door-soft-ready').options].find((o) => o.textContent.startsWith('Plain Tofu Plate (Rice'));
    const usedSoft = doorSoftStart('ready', softPick.value);
    const saved = await saveMenuEdit();
    const stored = doorStoredMenuDay(JSON.parse(localStorage.getItem('concMenuBase') || '{}'), w, d) || {};
    closeMenuEdit();
    return { usedGf, usedSoft, saved, alts: ((stored[per + '_slots'] || {}).alts) || null };
  }, MEAL);
  check('1a both plates used and saved', t1.usedGf === true && t1.usedSoft === true && t1.saved !== false, t1);
  check('1b the gluten-free row keeps its house plate record: recipe ID, name, what it contains',
    JSON.stringify(t1.alts && t1.alts.gfAlt) === JSON.stringify({ housePlate: { id: 'plain-basa-with-rice-carrot-and-zucchini', name: BASA, contains: ['Fish'] } }), t1.alts);
  check('1c the soft row keeps its record too', JSON.stringify(t1.alts && t1.alts.soft) === JSON.stringify({ housePlate: { id: 'plain-tofu-with-rice-carrot-and-zucchini', name: TOFU, contains: ['Soy'] } }), t1.alts);
  check('1d no plate items are stored, so EXPO (which plans a plate only from its items) plans nothing new', t1.alts && Object.values(t1.alts).every((x) => !('items' in x)), t1.alts);
  // ── 2: same Library, nothing said, nothing changed ──
  const t2 = await look(p, MEAL);
  check('2 reopened with the same recipe book: no line, nothing changed', Object.keys(t2.lines).length === 0 && t2.dirty === false && t2.warn === 0, t2);
  await p.evaluate(() => closeMenuEdit());
  // ── 3: the basa plate gains Soy in the recipe book ──
  await load(p, withAllergen(BASA, 'Soy (Sauce)'));
  const t3 = await look(p, MEAL);
  const l3 = t3.lines.gfAlt || {};
  check('3a the gluten-free row says what the plate contains now and what it contained, with Got it',
    /changed in the recipe book/.test(l3.text || '') && /now contains Fish, Soy \(it contained Fish\)/.test(l3.text || '') && l3.ack === true && !t3.lines.soft, t3.lines);
  check('3b opening changes nothing', t3.dirty === false, t3);
  check('3c the sheet already prints the new allergen', /SOY/.test(t3.gfContains || '') && /FISH/.test(t3.gfContains || ''), t3.gfContains);
  check('3d the warning list counts the line', t3.warn === 1, t3.warn);
  // ── 4: an unrelated Save keeps the change unanswered ──
  const t4 = await p.evaluate(async ([w, d, per]) => {
    const stillThere = !!document.querySelector('.door-hp-change[data-hp-key="gfAlt"]');
    doorAddPlateRow('diabeticAlt');
    const box = document.getElementById('mc-kalt-diabeticAlt'); box.value = 'Whole wheat wrap'; box.dispatchEvent(new Event('input'));
    updateSlotSummary();
    const saved = await saveMenuEdit();
    const stored = doorStoredMenuDay(JSON.parse(localStorage.getItem('concMenuBase') || '{}'), w, d) || {};
    closeMenuEdit();
    return { stillThere, saved, gf: (((stored[per + '_slots'] || {}).alts) || {}).gfAlt };
  }, MEAL);
  check('4 an unrelated Save keeps the old record, so the change is still asked about', t4.stillThere && t4.saved !== false && JSON.stringify(t4.gf) === JSON.stringify({ housePlate: { id: 'plain-basa-with-rice-carrot-and-zucchini', name: BASA, contains: ['Fish'] } }), t4);
  const t4b = await look(p, MEAL);
  check('4b reopened, the line is still there', !!t4b.lines.gfAlt, t4b.lines);
  // ── 3 (cont): Got it is a change; Save keeps the new record; the line goes ──
  const t3e = await p.evaluate(async ([w, d, per]) => {
    const ok = doorHousePlateAck('gfAlt');
    const dirty = doorMenuDraftIsDirty();
    const gone = !document.querySelector('.door-hp-change[data-hp-key="gfAlt"]');
    const saved = await saveMenuEdit();
    const stored = doorStoredMenuDay(JSON.parse(localStorage.getItem('concMenuBase') || '{}'), w, d) || {};
    closeMenuEdit();
    return { ok, dirty, gone, saved, gf: (((stored[per + '_slots'] || {}).alts) || {}).gfAlt };
  }, MEAL);
  check('3e Got it takes the line away and is a change to save', t3e.ok === true && t3e.dirty === true && t3e.gone === true, t3e);
  check('3f Save keeps what the plate contains now', t3e.saved !== false && JSON.stringify(t3e.gf) === JSON.stringify({ housePlate: { id: 'plain-basa-with-rice-carrot-and-zucchini', name: BASA, contains: ['Fish', 'Soy'] } }), t3e);
  const t3g = await look(p, MEAL);
  check('3g reopened, no line and nothing changed', Object.keys(t3g.lines).length === 0 && t3g.dirty === false, t3g);
  await p.evaluate(() => closeMenuEdit());
  // ── 5: the soft row; Got it brings the plate ticks up to date ──
  await load(p, withAllergen(TOFU, 'Sesame (Oil)'));
  const t5 = await look(p, MEAL);
  check('5a the soft row says its plate changed', /now contains Sesame, Soy \(it contained Soy\)/.test((t5.lines.soft || {}).text || ''), t5.lines);
  const t5b = await p.evaluate(async ([w, d, per]) => {
    const ok = doorHousePlateAck('soft');
    const soft = ALT_MEALS.find((a) => a.type === 'soft');
    const flags = { ...(soft.flags || {}) };
    await saveMenuEdit();
    const stored = doorStoredMenuDay(JSON.parse(localStorage.getItem('concMenuBase') || '{}'), w, d) || {};
    closeMenuEdit();
    const am = (stored[per + '_altMeals'] || []).find((a) => a.type === 'soft') || {};
    return { ok, flags, storedFlags: am.flags || {}, rec: (((stored[per + '_slots'] || {}).alts) || {}).soft };
  }, MEAL);
  check('5b Got it on the soft row brings its ticks up to date (Sesame and Soy) and Save keeps them', t5b.ok && t5b.flags.hasSesame === true && t5b.flags.hasSoy === true && t5b.storedFlags.hasSesame === true
    && JSON.stringify(t5b.rec) === JSON.stringify({ housePlate: { id: 'plain-tofu-with-rice-carrot-and-zucchini', name: TOFU, contains: ['Sesame', 'Soy'] } }), t5b);
  // ── 6: a renamed plate (same recipe ID) ──
  const NEW = 'Plain Basa Plate (Rice, Carrots and Zucchini)';
  await load(p, renamed(BASA, NEW));
  const t6 = await look(p, MEAL);
  const l6 = t6.lines.gfAlt || {};
  check('6a a renamed plate offers Use the new name, and says the sheet reads it unverified until then', l6.useNew === true && l6.ack === false && /is now “Plain Basa Plate \(Rice, Carrots and Zucchini\)”/.test(l6.text || '') && /not verified/.test(l6.text || ''), t6.lines);
  check('6b until then the sheet reads the plate as unverified (never nothing)', /^UNVERIFIED/.test(t6.gfContains || ''), t6.gfContains);
  const t6c = await p.evaluate(async ([w, d, per]) => {
    const ok = doorHousePlateUseNew('gfAlt');
    const box = document.getElementById('mc-kalt-gfAlt').value;
    const saved = await saveMenuEdit();
    const stored = doorStoredMenuDay(JSON.parse(localStorage.getItem('concMenuBase') || '{}'), w, d) || {};
    closeMenuEdit();
    return { ok, box, saved, words: stored[per + '_gfAlt'], gf: (((stored[per + '_slots'] || {}).alts) || {}).gfAlt, contains: doorTurnkeyAltLabel({ text: stored[per + '_gfAlt'] }) };
  }, MEAL);
  check('6c Use the new name puts it in the box; Save stores it and its record; the sheet reads the plate again', t6c.ok === true && t6c.box === NEW && t6c.saved !== false && t6c.words === NEW
    && JSON.stringify(t6c.gf) === JSON.stringify({ housePlate: { id: 'plain-basa-with-rice-carrot-and-zucchini', name: NEW, contains: ['Fish'] } }) && /FISH/.test(t6c.contains || '') && !/UNVERIFIED/.test(t6c.contains || ''), t6c);
  // ── 7: gone from the recipe book; no recipe list read ──
  await load(p, without('plain-basa-with-rice-carrot-and-zucchini'));
  const t7 = await look(p, MEAL);
  const l7 = t7.lines.gfAlt || {};
  check('7a a plate gone from the recipe book is named, with no button, and opening changes nothing', /no longer in the recipe book/.test(l7.text || '') && !l7.ack && !l7.useNew && t7.dirty === false, t7.lines);
  await p.evaluate(() => closeMenuEdit());
  await load(p, roster);
  const t7b = await look(p, MEAL);
  check('7b with no house plate on the recipe list (none read), nothing is said', Object.keys(t7b.lines).length === 0 && t7b.dirty === false, t7b.lines);
  await p.evaluate(() => closeMenuEdit());
  // ── 8: escaping ──
  await load(p, variant((rs) => { const r = rs.find((x) => x.recipeName === NEW) || rs.find((x) => x.recipeId === 'plain-basa-with-rice-carrot-and-zucchini'); r.recipeName = 'Basa <img src=x onerror=alert(1)>'; r.door.recipeName = r.recipeName; }));
  const t8 = await look(p, MEAL);
  check('8 a name is escaped in the line', /&lt;img/.test((t8.lines.gfAlt || {}).html || '') && !/<img/.test((t8.lines.gfAlt || {}).html || ''), t8.lines);
  await p.evaluate(() => { closeMenuEdit(); });
  // ── 11 (review fold) ──
  await load(p, without('plain-basa-with-rice-carrot-and-zucchini'));
  const t11b = await p.evaluate((NEW) => {
    localStorage.removeItem('concHousePlateNames');
    _doorHpMenuNames = { at: 0, names: [] };
    return { known: doorHousePlateKnownName(NEW), label: doorTurnkeyAltLabel({ text: NEW }) };
  }, 'Plain Basa Plate (Rice, Carrots and Zucchini)');
  check('11b a computer that never saw a removed plate name reads it UNVERIFIED from the saved record, never nothing', !!t11b.known && /^UNVERIFIED/.test(t11b.label || ''), t11b);
  await load(p, variant((rs) => { const r = rs.find((x) => x.recipeName === BASA); delete r.plateFor; delete r.door.plateFor; }));
  const t11c = await p.evaluate(() => doorHousePlateChange({ id: 'plain-basa-with-rice-carrot-and-zucchini', name: 'Plain Basa Plate (Rice, Carrot and Zucchini)', contains: ['Fish'] }, 'Plain Basa Plate (Rice, Carrot and Zucchini)', doorHousePlates()));
  check('11c a recipe no longer marked as a house plate is not called gone', t11c && t11c.kind === 'unmarked', t11c);
  const t11d = await p.evaluate(() => {
    const plates = [{ recipeId: 'x', recipeName: 'X Plate', plateFor: ['soft'], allergens: ['Dairy (Cheese)'] }];
    return { same: doorHousePlateChange({ id: 'x', name: 'X Plate', contains: ['Milk'] }, 'X Plate', plates), more: doorHousePlateChange({ id: 'x', name: 'X Plate', contains: ['Milk'] }, 'X Plate', [{ ...plates[0], allergens: ['Dairy (Cheese)', 'Eggs'] }]) };
  });
  check('11d a new label word for the same allergen is no change; a new allergen is', t11d.same === null && t11d.more && t11d.more.kind === 'changed', t11d);
  const t11e = await p.evaluate(() => {
    const hp = { id: 'a', name: 'A', contains: [] };
    const base = { lunch: 'x', lunch_slots: { alts: { soft: { items: [{ mode: 'own', manual: 'Rice', flags: {} }] } } } };
    const mine = { lunch: 'x', lunch_slots: { alts: { soft: { items: [{ mode: 'own', manual: 'Rice', flags: {} }] }, gfAlt: { housePlate: hp } } } };
    const theirs = { lunch: 'x', lunch_slots: { alts: { soft: { items: [{ mode: 'own', manual: 'Pasta', flags: {} }] } } } };
    return doorMergeMeal3('lunch', base, mine, theirs);
  });
  check('11e two computers: a house plate record on one plate and items changed on another merge with no clash', t11e.ok === true && JSON.stringify(t11e.fields.lunch_slots.alts) === JSON.stringify({ soft: { items: [{ mode: 'own', manual: 'Pasta', flags: {} }] }, gfAlt: { housePlate: { id: 'a', name: 'A', contains: [] } } }), t11e);
  await load(p, library);
  const t11a = await p.evaluate(async ([w, d, per]) => {
    openMenuEdit(w, d, per);
    ALT_MEALS.push({ text: '', type: 'plain', flags: {} });
    const i = ALT_MEALS.length - 1;
    renderAltMealsSection(); updateSlotSummary();
    const pick = doorPlainPlateRoster(i).find((x) => x.label === 'Plain Chicken Leg Plate (Rice, Carrot and Zucchini)');
    const used = doorUsePlainPlate(i, pick && pick.id);
    await saveMenuEdit();
    const stored = doorStoredMenuDay(JSON.parse(localStorage.getItem('concMenuBase') || '{}'), w, d) || {};
    closeMenuEdit();
    return { used, rec: (((stored[per + '_slots'] || {}).alts) || {}).plain_0 };
  }, MEAL);
  check('11a a plain entry keeps its house plate record', t11a.used === true && t11a.rec && t11a.rec.housePlate && t11a.rec.housePlate.name === 'Plain Chicken Leg Plate (Rice, Carrot and Zucchini)', t11a);
  await load(p, withAllergen('Plain Chicken Leg Plate (Rice, Carrot and Zucchini)', 'Mustard (Rub)'));
  const t11f = await look(p, MEAL);
  check('11f and says so when the plate changes', /now contains Mustard \(it contained nothing on the allergen list\)/.test((t11f.lines.plain_0 || {}).text || '') && t11f.dirty === false, t11f.lines);
  await p.evaluate(() => { closeMenuEdit(); REGISTRY_LIST.length = 0; });
  await p.close();
  // ── 9: every published meal opens with nothing changed and no line ──
  for (const width of [2000, 390]) {
    const q = await boot(width);
    await load(q, library);
    const bad = await q.evaluate((MEALS) => { const out = []; for (const [w, d, per] of MEALS) { openMenuEdit(w, d, per); updateSlotSummary(); if (doorMenuDraftIsDirty() || document.querySelector('.door-hp-change')) out.push(w + d + per); closeMenuEdit(); } return out; }, MEALS);
    check('9 at ' + width + ' px every published meal opens with nothing changed and no line', bad.length === 0, bad);
    await q.close();
  }
} finally {
  await browser.close();
}
check('10 no uncaught browser errors', errors.length === 0, errors);
const failed = results.filter((r) => !r.pass);
console.log('house_plates_s3: ' + (results.length - failed.length) + '/' + results.length + ' passed');
process.exit(failed.length ? 1 : 0);
