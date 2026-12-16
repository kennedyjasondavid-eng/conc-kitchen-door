// D30b with Decisions 66 (HOUSE register D30b; Jason, 2026-12-16, rulings index: "Decision 66 and D30b treatment approved
// for implementation"), in the real page: the plating sheet keeps what a plate's own dishes are recorded to contain apart
// from what DOOR carries forward as a precaution, and names every typed dish nobody has answered.
//   1. The Beef Stew case (the mockup): a vegan plate that carries the meal's dairy forward prints CONTAINS without DAIRY
//      and, under it, one boxed line "CHECK BEFORE SERVING: DAIRY — not confirmed" naming the typed dish nobody answered
//      ("Potatoes: allergens not verified"). The workbook carries the same row, bold, with a heavy black border.
//   2. Display only. R201 (Vegan, No Dairy) is seated on the vegan plate exactly as before, and its row still says
//      dairy-free: the carried-forward dairy still counts. The anaphylactic dairy room R202 is still held off every plate
//      in the anaphylactic section, with the alert. The routing string and the egg/mustard pool read what they read.
//   3. A regular plate holding a typed dish nobody answered (today the sheet says nothing) gets one line:
//      "CHECK BEFORE SERVING: Garden Salad — allergens not verified"; its CONTAINS is unchanged.
//   4. A plate whose every allergen is confirmed and every dish answered gets no box.
//   5. The halal plate: what its own dish records stays on CONTAINS; the main meal's dairy carried forward is boxed.
//   6. One box per plate, expanding without truncation: three unanswered dishes, three lines, all in full, and a workbook row
//      tall enough for them.
//   8. Nothing confirmed but questions open (Jason, 2026-12-16): the meal line carries no CONTAINS and the box carries it.
//   7. Words: "allergens not verified" (never "not answered"), "not confirmed" in lower case; on a black-and-white print the
//      box keeps a heavy black border and black bold words.
// Invented residents and menu only; nothing is sent. Authored to fail on main ec66b64 (the box does not exist there; the
// routing checks pass on main and must keep passing).
import path from 'node:path'; import fs from 'node:fs'; import os from 'node:os';
import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
const req = createRequire(import.meta.url);
let pw; try { pw = req('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const XLSX_JS = req.resolve('xlsx-js-style/dist/xlsx.bundle.js');
const JSZIP_JS = req.resolve('jszip/dist/jszip.min.js');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass ? ' ' + String(JSON.stringify(detail === undefined ? null : detail)).slice(0, 900) : '')); };

// ── the invented menu ──────────────────────────────────────────────────────────────────────────────────────────────
const menu = {};
for (const w of [1, 2, 3, 4]) { menu[w] = {}; for (const d of ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']) {
  const day = menu[w][d] = {}; for (const p of ['breakfast', 'lunch', 'dinner']) Object.assign(day, { [p]: 'Plain Rice', [p + '_mainItem']: 'Plain Rice', [p + '_sides']: '', [p + '_veg']: 'Plain Rice', [p + '_flags']: {}, [p + '_gfMeal']: 'Plain Rice' });
} }
const meal = (day, o) => Object.assign(menu[1][day], { dinner_anaphAlt: 'Gate Plain Chicken and Rice' }, o);   // the anaphylactic meal is named
// MONDAY: the Beef Stew case. The stew's dairy is the meal's; the vegan pot pie records its own; Potatoes nobody answered.
meal('MONDAY', { dinner: 'Gate Beef Stew, Potatoes', dinner_mainItem: 'Gate Beef Stew', dinner_sides: 'Potatoes', dinner_veg: 'Gate Vegan Pot Pie, Potatoes',
  dinner_flags: { hasBeef: true, hasDairy: true, hasGluten: true, hasSulphites: true },
  dinner_slots: { main: { manual: 'Gate Beef Stew', flags: { hasBeef: true, hasDairy: true, hasGluten: true, hasSulphites: true }, declared: true },
    starch: { manual: 'Potatoes', flags: {} },
    veganalt: { manual: 'Gate Vegan Pot Pie', flags: { hasGluten: true, hasBeans: true, hasSulphites: true }, declared: true } } });
