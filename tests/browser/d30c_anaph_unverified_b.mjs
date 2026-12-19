// D30c slice B (HOUSE register D30c; Jason, 2026-12-17, rulings index): an anaphylactic resident seated on a plate with a
// typed dish nobody has answered gets the approved R302 UNRESOLVED words on their own row of the plating sheet:
// "UNRESOLVED — Do not serve the <dish> until the supervisor confirms it meets the <x> requirement."
//   1. On the regular plate: the resident, otherwise only counted, is listed by room in Regular Meal — Notes, in red,
//      naming every unanswered dish on that plate and their anaphylactic allergen's requirement; in the workbook too.
//   2. On the vegan plate: the row names only the unanswered dishes of the vegan plate.
//   3. Residents who are not anaphylactic get no such row (an allergen-restricted one keeps what it had); a plain resident
//      stays a count.
//   4. A meal whose dishes are all answered: no row, and the anaphylactic resident is a count again.
//   5. The anaphylactic hold is unchanged: a meal whose ticks hold the resident puts them in the anaphylactic section with
//      the alert, and no UNRESOLVED row is added there.
//   6. Answering the dish in DOOR (declared) takes the row away; nothing on the sheet answers it.
//   7. One instruction per dish: the plate's CHECK BEFORE SERVING box stays as it was, and the row names each dish once.
//      (A linked recipe whose label is not checked keeps its own label note: it is not a typed dish, so it is not named
//      here; that path needs the recipe feed and is not exercised on this invented menu.)
// Invented menu and invented residents only; nothing is sent. Authored to fail on 41c8104.
import path from 'node:path'; import fs from 'node:fs';
import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
const req = createRequire(import.meta.url);
let pw; try { pw = req('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const XLSX_JS = req.resolve('xlsx-js-style/dist/xlsx.bundle.js');
const JSZIP_JS = req.resolve('jszip/dist/jszip.min.js');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass ? ' ' + String(JSON.stringify(detail === undefined ? null : detail)).slice(0, 900) : '')); };

// ── the invented menu ────────────────────────────────────────────────────────────────
const menu = {};
for (const w of [1, 2, 3, 4]) { menu[w] = {}; for (const d of ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']) {
  const day = menu[w][d] = {}; for (const p of ['breakfast', 'lunch', 'dinner']) Object.assign(day, { [p]: 'Plain Rice', [p + '_mainItem']: 'Plain Rice', [p + '_sides']: '', [p + '_veg']: 'Plain Rice', [p + '_flags']: {}, [p + '_altMealsNone']: true });
} }
const meal = (day, o) => Object.assign(menu[1][day], { dinner_anaphAlt: 'Gate Plain Fish', dinner_altMealsNone: true }, o);
// MONDAY: a typed main and a typed dessert nobody answered; the dessert is on the vegan plate too.
meal('MONDAY', { dinner: 'Gate Mystery Stew, Gate Rice, Gate Creamed Corn, Gate Cake', dinner_mainItem: 'Gate Mystery Stew', dinner_sides: 'Gate Rice, Gate Creamed Corn, Gate Cake', dinner_veg: 'Gate Bean Stew, Gate Rice, Gate Cake',
  dinner_flags: { hasBeans: true, hasDairy: true, hasCorn: true }, dinner_slots: { main: { manual: 'Gate Mystery Stew', flags: {} }, starch: { manual: 'Gate Rice', flags: {}, declared: true },
    xtra: { manual: 'Gate Cake', flags: {} }, vegside: { manual: 'Gate Creamed Corn', flags: { hasDairy: true, hasCorn: true }, declared: true },
    veganalt: { manual: 'Gate Bean Stew', flags: { hasBeans: true }, declared: true } } });
// TUESDAY: every dish answered.
meal('TUESDAY', { dinner: 'Gate Lentil Soup, Gate Bread', dinner_mainItem: 'Gate Lentil Soup', dinner_sides: 'Gate Bread', dinner_veg: 'Gate Lentil Soup, Gate Bread',
  dinner_flags: { hasGluten: true }, dinner_slots: { main: { manual: 'Gate Lentil Soup', flags: {}, declared: true }, starch: { manual: 'Gate Bread', flags: { hasGluten: true }, declared: true } } });
