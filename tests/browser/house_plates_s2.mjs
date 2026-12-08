// tests/browser/house_plates_s2.mjs — 2026-12-08. House plates in a DOOR meal, slice s2 of the two-lists line
// (docs/DOOR_MEAL_PANEL_TWO_LISTS_PLAN_2026-12-07.md §6; Jason, 2026-12-08: "Whole-plate recipes", "Bracketed names").
// A house plate is a CODEX recipe of the whole plate whose door block names the plates it suits (door.plateFor).
// On the frozen publication, with a frozen copy of the Library's nine house plates (tests/fixtures/
// house_plates_library_2026-12-08.json) and made-up residents:
//   1 the reader: plateFor is carried, cleaned; the nine are house plates; an ordinary recipe is not;
//   2 with no house plate on the list (the old roster fixture), the picker is the built-in nine, as before;
//   3 the soft row's A ready plate lists the house plates that suit it first, each with what it contains and a fit line;
//     a plate a resident this row seats cannot eat is refused (disabled, "not for room …") and never used;
//   4 a house plate used on the soft row writes its recipe name as the plate; the sheet reads it as one dish (routing
//     components, the soft section CONTAINS from the recipe) after Save;
//     no plate items are stored (_slots.alts), so EXPO, which plans a plate only from its items, plans nothing new;
//   5 a kitchen row (gluten free) lists the house plates, with the link to change them in CODEX;
//   6 a house plate whose label is not checked is listed "not available" and cannot be chosen;
//   7 at 2000 and 390 px every published meal opens with nothing changed while the house plates are loaded;
//   8 no uncaught browser errors;
//   9 review fold (FIX FIRST): the anaphylactic row reads each resident as containment does and never says fits all; a
//     label marked not checked is not available; a saved house plate the list no longer holds reads UNVERIFIED; a house
//     plate typed by hand is held at Save like one picked.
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
// A lunch or dinner with no soft or plain plate named, so Start from offers A ready plate and the soft plate is ours.
let MEAL = null;
try {
  const p = await boot(2000);
  // ── 2: no house plates on the list: the built-in nine ──
  await load(p, roster);
  const t2 = await p.evaluate(() => ({ house: doorHousePlates().length, roster: doorPlainPlateRoster(0).map((x) => x.id) }));
  check('2 with no house plate on the list the picker is the built-in nine, as before', t2.house === 0 && t2.roster.length === 9 && t2.roster.includes('chicken-rice') && t2.roster.every((id) => !/^house:/.test(id)), t2);
  // ── 1: the reader ──
  await load(p, library);
  const t1 = await p.evaluate(() => {
    const rec = doorSharedDoorRecord({ recipeName: 'A', door: { recipeName: 'A', category: 'protein', stream: 'regular', allergens: ['None'], recipeId: 'a', plateFor: ['plain', 'soft', 'Soft', 'bogus', 'gf'] } });
    const none = doorSharedDoorRecord({ recipeName: 'B', door: { recipeName: 'B', category: 'protein', allergens: ['None'], plateFor: [] } });
    const hp = doorHousePlates();
    return { pf: rec.plateFor, none: 'plateFor' in none, names: hp.map((r) => r.recipeName).sort(), plainChicken: !!doorHousePlateNamed('Plain Chicken Leg'),
      parts: doorTurnkeyPlateParts('Plain Basa Plate (Rice, Carrot and Zucchini)'), split: doorSplitDishes('Plain Basa Plate (Rice, Carrot and Zucchini)') };
  });
  check('1a the reader keeps the known plate keys, once each, in the one order', JSON.stringify(t1.pf) === JSON.stringify(['soft', 'plain', 'gf']) && t1.none === false, t1);
  check('1b the nine are house plates; an ordinary recipe is not', t1.names.length === 9 && t1.names.every((n) => / Plate \(/.test(n)) && t1.plainChicken === false, t1.names);
  check('1c a house plate named exactly is one ready dish (its whole name), and the routing split keeps it whole', JSON.stringify(t1.parts) === JSON.stringify(['Plain Basa Plate (Rice, Carrot and Zucchini)'])
    && JSON.stringify(t1.split) === JSON.stringify(['Plain Basa Plate (Rice, Carrot and Zucchini)']), t1);
  // Find a lunch or dinner with no soft or plain plate named.
  MEAL = await p.evaluate((MEALS) => {
    for (const [w, d, per] of MEALS) { if (per === 'breakfast') continue; openMenuEdit(w, d, per); if (!ALT_MEALS.some((a) => a && String(a.text || '').trim()) && !ALT_MEALS_NONE) { closeMenuEdit(); return [w, d, per]; } closeMenuEdit(); }
    return null;
  }, MEALS);
  check('0 a published lunch or dinner with no soft plate named exists', !!MEAL, MEAL);
  // ── 3: the soft row lists the house plates, with fit lines and refusal ──
  const t3 = await p.evaluate(([w, d, per]) => {
    REGISTRY_LIST.push({ room: 'R9001', tags: ['Soft Meals', 'No Fish'], rawRestriction: 'Soft Meals, No Fish', section: '' });
    openMenuEdit(w, d, per);
    updateSlotSummary();
    renderAltMealsSection();
    const sel = document.getElementById('door-soft-ready');
    const opts = sel ? [...sel.options].filter((o) => o.value).map((o) => ({ v: o.value, t: o.textContent, off: o.disabled })) : [];
    const basa = opts.find((o) => /Plain Basa Plate \(Rice/.test(o.t));
    const tofu = opts.find((o) => /Plain Tofu Plate \(Rice/.test(o.t));
    const before = ALT_MEALS.map((a) => a.text).join('|');
    const refusedUse = doorSoftStart('ready', basa && basa.v);
    const after = ALT_MEALS.map((a) => a.text).join('|');
    return { n: opts.length, basa, tofu, refusedUse, unchanged: before === after };
  }, MEAL);
  check('3a A ready plate lists the nine house plates (no built-in ones)', t3.n === 9, t3);
  check('3b each says what it contains and whether the soft residents fit', t3.tofu && /contains Soy/.test(t3.tofu.t) && /fits all 1/.test(t3.tofu.t) && !t3.tofu.off, t3.tofu);
  check('3c a plate a seated resident cannot eat is refused: disabled, named, never used', t3.basa && t3.basa.off && /not for room R9001 \(No Fish\)/.test(t3.basa.t) && t3.refusedUse === false && t3.unchanged, t3);
  // ── 4: using a house plate on the soft row; Save; the sheet reads it ──
  const t4 = await p.evaluate(async ([w, d, per]) => {
    const sel = document.getElementById('door-soft-ready');
    const tofu = [...sel.options].find((o) => /Plain Tofu Plate \(Rice/.test(o.textContent));
    const used = doorSoftStart('ready', tofu.value);
    const soft = ALT_MEALS.find((a) => a.type === 'soft');
    const text = soft && soft.text;
    const label = doorTurnkeyAltLabel(soft);
    await saveMenuEdit();
    const pd = computePlatingData(per, w, d);
    const s = pd.sections.find((x) => x.rule.key === 'soft');
    const contains = s ? doorSectionAllergenStr(s, pd) : null;
    const comps = buildRoutingByMealJSON();
    const wk = comps.routing || comps; const slot = wk[w] && wk[w][d] && wk[w][d][per];
    const stored = doorStoredMenuDay(JSON.parse(localStorage.getItem('concMenuBase') || '{}'), w, d) || {};
    const alts = ((stored[per + '_slots'] || {}).alts) || null;
    return { alts, altMeals: stored[per + '_altMeals'], used, text, label, contains, softRooms: s ? s.residents.map((r) => r.room) : [], comp: slot && slot._components ? Object.keys(slot._components).filter((k) => /Plate \(/.test(k)) : [] };
  }, MEAL);
  check('4a Use writes the house plate recipe name as the soft plate', t4.used === true && t4.text === 'Plain Tofu Plate (Rice, Carrot and Zucchini)', t4);
  check('4b the editor reads its Contains from the recipe (SOY)', t4.label === 'SOY', t4);
  check('4c after Save the sheet seats the soft resident on it and prints the recipe allergens', t4.softRooms.includes('R9001') && t4.contains === 'SOY', t4);
  // Re-pinned 2026-12-08 (two lists s3): the soft row also keeps its house plate record (no plate items), so alts holds
  // only { soft: { housePlate } }.
  check('4e Save stores the plate as the soft entry words and ticks, with no plate items, so EXPO plans no new job (as for the built-in nine)',
    t4.alts && JSON.stringify(Object.keys(t4.alts)) === '["soft"]' && !('items' in t4.alts.soft) && !!t4.alts.soft.housePlate && Array.isArray(t4.altMeals) && t4.altMeals.some((a) => a.type === 'soft' && a.text === 'Plain Tofu Plate (Rice, Carrot and Zucchini)' && a.flags && a.flags.hasSoy === true), t4);
  check('4d the routing file counts the plate as one dish under its whole name', t4.comp.length === 1 && t4.comp[0] === 'Plain Tofu Plate (Rice, Carrot and Zucchini)', t4);
  // ── 5: a kitchen row lists the house plates, with the CODEX link ──
  const t5 = await p.evaluate(([w, d, per]) => {
    openMenuEdit(w, d, per);
    doorAddPlateRow('gfAlt');
    updateSlotSummary();
    const pick = document.querySelector('#mc-kitchen-alt-fields .door-plate-pick[data-pick-target="gfAlt"]');
    const sel = pick && pick.querySelector('select');
    const groups = sel ? [...sel.querySelectorAll('optgroup')].map((g) => g.label) : [];
    const link = pick && pick.querySelector('a.door-house-plates-link');
    const chicken = sel && [...sel.options].find((o) => /Plain Chicken Leg Plate \(Rice/.test(o.textContent));
    const ok = chicken ? doorUsePlainPlate('gfAlt', chicken.value) : false;
    const val = (document.getElementById('mc-kalt-gfAlt') || {}).value;
    closeMenuEdit();
    return { groups, link: link && link.getAttribute('href'), n: sel ? [...sel.options].filter((o) => o.value).length : 0, ok, val };
  }, MEAL);
  check('5a the gluten-free row lists the house plates (none marked for it: one "House plates" group)', t5.n === 9 && JSON.stringify(t5.groups) === JSON.stringify(['House plates']), t5);
  check('5b the row links to CODEX to add or change house plates', /conc-recipe-hub/.test(t5.link || ''), t5);
  check('5c a house plate used on a kitchen row writes its name in the box', t5.ok === true && t5.val === 'Plain Chicken Leg Plate (Rice, Carrot and Zucchini)', t5);
  // ── 6: a house plate whose label is not checked is not available ──
  const t6 = await p.evaluate((fx) => {
    const recs = JSON.parse(JSON.stringify(fx.recipes));
    const r = recs.find((x) => x.recipeName === 'Plain Chicken Leg Plate (Carrot and Zucchini)');
    r.door.allergens = null; r.allergens = null;
    _doorSharedLibrary = { _meta: { version: 1 }, recipes: recs }; _doorApplySharedRecipes();
    const p0 = doorPlainPlateRoster(0).find((x) => x.label === 'Plain Chicken Leg Plate (Carrot and Zucchini)');
    const words = p0 ? doorHousePlateOptionWords(p0) : '';
    return { available: p0 && p0.available, words };
  }, library);
  check('6 a house plate with no checked label is listed not available', t6.available === false && /not available/.test(t6.words), t6);
  await load(p, library);
  await p.evaluate(() => { REGISTRY_LIST.length = 0; });
  await p.close();
  // ── 9 (review fold), on a fresh page (an earlier check can leave a Save question open) ──
  {
  const p = await boot(2000);
  await load(p, library);
  // ── 9 (review fold): the anaphylactic row, a label not checked, a saved name the list no longer holds, a typed name ──
  // A lunch or dinner that holds fish and gluten, so the anaphylactic and gluten-free rows seat these residents.
  const FISHMEAL = await p.evaluate((MEALS) => {
    // Read as the editor reads the meal (its draft flags), not the stored flags alone.
    for (const [w, d, per] of MEALS) { if (per === 'breakfast') continue; openMenuEdit(w, d, per); updateSlotSummary(); const f = DOOR_LAST_ALT_FLAGS || {}; closeMenuEdit(); if (f.hasFish && f.hasGluten) return [w, d, per]; }
    return null;
  }, MEALS);
  check('9 a published lunch or dinner with fish and gluten exists', !!FISHMEAL, FISHMEAL);
  const t9 = await p.evaluate(([w, d, per]) => {
    REGISTRY_LIST.length = 0;
    REGISTRY_LIST.push({ room: 'R9101', tags: ['No Shellfish'], isAnaph: true, rawRestriction: 'No Shellfish', section: 'Regular', restrictions: [], allergenFlags: ['No Shellfish'], accommodations: [], preferences: [], avoidances: ['No Shellfish'] });
    REGISTRY_LIST.push({ room: 'R9102', tags: ['Regular'], isAnaph: true, rawRestriction: 'Regular', section: 'Regular', restrictions: [], allergenFlags: [], accommodations: [], preferences: [], avoidances: [] });
    const saveRooms = anaphRooms; anaphRooms = ['R9101', 'R9102'];
    openMenuEdit(w, d, per);
    doorAddPlateRow('anaphAlt');
    updateSlotSummary();
    const rowRes = doorPlateRowResidents('anaphAlt');
    const roster = doorPlainPlateRoster('anaphAlt', { residents: rowRes });
    const basa = roster.find((x) => x.label === 'Plain Basa Plate (Rice, Carrot and Zucchini)');
    const chicken = roster.find((x) => x.label === 'Plain Chicken Leg Plate (Rice, Carrot and Zucchini)');
    const words = roster.map((x) => doorHousePlateOptionWords(x));
    const usedBasa = doorUsePlainPlate('anaphAlt', basa && basa.id);
    closeMenuEdit();
    const direct = doorPlateFitConflicts(doorNamedPlateFacts('Plain Chicken Leg Plate (Rice, Carrot and Zucchini)'), 'x', [{ room: 'R9102', tags: ['Regular'] }], { anaph: true });
    anaphRooms = saveRooms; REGISTRY_LIST.length = 0;
    return { basaRefused: basa && basa.fit && basa.fit.refused, basaWhy: basa && basa.fit && basa.fit.conflicts, chickenRefused: chicken && chicken.fit && chicken.fit.refused,
      chickenWhy: chicken && chicken.fit && chicken.fit.conflicts, fitsAll: words.some((x) => /fits all/.test(x)), usedBasa,
      direct, seated: rowRes && rowRes.map((r) => r.room) };
  }, FISHMEAL);
  check('9a on the anaphylactic row a shellfish-anaphylactic resident refuses a basa plate (containment reads No Shellfish as fish too)',
    t9.basaRefused === true && JSON.stringify(t9.basaWhy).includes('R9101') && t9.usedBasa === false, t9);
  check('9b an anaphylactic room with no allergen recorded is never a fit, and the row never says fits all', t9.direct.length === 1 && /no anaphylactic allergen recorded/.test(JSON.stringify(t9.direct)) && t9.fitsAll === false, t9);
  const t9c = await p.evaluate((fx) => {
    const recs = JSON.parse(JSON.stringify(fx.recipes));
    const r = recs.find((x) => x.recipeName === 'Plain Tofu Plate (Carrot and Zucchini)');
    r.door.labelUnchecked = true;
    _doorSharedLibrary = { _meta: { version: 1 }, recipes: recs }; _doorApplySharedRecipes();
    const rec = DOOR_RECIPE_DATA.find((x) => x.recipeName === 'Plain Tofu Plate (Carrot and Zucchini)');
    if (rec) rec.labelUnchecked = true;
    const p0 = doorPlainPlateRoster(0).find((x) => x.label === 'Plain Tofu Plate (Carrot and Zucchini)');
    // A saved name the list no longer holds (the Library not read, a rename): still a ready plate, read as unverified.
    _doorSharedLibrary = { _meta: { version: 1 }, recipes: [] }; _doorApplySharedRecipes();
    const parts = doorTurnkeyPlateParts('Plain Basa Plate (Rice, Carrot and Zucchini)');
    const label = doorTurnkeyAltLabel({ text: 'Plain Basa Plate (Rice, Carrot and Zucchini)' });
    return { available: p0 && p0.available, parts, label };
  }, library);
  check('9c a house plate whose label is marked not checked is not available', t9c.available === false, t9c);
  check('9d a saved house plate the recipe list no longer holds stays a ready plate and reads UNVERIFIED, never nothing',
    JSON.stringify(t9c.parts) === JSON.stringify(['Plain Basa Plate (Rice, Carrot and Zucchini)']) && /^UNVERIFIED/.test(t9c.label || ''), t9c);
  await load(p, library);
  const t9e = await p.evaluate(([w, d, per]) => {
    REGISTRY_LIST.length = 0;
    REGISTRY_LIST.push({ room: 'R9201', tags: ['GF', 'No Soy'], rawRestriction: 'GF, No Soy', section: 'Gluten Free', restrictions: ['GF'], allergenFlags: ['No Soy'], accommodations: [], preferences: [], avoidances: ['No Soy'] });
    openMenuEdit(w, d, per);
    doorAddPlateRow('gfAlt');
    const box = document.getElementById('mc-kalt-gfAlt');
    box.value = 'Plain Tofu Plate (Rice, Carrot and Zucchini)';
    box.dispatchEvent(new Event('input'));
    updateSlotSummary();
    const flags = DOOR_LAST_ALT_FLAGS || {};
    const ok = doorCheckNewPlainChoices(flags);
    const issue = (document.getElementById('door-alt-save-issue') || {}).textContent || '';
    box.value = ''; box.dispatchEvent(new Event('input'));
    closeMenuEdit();
    REGISTRY_LIST.length = 0;
    return { ok, issue };
  }, FISHMEAL);
  check('9e a house plate typed by hand into a row is held at Save like one picked (a No Soy gluten-free resident, a tofu plate)', t9e.ok === false && /R9201/.test(t9e.issue), t9e);
  await p.close();
  }
  // ── 7: every published meal opens with nothing changed, with the house plates loaded ──
  for (const width of [2000, 390]) {
    const q = await boot(width);
    await load(q, library);
    const dirty = await q.evaluate((MEALS) => { const out = []; for (const [w, d, per] of MEALS) { openMenuEdit(w, d, per); updateSlotSummary(); if (doorMenuDraftIsDirty()) out.push(w + d + per); closeMenuEdit(); } return out; }, MEALS);
    check('7 at ' + width + ' px every published meal opens with nothing changed', dirty.length === 0, dirty);
    await q.close();
  }
} finally {
  await browser.close();
}
check('8 no uncaught browser errors', errors.length === 0, errors);
const failed = results.filter((r) => !r.pass);
console.log('house_plates_s2: ' + (results.length - failed.length) + '/' + results.length + ' passed');
process.exit(failed.length ? 1 : 0);