// TUESDAY: a regular plate holding a typed dish nobody answered.
meal('TUESDAY', { dinner: 'Gate Herb Chicken, Gate Rice Pilaf, Garden Salad', dinner_mainItem: 'Gate Herb Chicken', dinner_sides: 'Gate Rice Pilaf, Garden Salad',
  dinner_veg: 'Gate Tofu Bowl', dinner_flags: { hasChicken: true, hasGluten: true, hasDairy: true },
  dinner_slots: { main: { manual: 'Gate Herb Chicken', flags: { hasChicken: true, hasGluten: true, hasDairy: true }, declared: true },
    starch: { manual: 'Gate Rice Pilaf', flags: {}, declared: true }, xtra: { manual: 'Garden Salad', flags: {} },
    veganalt: { manual: 'Gate Tofu Bowl', flags: { hasGluten: true, hasDairy: true }, declared: true } } });
// WEDNESDAY: every allergen confirmed, every dish answered.
meal('WEDNESDAY', { dinner: 'Gate Lentil Soup', dinner_mainItem: 'Gate Lentil Soup', dinner_sides: '', dinner_veg: 'Gate Lentil Soup',
  dinner_flags: { hasGluten: true }, dinner_slots: { main: { manual: 'Gate Lentil Soup', flags: { hasGluten: true }, declared: true },
    veganalt: { manual: 'Gate Lentil Soup', flags: { hasGluten: true }, declared: true } } });
// THURSDAY: the halal plate. Its chicken records Corn; the pork chop meal's dairy is carried forward.
meal('THURSDAY', { dinner: 'Gate Pork Chop, Gate Rice', dinner_mainItem: 'Gate Pork Chop', dinner_sides: 'Gate Rice', dinner_veg: 'Gate Bean Stew',
  dinner_halal: 'Gate Halal Chicken', dinner_mainAlt: 'Gate Halal Chicken', dinner_flags: { hasPork: true, hasDairy: true },
  dinner_slots: { main: { manual: 'Gate Pork Chop', flags: { hasPork: true, hasDairy: true }, declared: true },
    starch: { manual: 'Gate Rice', flags: {}, declared: true },
    mainalt: { manual: 'Gate Halal Chicken', flags: { hasCorn: true, hasChicken: true }, declared: true },
    veganalt: { manual: 'Gate Bean Stew', flags: { hasBeans: true, hasDairy: true }, declared: true } } });
// SATURDAY: the vegan dish was typed and nobody answered it; the meal's dairy and gluten are carried forward.
meal('SATURDAY', { dinner: 'Gate Mac Bake', dinner_mainItem: 'Gate Mac Bake', dinner_sides: '', dinner_veg: 'Gate Veg Curry',
  dinner_flags: { hasDairy: true, hasGluten: true }, dinner_slots: { main: { manual: 'Gate Mac Bake', flags: { hasDairy: true, hasGluten: true }, declared: true },
    veganalt: { manual: 'Gate Veg Curry', flags: {} } } });
// FRIDAY: three dishes nobody answered on one plate, long names included.
meal('FRIDAY', { dinner: 'Gate Fish Cakes, Roasted Root Vegetables With Maple And Thyme, Garden Salad, Braised Red Cabbage', dinner_mainItem: 'Gate Fish Cakes',
  dinner_sides: 'Roasted Root Vegetables With Maple And Thyme, Garden Salad, Braised Red Cabbage', dinner_veg: 'Gate Chickpea Cakes',
  dinner_flags: { hasFish: true, hasEgg: true },
  dinner_slots: { main: { manual: 'Gate Fish Cakes', flags: { hasFish: true, hasEgg: true }, declared: true },
    starch: { manual: 'Roasted Root Vegetables With Maple And Thyme', flags: {} }, vegside: { manual: 'Braised Red Cabbage', flags: {} },
    xtra: { manual: 'Garden Salad', flags: {} },
    veganalt: { manual: 'Gate Chickpea Cakes', flags: { hasBeans: true, hasEgg: true }, declared: true } } });