// WEDNESDAY: the main is answered and contains soy (the existing hold), and a side nobody answered.
meal('WEDNESDAY', { dinner: 'Gate Teriyaki Chicken, Gate Slaw', dinner_mainItem: 'Gate Teriyaki Chicken', dinner_sides: 'Gate Slaw', dinner_veg: 'Gate Tofu Bowl',
  dinner_flags: { hasSoy: true, hasChicken: true }, dinner_slots: { main: { manual: 'Gate Teriyaki Chicken', flags: { hasSoy: true, hasChicken: true }, declared: true },
    vegside: { manual: 'Gate Slaw', flags: {} }, veganalt: { manual: 'Gate Tofu Bowl', flags: { hasSoy: true }, declared: true } } });

// THURSDAY: the regular main typed and nobody answered it; the vegan plate is all answered (the control for 8e).
meal('THURSDAY', { dinner: 'Gate Hotpot, Gate Rice', dinner_mainItem: 'Gate Hotpot', dinner_sides: 'Gate Rice', dinner_veg: 'Gate Bean Curry, Gate Rice',
  dinner_flags: { hasBeans: true }, dinner_slots: { main: { manual: 'Gate Hotpot', flags: {} }, starch: { manual: 'Gate Rice', flags: {}, declared: true },
    veganalt: { manual: 'Gate Bean Curry', flags: { hasBeans: true }, declared: true } } });
// FRIDAY, SATURDAY, SUNDAY (Jason, 2026-12-17): the kitchen names the gluten-free plate, Gate GF Pasta Bake. Friday nobody
// has recorded what it contains; Saturday its item is recorded without soy; Sunday it is recorded with soy.
const gfMeal = (day, alts) => meal(day, { dinner: 'Gate Chicken Pie, Gate Peas', dinner_mainItem: 'Gate Chicken Pie', dinner_sides: 'Gate Peas', dinner_veg: 'Gate Lentil Pie',
  dinner_flags: { hasGluten: true, hasChicken: true, halalCertifiedMeat: true }, dinner_gfAlt: 'Gate GF Pasta Bake',
  dinner_slots: Object.assign({ main: { manual: 'Gate Chicken Pie', flags: { hasGluten: true }, declared: true }, vegside: { manual: 'Gate Peas', flags: {}, declared: true },
    veganalt: { manual: 'Gate Lentil Pie', flags: { hasGluten: true }, declared: true } }, alts ? { alts: { gfAlt: { items: [{ mode: 'own', manual: 'Gate GF Pasta Bake', flags: alts, declared: true }] } } } : {}) });
// Wk2 MONDAY and TUESDAY (review fold P2): a house plate named exactly; its recipes are given checked labels in the page.
const HOUSE = 'Plain Chicken Leg, Plain Rice (No Added Salt), Plain Carrot and Zucchini';
for (const d of ['MONDAY', 'TUESDAY']) Object.assign(menu[2][d], { dinner: 'Gate Chicken Pie, Gate Peas', dinner_mainItem: 'Gate Chicken Pie', dinner_sides: 'Gate Peas', dinner_veg: 'Gate Lentil Pie',
  dinner_flags: { hasGluten: true, hasChicken: true, halalCertifiedMeat: true }, dinner_gfAlt: HOUSE, dinner_anaphAlt: 'Gate Plain Fish', dinner_altMealsNone: true,
  dinner_slots: { main: { manual: 'Gate Chicken Pie', flags: { hasGluten: true }, declared: true }, vegside: { manual: 'Gate Peas', flags: {}, declared: true },
    veganalt: { manual: 'Gate Lentil Pie', flags: { hasGluten: true }, declared: true } } });
