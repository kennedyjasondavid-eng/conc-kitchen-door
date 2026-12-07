// tests/browser/diabetic_green.mjs — every diabetic resident is listed in green on every plating sheet (2026-12-07).
// Joan, 2026-12-07: "some diabetic clients are not marked Green as it should be. Can you ensure Door flags any diabetic
// to be in green? Check week three breakfast, lunch and dinner as a sample." Since the kitchen alternatives (2026-10-19)
// most meals have no diabetic plate, so a diabetic eats the regular plate; the sheet listed them (in blue, under
// Regular Meal — Notes) only on a starchy meal, and not at all at breakfast. The printed copy coloured every diabetic row
// pale blue (#e8f0ff). Now every Diabetic or Low Carb resident is a green row at every meal (an anaphylactic or a
// "check label" row stays red), on screen, in print and in the Excel file.
// From the frozen publication (rooms R001 to R163), network blocked, every Week 3 breakfast, lunch and dinner. Authored
// to fail on main 7aa8092.
import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
import { published } from '../helpers/published.mjs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass ? ' ' + JSON.stringify(detail).slice(0, 700) : '')); };
const menu = published('menu_current.json').menu, overlay = published('menu_overlay.json'), state = published('door_state.json');
const browser = await chromium.launch();
try {
  const p = await browser.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  await p.route(/^https?:/, (r) => r.abort());
  await p.addInitScript(({ m, o }) => {
    if (sessionStorage.getItem('_s')) return; sessionStorage.setItem('_s', '1');
    localStorage.setItem('concUploadedMenu', JSON.stringify(m)); localStorage.setItem('concMenuBase', JSON.stringify(o));
    localStorage.setItem('concAltFlagSweepV1', 'done'); localStorage.setItem('concFirstRunDone', '1');
    window.Chart = function () { return { destroy() {}, update() {} }; };
  }, { m: menu, o: overlay });
  await p.goto(pathToFileURL(source).href);
  await p.waitForFunction(() => typeof computePlatingData === 'function' && typeof buildPlatingHtml === 'function');
  const res = await p.evaluate(({ residents, rooms }) => {
    REGISTRY_LIST.splice(0, REGISTRY_LIST.length, ...residents.map((r) => ({ ...r })));
    anaphRooms.splice(0, anaphRooms.length, ...rooms);
    Object.keys(REGISTRY_MAP).forEach((k) => delete REGISTRY_MAP[k]); REGISTRY_LIST.forEach((r) => { REGISTRY_MAP[r.room.toLowerCase()] = r; });
    const diab = REGISTRY_LIST.filter((r) => hasCarbAccommodation(r)).map((r) => r.room);
    const meals = [];
    for (const day of ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']) for (const period of ['breakfast', 'lunch', 'dinner']) {
      const pd = computePlatingData(period, '3', day);
      if (!pd) continue;
      const div = document.createElement('div'); div.innerHTML = buildPlatingHtml(pd, false);
      const rows = {};
      div.querySelectorAll('tr').forEach((tr) => { const td = tr.querySelectorAll('td'); if (td.length >= 2 && diab.includes(td[1].textContent.trim())) rows[td[1].textContent.trim()] = tr.className; });
      const missing = diab.filter((r) => !(r in rows));
      const notGreen = diab.filter((r) => r in rows && !/ps-diabetic/.test(rows[r]) && !/ps-anaph-row|ps-roommate-row/.test(rows[r]));
      meals.push({ meal: day.slice(0, 3) + ' ' + period, missing, notGreen });
    }
    // The Excel sheet: a diabetic on the regular plate is filled 92D050.
    const pd = computePlatingData('breakfast', '3', 'TUESDAY');
    const regDiab = (pd.regularNotes || []).filter((r) => r.diabetic).map((r) => r.room);
    // Review fold: dark mode. A diabetic notes row reads green, not the dark grey of a notes row.
    document.documentElement.setAttribute('data-theme', 'dark');
    const host = document.createElement('div'); host.id = 'dg-dark'; host.innerHTML = buildPlatingHtml(pd, false); document.body.appendChild(host);
    const darkRows = [...host.querySelectorAll('tr.ps-notes-row.ps-diabetic')].map((tr) => getComputedStyle(tr).backgroundColor);
    host.remove(); document.documentElement.removeAttribute('data-theme');
    return { diab, meals, regDiab, darkRows };
  }, { residents: state.residents, rooms: state.anaphRooms });
  check('the frozen list has diabetic residents', res.diab.length >= 5, res.diab.length);
  for (const m of res.meals) check('Wk3 ' + m.meal + ': every diabetic is listed, in green', !m.missing.length && !m.notGreen.length, m);
  check('a diabetic on the regular plate is marked for the Excel and print copies', res.regDiab.length > 0, res.regDiab);
  check('dark mode: a diabetic notes row is green', res.darkRows.length > 0 && res.darkRows.every((c) => c === 'rgb(42, 90, 26)'), res.darkRows.slice(0, 3));
  const src = await p.evaluate(() => document.documentElement.outerHTML.length);
  check('page loaded', src > 0, src);
} finally { await browser.close(); }
// The print and Excel colours are checked in tests/diabetic_green_gate.mjs (a browser gate reads no file but the frozen copy).
check('no page errors', !errors.length, errors);
const failed = results.filter((r) => !r.pass).length;
console.log(`\nDiabetic green: ${results.length - failed}/${results.length}`);
process.exit(failed ? 1 : 0);