const res = (room, extra) => Object.assign({ room, tags: ['Regular'], rawRestriction: 'Regular', section: 'Regular' }, extra || {});
const residents = [res('R101'), res('R102'),
  res('R201', { tags: ['Vegan', 'No Dairy'], rawRestriction: 'Vegan, No Dairy', section: 'Vegan' }),
  res('R202', { tags: ['Vegan', 'No Dairy'], rawRestriction: 'Vegan, No Dairy (anaphylactic)', section: 'Vegan', isAnaph: true }),
  res('R203', { tags: ['Vegan'], rawRestriction: 'Vegan', section: 'Vegan' }),
  res('R301', { tags: ['Halal'], rawRestriction: 'Halal', section: 'Halal' })];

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
  if (sessionStorage.getItem('d30bBooted')) return; sessionStorage.setItem('d30bBooted', '1');
  localStorage.clear(); localStorage.setItem('concUploadedMenu', JSON.stringify(menu)); localStorage.setItem('concMenuBase', '{}');
  localStorage.setItem('concRegistryState', JSON.stringify({ residents, anaphRooms: ['R202'] }));
  localStorage.setItem('concRegistryProvenance', '2026-12-15T10:00:00Z');
  localStorage.setItem('concAltFlagSweepV1', '1'); localStorage.setItem('concFirstRunDone', '1'); localStorage.setItem('concOperatorName', 'QA Lead');
  window.Chart = function () { return { destroy() {}, update() {} }; };
}, { menu, residents });
await page.goto(pathToFileURL(source).href);
await page.waitForFunction(() => typeof computePlatingData === 'function' && typeof buildPlatingHtml === 'function' && typeof XLSX !== 'undefined');

// One meal, as staff get it: the sheet's rows (text and class), the workbook's merged rows, and where each room sits.
const read = (day) => page.evaluate((day) => {
  const pd = computePlatingData('dinner', 1, day);
  const box = document.createElement('table'); box.innerHTML = buildPlatingHtml(pd, false);
  const rows = [...box.querySelectorAll('tr')].map((tr) => ({ text: tr.textContent.replace(/\s+/g, ' ').trim(), cls: (tr.querySelector('td') || {}).className || '' }));
  const checks = [...box.querySelectorAll('td.ps-check')].map((td) => ({ head: (td.querySelector('.ps-check-head') || {}).textContent || '', dishes: [...td.querySelectorAll('.ps-check-dish')].map((d) => d.textContent) }));
  let sheet = null, sheetErr = null;
  try { const b = buildDaySheet('dinner', 1, day, pd); sheet = b && b.ws ? b.ws : b; } catch (e) { sheetErr = e.message; }
  const cells = [];
  if (sheet) Object.keys(sheet).filter((k) => /^A\d+$/.test(k)).sort((a, b) => +a.slice(1) - +b.slice(1)).forEach((k) => {
    const c = sheet[k]; const r = +k.slice(1) - 1;
    cells.push({ r, v: String(c.v || ''), bold: !!(c.s && c.s.font && c.s.font.bold), color: c.s && c.s.font && c.s.font.color ? c.s.font.color.rgb : null,
      border: c.s && c.s.border && c.s.border.top ? c.s.border.top.style + '/' + (c.s.border.top.color || {}).rgb : null,
      hpt: sheet['!rows'] && sheet['!rows'][r] ? sheet['!rows'][r].hpt || sheet['!rows'][r].hpx || null : null });
  });
  const seats = {};
  pd.sections.forEach((s) => s.residents.forEach((r) => { seats[r.room] = s.rule.key; }));
  pd.anaphSect.forEach((r) => { seats[r.room] = 'ANAPHYLACTIC:' + r._role; });
  const notes = {};
  pd.sections.forEach((s) => s.residents.forEach((r) => { notes[r.room] = doorSectionLineNotes(r, s, pd.mealFlags, doorSectionAllergenStr(s, pd)); }));
  return { rows, checks, cells, sheetErr, seats, notes, vegAllergenStr: pd.vegAllergenStr, vegAltSafe: pd.mealFlags._vegAltSafe,
    allergenStr: pd.allergenStr, halalLine: pd.ctx.halalAllergenStr, anaph: [...pd.conflictRooms] };
}, day);
const rowAfter = (rows, pred) => { const i = rows.findIndex(pred); return i >= 0 ? rows[i + 1] : null; };
const wbRow = (m, pred) => m.cells.find((c) => pred(c.v));