gfMeal('FRIDAY', null); gfMeal('SATURDAY', { hasDairy: true, hasEgg: true }); gfMeal('SUNDAY', { hasDairy: true, hasSoy: true });
const res = (room, extra) => Object.assign({ room, tags: ['Regular'], rawRestriction: 'Regular', section: 'Regular' }, extra || {});
const residents = [res('R101'),
  res('R401', { tags: ['No Soy'], rawRestriction: 'Soy (anaphylactic)', isAnaph: true }),
  res('R402', { tags: ['Vegan', 'No Sesame'], rawRestriction: 'Vegan, Sesame (anaphylactic)', section: 'Vegan', isAnaph: true }),
  res('R403', { tags: ['No Dairy'], rawRestriction: 'No Dairy' }),
  res('R405', { tags: ['No Sesame', 'No Spicy'], rawRestriction: 'Sesame (anaphylactic), No Spicy', isAnaph: true }),
  // Roommates (Jason, 2026-12-17 (a)): R501A soy anaphylactic on the regular plate; R501B on the regular plate too; R502A
  // fish anaphylactic, regular; R502B vegan (the control: on MONDAY the vegan plate's own dishes are answered except the cake).
  res('R501A', { tags: ['No Soy'], rawRestriction: 'Soy (anaphylactic)', isAnaph: true, anaphTags: ['noSoy'] }), res('R501B'),
  res('R601A', { tags: ['GF', 'No Soy'], rawRestriction: 'Gluten free, Soy (anaphylactic)', isAnaph: true, anaphTags: ['noSoy'] }),
  res('R601B', { tags: ['GF'], rawRestriction: 'Gluten free' }),
  res('R602A', { tags: ['No Soy'], rawRestriction: 'Soy (anaphylactic)', isAnaph: true, anaphTags: ['noSoy'] }),
  res('R602B', { tags: ['No Sesame'], rawRestriction: 'Sesame (anaphylactic)', isAnaph: true, anaphTags: ['noSesame'] }),
  res('R503A', { tags: ['No Fish'], rawRestriction: 'Fish (anaphylactic)', isAnaph: true }), res('R503B', { tags: ['Vegan'], rawRestriction: 'Vegan', section: 'Vegan' })];

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, timezoneId: 'America/Toronto' });
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push(e.message));
await page.route(/^https?:/, (r) => {
  const url = r.request().url();
  if (url.includes('xlsx-js-style@1.2.0')) return r.fulfill({ body: fs.readFileSync(XLSX_JS, 'utf8'), contentType: 'application/javascript' });
  if (url.includes('jszip/3.10.1')) return r.fulfill({ body: fs.readFileSync(JSZIP_JS, 'utf8'), contentType: 'application/javascript' });
  return r.abort();
});
await page.addInitScript(({ menu, residents }) => {
  if (sessionStorage.getItem('d30cB')) return; sessionStorage.setItem('d30cB', '1');
  localStorage.clear(); localStorage.setItem('concUploadedMenu', JSON.stringify(menu)); localStorage.setItem('concMenuBase', '{}');
  localStorage.setItem('concRegistryState', JSON.stringify({ residents, anaphRooms: ['R401', 'R402', 'R405', 'R501A', 'R503A', 'R602A', 'R602B', 'R601A'] }));
  localStorage.setItem('concRegistryProvenance', '2026-12-15T10:00:00Z');
  localStorage.setItem('concAltFlagSweepV1', '1'); localStorage.setItem('concFirstRunDone', '1'); localStorage.setItem('concOperatorName', 'QA Lead');
  window.Chart = function () { return { destroy() {}, update() {} }; };
}, { menu, residents });
await page.goto(pathToFileURL(source).href);
await page.waitForFunction(() => typeof computePlatingData === 'function' && typeof buildPlatingHtml === 'function' && typeof XLSX !== 'undefined');

const read = (day, week) => page.evaluate(([day, week]) => {
  const pd = computePlatingData('dinner', week || 1, day);
  const box = document.createElement('table'); box.innerHTML = buildPlatingHtml(pd, false);
  const rows = [...box.querySelectorAll('tr')].map((tr) => ({ text: tr.textContent.replace(/\s+/g, ' ').trim(), cls: tr.className || '', room: ((tr.querySelectorAll('td')[1] || {}).textContent || '').trim() }));
  let cells = [];
  try { const b = buildDaySheet('dinner', 1, day, pd); const ws = b && b.ws ? b.ws : b;
    cells = Object.keys(ws).filter((k) => /^[A-C]\d+$/.test(k)).map((k) => ({ k, v: String(ws[k].v || ''), red: !!(ws[k].s && ws[k].s.fill && /F2DCDC/i.test(JSON.stringify(ws[k].s.fill))) })); } catch (e) { cells = [{ k: 'err', v: e.message }]; }
  const seats = {};
  pd.sections.forEach((s) => s.residents.forEach((r) => { seats[r.room] = s.rule.key; }));
  pd.anaphSect.forEach((r) => { seats[r.room] = 'ANAPHYLACTIC'; });
  return { rows, cells, seats, anaph: [...pd.conflictRooms] };
}, [day, week]);
// A resident's own row: the one whose room cell is that room (a roommate's row can name the room in its words).
const rowOf = (rows, room) => rows.find((r) => r.room === room) || rows.find((r) => new RegExp('(^|[^0-9A-Z])' + room + '(?![0-9])').test(r.text) && !/Total|Room /.test(r.text));
const un = (t) => /UNRESOLVED — Do not serve/.test(t || '');

