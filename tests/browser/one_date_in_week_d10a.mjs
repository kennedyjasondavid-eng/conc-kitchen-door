// tests/browser/one_date_in_week_d10a.mjs — 2026-12-15, HOUSE service workplan child D10a (relief walk). A one-date
// change shows in the Edit Menu week grid on the date it is for, and only there.
//
// Before D10a: every stored swap is for one date, but the grid showed the first upcoming swap of a slot as "Swapped" in
// that slot's column, whatever date the column is headed with. A one-date change read as if the every-week meal had
// changed, and a change four weeks out (the next turn) sat under the nearer date the column names.
//
// Checks (the editor's own one-date save, doorSaveJustOn, on the built-in menu; no network, nothing sent):
//   - a change for the column's date shows there, marked "This date only, <date>", with the every-week meal named;
//   - a change for the next turn (28 days on) leaves the column on the every-week meal and notes "Changed for <date>";
//   - no page error.
// Authored to fail on main 83648c4.
import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass && detail !== undefined ? ' ' + JSON.stringify(detail) : '')); };
const browser = await chromium.launch();
async function run(later) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('dialog', async (x) => { await x.accept(); });
  await p.route(/^https?:/, (r) => r.abort());
  await p.addInitScript(() => { window.Chart = function () { return { destroy() {}, update() {} }; }; });
  await p.goto(pathToFileURL(source).href);
  await p.waitForFunction(() => typeof doorSaveJustOn === 'function' && typeof renderMenuConfig === 'function');
  const out = await p.evaluate(async (later) => {
    showScreen('menu-config'); mcWeek = 1; renderMenuConfig();
    const every = (getMenuData()['1']['MONDAY'] || {}).lunch;
    openMenuEdit(1, 'MONDAY', 'lunch');
    _doorSaveWhen = 'date'; if (later) _doorJustOnLater = 28;
    const flags = Object.assign({}, (getMenuData()['1']['MONDAY'] || {}).lunch_flags || {});
    const pr = doorSaveJustOn('Test Swap Dish', 'Test Vegan Swap', flags);
    for (let i = 0; i < 10; i++) { await new Promise((r) => setTimeout(r, 150)); const go = [...document.querySelectorAll('.door-ask button')].find((b) => /^(Save anyway|Save)$/i.test(b.textContent.trim())); if (go) go.click(); }
    const ok = await pr;
    closeMenuEdit(true); renderMenuConfig();
    const cell = document.querySelectorAll('#mc-grid-body tr')[1].children[2];
    return { ok, every, keys: Object.keys(loadMealSwaps()), cell: cell.innerText.replace(/\s+/g, ' ').trim(), head: document.querySelectorAll('#mc-grid-head th')[2].innerText.replace(/\s+/g, ' ').trim() };
  }, later);
  await p.close();
  return out;
}
const near = await run(false);
const dateWord = (near.head.match(/[A-Z][a-z]{2} \d{1,2}/) || [''])[0];
check('the one-date change was saved for the date the column is headed with', near.ok && near.keys.length === 1, near);
check('it shows in that column, marked "This date only" with that date', near.cell.startsWith('Test Swap Dish') && near.cell.includes('This date only, ' + dateWord), near.cell);
check('the every-week meal is named under it', near.cell.includes('Every week: ' + near.every), near.cell);
check('it no longer reads "Swapped" (as if the rotation changed)', !/Swapped/.test(near.cell), near.cell);
const far = await run(true);
check('a change for the next turn leaves this column on the every-week meal', far.ok && far.cell.startsWith(far.every) && !far.cell.startsWith('Test Swap Dish'), far.cell);
check('and notes the date it is for', /Changed for [A-Z][a-z]{2} \d{1,2}: Test Swap Dish/.test(far.cell), far.cell);
// Review fold: an older swap with no _rotationSlot (four weeks on) and two special meals on one slot all stay in view.
{
  const p = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  p.on('pageerror', (e) => errors.push(e.message));
  await p.route(/^https?:/, (r) => r.abort());
  await p.addInitScript(() => { window.Chart = function () { return { destroy() {}, update() {} }; }; });
  await p.goto(pathToFileURL(source).href);
  await p.waitForFunction(() => typeof renderMenuConfig === 'function');
  const r = await p.evaluate(() => {
    showScreen('menu-config'); mcWeek = 1;
    const sun = getWeekStartDate(1); const at = (n) => { const d = new Date(sun); d.setDate(sun.getDate() + 1 + n); return doorDateKey(d); };
    localStorage.setItem('concMealSwaps', JSON.stringify({ [at(28) + '-lunch']: { specialName: 'Legacy Swap', veg: '' } }));
    localStorage.setItem('concSpecialMeals', JSON.stringify({ [at(0) + '-dinner']: { specialName: 'Test Gala Roast', eventName: 'Gala' }, [at(28) + '-dinner']: { specialName: 'Test Winter Feast', eventName: 'Feast' } }));
    renderMenuConfig();
    const rows = document.querySelectorAll('#mc-grid-body tr');
    return { lunch: rows[1].children[2].innerText.replace(/\s+/g, ' ').trim(), dinner: rows[2].children[2].innerText.replace(/\s+/g, ' ').trim() };
  });
  check('an older swap with no slot label, four weeks on, is noted with its date', /Changed for [A-Z][a-z]{2} \d{1,2}: Legacy Swap/.test(r.lunch), r.lunch);
  check('a special meal shows on its date and a later one on the same slot is noted', r.dinner.startsWith('Test Gala Roast') && /Special meal [A-Z][a-z]{2} \d{1,2}: Test Winter Feast/.test(r.dinner), r.dinner);
  await p.close();
}
check('no page error', errors.length === 0, errors);
await browser.close();
const failed = results.filter((r) => !r.pass).length;
console.log(`one_date_in_week_d10a: ${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