// 1 ── the Beef Stew case
const mon = await read('MONDAY');
const vegLine = mon.rows.find((r) => /Gate Vegan Pot Pie/.test(r.text) && /CONTAINS:/.test(r.text) && r.cls.includes('ps-meal'));
check('1a the vegan plate CONTAINS keeps its own dishes (GLUTEN, BEANS, SULPHITES) and not the carried-forward DAIRY',
  vegLine && /CONTAINS: .*(GLUTEN|WHEAT)/.test(vegLine.text) && /BEANS/.test(vegLine.text) && /SULPHITES/.test(vegLine.text) && !/DAIRY/.test(vegLine.text), vegLine);
const vegBox = rowAfter(mon.rows, (r) => r === vegLine);
check('1b directly under it, one boxed line: CHECK BEFORE SERVING: DAIRY — not confirmed, then Potatoes: allergens not verified',
  vegBox && vegBox.cls === 'ps-check' && mon.checks.some((c) => c.head === 'CHECK BEFORE SERVING: DAIRY — not confirmed' && c.dishes.join('|') === 'Potatoes: allergens not verified'), { vegBox, checks: mon.checks });
const monWb = wbRow(mon, (v) => v.startsWith('CHECK BEFORE SERVING: DAIRY'));
check('1c the workbook carries the same row, bold black words, a heavy black border',
  monWb && monWb.v === 'CHECK BEFORE SERVING: DAIRY — not confirmed\nPotatoes: allergens not verified' && monWb.bold && monWb.color === '000000' && monWb.border === 'thick/000000', { monWb, err: mon.sheetErr });
const wbVeg = wbRow(mon, (v) => /Gate Vegan Pot Pie/.test(v) && /CONTAINS:/.test(v));
check('1d the workbook vegan CONTAINS drops the carried-forward DAIRY too', wbVeg && !/DAIRY/.test(wbVeg.v) && /BEANS/.test(wbVeg.v), wbVeg);
check('1e the regular plate names Potatoes too (a dish nobody verified is named on any plate)',
  mon.checks.some((c) => c.head === 'CHECK BEFORE SERVING: Potatoes — allergens not verified'), mon.checks);

// 2 ── display only: routing, notes and the anaphylactic hold read what they read
check('2a R201 (Vegan, No Dairy) is seated on the vegan plate, as before', mon.seats.R201 === 'vegan', mon.seats);
check('2b R201 row still says dairy-free: the carried-forward dairy still counts for the resident note', /dairy-free/.test(mon.notes.R201 || ''), mon.notes);
check('2c the routing string still carries DAIRY, and the egg/mustard pool reads it as before',
  /DAIRY/.test(mon.vegAllergenStr || '') && mon.vegAltSafe === true, { v: mon.vegAllergenStr, safe: mon.vegAltSafe });