try {
  const mon = await read('MONDAY');
  const r401 = rowOf(mon.rows, 'R401'), r402 = rowOf(mon.rows, 'R402'), r403 = rowOf(mon.rows, 'R403'), r101 = rowOf(mon.rows, 'R101');
  check('1a the regular-plate anaphylactic resident is listed by room, in red, with the UNRESOLVED words naming both unanswered dishes and the no soy requirement',
    r401 && /ps-anaph-row/.test(r401.cls) && /UNRESOLVED — Do not serve the Gate Mystery Stew or the Gate Cake until the supervisor confirms they meet the no soy requirement\./.test(r401.text) && mon.seats.R401 === 'regular', { r401, seat: mon.seats.R401 });
  const c401 = mon.cells.find((c) => /UNRESOLVED — Do not serve the Gate Mystery Stew/.test(c.v));
  check('1b the workbook row says the same, in a red cell', !!c401 && c401.red, mon.cells.filter((c) => /UNRESOLVED|R401/.test(c.v)));
  check('2 the vegan-plate anaphylactic resident\'s row names only the vegan plate\'s unanswered dish (the cake), with the no sesame requirement',
    r402 && un(r402.text) && /Do not serve the Gate Cake until the supervisor confirms it meets the no sesame requirement\./.test(r402.text) && !/Mystery Stew/.test(r402.text), r402);
  check('3a an allergen-restricted resident who is not anaphylactic keeps their row (the corn\'s dairy) and gets no UNRESOLVED words', r403 && /dairy/i.test(r403.text) && !un(r403.text), r403);
  const r405 = rowOf(mon.rows, 'R405');
  check('3c the requirement named is the anaphylactic allergen\'s, never a preference (no sesame, not "not spicy")', r405 && /meet the no sesame requirement\./.test(r405.text) && !/spicy requirement/i.test(r405.text), r405);
  check('3b a plain resident stays a count', !r101, r101);
  check('7a the regular plate\'s CHECK BEFORE SERVING box is unchanged', mon.rows.some((r) => /CHECK BEFORE SERVING: Gate Mystery Stew, Gate Cake — allergens not verified/.test(r.text)), mon.rows.filter((r) => /CHECK/.test(r.text)));
  check('7b each instruction once: the R401 row names each dish once', r401 && (r401.text.match(/Gate Mystery Stew/g) || []).length === 1, r401);

  // 8 (Jason, 2026-12-17 (a)): roommates
  const r501b = rowOf(mon.rows, 'R501B');
  check('8a a roommate on the same plate gets the row naming the room it protects, never as their own allergy',
    r501b && /ps-anaph-row/.test(r501b.cls) && /UNRESOLVED — Do not serve the Gate Mystery Stew or the Gate Cake until the supervisor confirms they meet the no soy requirement of Room R501A \(anaphylactic roommate\)\./.test(r501b.text), r501b);
  check('8b the counts and seats are unchanged: the roommate stays on the regular plate', mon.seats.R501B === 'regular' && mon.seats.R501A === 'regular', mon.seats);
  const r601a = rowOf(mon.rows, 'R602A'), r601b = rowOf(mon.rows, 'R602B');
  check('8g two anaphylactic roommates: each row names their own allergen and the other room\'s', r601a && /meet the no soy requirement\./.test(r601a.text) && /no sesame requirement of Room R602B \(anaphylactic roommate\)/.test(r601a.text)
    && r601b && /meet the no sesame requirement\./.test(r601b.text) && /no soy requirement of Room R602A \(anaphylactic roommate\)/.test(r601b.text), { a: r601a && r601a.text, b: r601b && r601b.text });
  const tueB = await read('TUESDAY');
  check('8c control: with every dish answered the roommate gets no row', !rowOf(tueB.rows, 'R501B'), tueB.rows.filter((r) => /R501B/.test(r.text)));
  const r503b = rowOf(mon.rows, 'R503B');
  check('8d a roommate on another plate is told only about that plate\'s unverified dishes (the vegan plate: the cake, not the stew)',
    r503b && /Do not serve the Gate Cake until the supervisor confirms it meets the no fish requirement of Room R503A \(anaphylactic roommate\)\./.test(r503b.text) && !/Mystery Stew/.test(r503b.text), r503b);
  const thu = await read('THURSDAY');
  check('8e control: a roommate on a fully answered plate (vegan) gets no row while their anaphylactic roommate on the regular plate does',
    !rowOf(thu.rows, 'R503B') || !un(rowOf(thu.rows, 'R503B').text), { b: rowOf(thu.rows, 'R503B'), a: rowOf(thu.rows, 'R503A') });
  check('8f and that anaphylactic roommate does get it', un((rowOf(thu.rows, 'R503A') || {}).text), rowOf(thu.rows, 'R503A'));
  // 9 (Jason, 2026-12-17): the plate the kitchen names (R601A, soy anaphylactic, gluten free; R601B their roommate)
  const fri = await read('FRIDAY'), sat = await read('SATURDAY'), sun = await read('SUNDAY');
  const f1 = rowOf(fri.rows, 'R601A'), f2 = rowOf(fri.rows, 'R601B');
  check('9a nothing recorded for the named gluten-free plate: R601A\'s row says not to serve it until it is confirmed to meet the no soy requirement',
    f1 && /UNRESOLVED — Do not serve the Gate GF Pasta Bake until the supervisor confirms it meets the no soy requirement\./.test(f1.text) && fri.seats.R601A === 'gf', { f1, seat: fri.seats.R601A });
  check('9b their roommate on the same plate gets it for Room R601A', f2 && /Do not serve the Gate GF Pasta Bake until the supervisor confirms it meets the no soy requirement of Room R601A \(anaphylactic roommate\)\./.test(f2.text), f2);
  check('9c no plate-wide warning is added, and seats are unchanged', !fri.rows.some((r) => /CHECK BEFORE SERVING: Gate GF Pasta Bake/.test(r.text)) && fri.seats.R601B === 'gf', fri.rows.filter((r) => /GF Pasta/.test(r.text)).map((r) => r.text));
  const s1 = rowOf(sat.rows, 'R601A'), s2 = rowOf(sat.rows, 'R601B');
  check('9d recorded without soy: the rows go', s1 && !un(s1.text) && (!s2 || !un(s2.text)), { s1, s2 });
  const u1 = rowOf(sun.rows, 'R601A'), u2 = rowOf(sun.rows, 'R601B');
  // O24 (Jason, 2026-12-19): a plate that RECORDS the resident's anaphylactic allergen now holds them off it as well; the
  // approved conflict words are unchanged. (Slice B's "seats unchanged" stays true for an unverified plate, 9c.)
  check('9e recorded with soy: the conflict is not cleared but said — do not serve it, the supervisor confirms an alternative (held off the plate, O24)',
    u1 && /UNRESOLVED — Do not serve the Gate GF Pasta Bake \(soy\)\. Supervisor to confirm an alternative before service\./.test(u1.text) && sun.seats.R601A === 'ANAPHYLACTIC', { u1, seat: sun.seats.R601A });
  check('9f and for the roommate, naming the room it protects', u2 && /Do not serve the Gate GF Pasta Bake \(soy\)\. Supervisor to confirm an alternative before service \(Room R601A, anaphylactic roommate\)\./.test(u2.text), u2);
  // A house plate: its recipes known without soy (Wk2 MON), then the chicken leg's label checked with soy (Wk2 TUE).
  const house = async (soy) => { await page.evaluate((soy) => {
    const set = (name, id, allergens) => { const r = DOOR_RECIPE_DATA.find((x) => x.recipeName === name); const rec = { recipeName: name, recipeId: id, allergens };
      if (r) Object.assign(r, rec, { labelUnchecked: false }); else DOOR_RECIPE_DATA.push(rec); };
    set('Plain Chicken Leg', 'gate-h1', soy ? ['Soy'] : ['None']); set('Plain Rice (No Added Salt)', 'gate-h2', ['None']); set('Plain Carrot and Zucchini', 'gate-h3', ['None']);
  }, soy); return read(soy ? 'TUESDAY' : 'MONDAY', 2); };
  const known = await page.evaluate(() => { const f = doorNamedPlateFacts('Plain Chicken Leg, Plain Rice (No Added Salt), Plain Carrot and Zucchini'); return f.known; });
  const h0 = await house(false); const h0a = rowOf(h0.rows, 'R601A'), h0b = rowOf(h0.rows, 'R601B');
  const h1 = await house(true); const h1a = rowOf(h1.rows, 'R601A');
  check('9h a house plate whose recipes are known without soy reads as recorded: no row', h0.seats.R601A === 'gf' && h0a && !un(h0a.text) && (!h0b || !un(h0b.text)), { h0a, h0b, seat: h0.seats.R601A });
  check('9i the same house plate known with soy: the conflict words', h1a && /Do not serve the Plain Chicken Leg, Plain Rice \(No Added Salt\), Plain Carrot and Zucchini \(soy\)\. Supervisor to confirm an alternative before service\./.test(h1a.text), { h1a, known });
  check('9g the separate anaphylactic meal is untouched where nothing is recorded (Friday); a recorded conflict holds the resident and their roommate on that plate (Sunday, O24)',
    !fri.anaph.length && sun.anaph.slice().sort().join(',') === 'R601A,R601B', { fri: fri.anaph, sun: sun.anaph });
  const tue = await read('TUESDAY');
  check('4 a meal whose dishes are all answered adds no row, and the anaphylactic resident is a count again', !tue.rows.some((r) => un(r.text)) && !rowOf(tue.rows, 'R401'), tue.rows.filter((r) => /R401|UNRESOLVED/.test(r.text)));

  const wed = await read('WEDNESDAY');
  const w401 = wed.rows.filter((r) => /R401(?![0-9])/.test(r.text));
  check('5 the anaphylactic hold is unchanged: soy holds R401 in the anaphylactic section with the alert, and no UNRESOLVED row is added for them',
    wed.seats.R401 === 'ANAPHYLACTIC' && wed.anaph.includes('R401') && wed.rows.some((r) => /ANAPHYLACTIC ALERT — Room R401/.test(r.text)) && !w401.some((r) => un(r.text)), { seat: wed.seats.R401, w401 });

  // 6: answering the dishes in DOOR takes the rows away
  const ans = await page.evaluate(() => {
    const m = loadUploadedMenu(); const sl = m['1'].MONDAY.dinner_slots;
    sl.main.declared = true; sl.xtra.declared = true; sl.xtra.flags = { hasGluten: true, hasEgg: true, hasDairy: true };
    saveUploadedMenu ? saveUploadedMenu(m) : localStorage.setItem('concUploadedMenu', JSON.stringify(m));
    if (typeof MENU_CACHE_CLEAR === 'function') MENU_CACHE_CLEAR();
    const pd = computePlatingData('dinner', 1, 'MONDAY'); const box = document.createElement('table'); box.innerHTML = buildPlatingHtml(pd, false);
    return [...box.querySelectorAll('tr')].map((tr) => tr.textContent.replace(/\s+/g, ' ').trim()).filter((t) => /UNRESOLVED|R401/.test(t));
  });
  check('6 answering the dishes in DOOR takes the UNRESOLVED rows away', !ans.some((t) => un(t)), ans);
} catch (e) {
  errors.push('gate: ' + (e && e.stack || e));
  check('the scenario ran to the end', false, String(e && e.message || e).slice(0, 200));
}
await browser.close();
const pageErrors = errors.filter((e) => !/Chart|ResizeObserver/.test(e));
check('no page errors', pageErrors.length === 0, pageErrors.slice(0, 3));
const passed = results.filter((r) => r.pass).length;
console.log(passed + '/' + results.length + ' passed');
process.exit(passed === results.length ? 0 : 1);