check('2d the anaphylactic dairy room R202 is held in the anaphylactic section, on no plate', mon.seats.R202 === 'ANAPHYLACTIC:anaphylactic' && mon.anaph.includes('R202'), mon.seats);
check('2e the anaphylactic alert still leads the sheet', /ANAPHYLACTIC/.test((mon.rows[0] || {}).text || '') || mon.rows.slice(0, 4).some((r) => /ANAPHYLACTIC/.test(r.text)), mon.rows.slice(0, 4));
check('2f the regular plate CONTAINS is unchanged (the meal ticks)', mon.rows.some((r) => r.cls === 'ps-allergen' && r.text === 'CONTAINS: ' + mon.allergenStr), mon.allergenStr);

// 3 ── a regular plate holding a typed dish nobody answered
const tue = await read('TUESDAY');
const tueContains = tue.rows.findIndex((r) => r.cls === 'ps-allergen');
check('3a the regular CONTAINS is unchanged and the box follows it: CHECK BEFORE SERVING: Garden Salad — allergens not verified',
  tueContains >= 0 && tue.rows[tueContains].text === 'CONTAINS: ' + tue.allergenStr && tue.rows[tueContains + 1] && tue.rows[tueContains + 1].cls === 'ps-check'
  && tue.rows[tueContains + 1].text === 'CHECK BEFORE SERVING: Garden Salad — allergens not verified', tue.rows.slice(Math.max(0, tueContains - 1), tueContains + 3));
check('3b the workbook says it too, as one line', !!wbRow(tue, (v) => v === 'CHECK BEFORE SERVING: Garden Salad — allergens not verified'), tue.cells.map((c) => c.v).slice(0, 12));

// 4 ── fully answered: no box
const wed = await read('WEDNESDAY');
check('4a a plate whose allergens are confirmed and dishes answered gets no box', wed.checks.length === 0 && !wed.cells.some((c) => /CHECK BEFORE SERVING/.test(c.v)), wed.checks);

// 5 ── the halal plate
const thu = await read('THURSDAY');
const halLine = thu.rows.find((r) => /Gate Halal Chicken/.test(r.text) && /CONTAINS:/.test(r.text));
check('5a the halal CONTAINS keeps CORN (its dish) and drops the carried-forward DAIRY', halLine && /CORN/.test(halLine.text) && !/DAIRY/.test(halLine.text), halLine);
check('5b under it: CHECK BEFORE SERVING: DAIRY — not confirmed', rowAfter(thu.rows, (r) => r === halLine) && rowAfter(thu.rows, (r) => r === halLine).text === 'CHECK BEFORE SERVING: DAIRY — not confirmed', rowAfter(thu.rows, (r) => r === halLine));
check('5c the halal routing line still carries DAIRY', /DAIRY/.test(thu.halalLine || ''), thu.halalLine);

// 6 ── one box per plate, expanding without truncation
const fri = await read('FRIDAY');
const friReg = fri.checks.find((c) => /allergens not verified$/.test(c.head));
check('6a three dishes nobody answered: one box, every name in full',
  friReg && friReg.head === 'CHECK BEFORE SERVING: Roasted Root Vegetables With Maple And Thyme, Braised Red Cabbage, Garden Salad — allergens not verified', fri.checks);
const friVeg = fri.checks.find((c) => /not confirmed$/.test(c.head));
const friVegWb = wbRow(fri, (v) => /not confirmed\n/.test(v));
check('6b the vegan box lists each dish on its own line, and the workbook row is tall enough for all of them',
  friVeg && friVeg.dishes.length === 3 && friVegWb && friVegWb.v.split('\n').length === 4 && (friVegWb.hpt || 0) >= 4 * 13, { friVeg, friVegWb });
// Review fold: a dish name longer than a workbook line wraps, and the row grows with it.
await page.evaluate(() => { const m = JSON.parse(localStorage.getItem('concUploadedMenu')); const sl = m[1].FRIDAY.dinner_slots;
  sl.vegside.manual = 'Braised Red Cabbage With Apples, Caraway, Brown Sugar, Cider Vinegar And A Little Extra Stock To Finish';
  localStorage.setItem('concUploadedMenu', JSON.stringify(m)); });
await page.reload(); await page.waitForFunction(() => typeof computePlatingData === 'function' && typeof XLSX !== 'undefined');
const friLong = await read('FRIDAY');
const longWb = wbRow(friLong, (v) => /not confirmed\n/.test(v));
check('6d a long dish line wraps and the workbook row is tall enough (each line counted on its own)',
  longWb && longWb.v.includes('Extra Stock To Finish: allergens not verified') && (longWb.hpt || 0) >= 5 * 13, longWb);
check('6c one box per plate on the sheet (regular and vegan; no plate twice)',
  fri.rows.filter((r) => r.cls === 'ps-check').length === 2 || fri.rows.filter((r) => r.cls === 'ps-check').length === fri.checks.length, fri.rows.filter((r) => r.cls === 'ps-check'));

// 8 ── nothing confirmed: no CONTAINS on the meal line; the box carries it
const sat = await read('SATURDAY');
const satLine = sat.rows.find((r) => r.cls.includes('ps-meal') && /^Gate Veg Curry/.test(r.text));
const satBox = rowAfter(sat.rows, (r) => r === satLine);
check('8a nothing confirmed: the vegan meal line has no CONTAINS (never "none"), and the box under it names what is open',
  satLine && satLine.text === 'Gate Veg Curry' && satBox && satBox.cls === 'ps-check' && /^CHECK BEFORE SERVING: .*DAIRY.* \u2014 not confirmed/.test(satBox.text)
  && /Gate Veg Curry: allergens not verified/.test(satBox.text), { satLine, satBox });
const satWb = sat.cells.find((c) => /^Gate Veg Curry/.test(c.v));
check('8b the workbook meal row is the same, and its box row follows',
  satWb && satWb.v === 'Gate Veg Curry' && /DAIRY/.test((sat.cells.find((c) => c.r === satWb.r + 1) || {}).v || ''), satWb);
check('8c routing unchanged: the vegan rooms still sit on the vegan plate, the No Dairy room noted dairy-free, R202 held',
  sat.seats.R201 === 'vegan' && /dairy-free/.test(sat.notes.R201 || '') && sat.seats.R202 === 'ANAPHYLACTIC:anaphylactic' && /DAIRY/.test(sat.vegAllergenStr || ''), { seats: sat.seats, notes: sat.notes });
check('8d no line anywhere says "none confirmed"', ![mon, tue, thu, sat].some((m) => m.rows.some((r) => /none confirmed/i.test(r.text)) || m.cells.some((c) => /none confirmed/i.test(c.v))), null);

// 7 ── words and a black-and-white print
const allText = [mon, tue, thu, fri].flatMap((m) => m.rows.map((r) => r.text).concat(m.cells.map((c) => c.v))).join('\n');
check('7a "allergens not verified", never "not answered"; "not confirmed" in lower case',
  /allergens not verified/.test(allText) && !/not answered/i.test(allText) && !/NOT CONFIRMED|Not Confirmed/.test(allText), null);
await page.evaluate(() => { const t = document.createElement('table'); t.id = 'd30b-print'; t.innerHTML = buildPlatingHtml(computePlatingData('dinner', 1, 'MONDAY'), false); (document.getElementById('ps-preview') || document.body).appendChild(t); });
await page.emulateMedia({ media: 'print' });
const ink = await page.evaluate(() => { const td = document.querySelector('#d30b-print td.ps-check'); if (!td) return null; const cs = getComputedStyle(td); return { w: parseFloat(cs.borderTopWidth), c: cs.borderTopColor, color: cs.color, weight: cs.fontWeight }; });
check('7b on a print the box has a heavy black border and black bold words (no colour needed)',
  ink && ink.w >= 2 && ink.c === 'rgb(0, 0, 0)' && ink.color === 'rgb(0, 0, 0)' && +ink.weight >= 700, ink);

check('no page errors', errors.length === 0, errors);
await browser.close();
const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
