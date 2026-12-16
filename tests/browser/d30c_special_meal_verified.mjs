// D30c, special-meal verification (HOUSE register D30c; Jason, 2026-12-16, rulings index: "Verification must reflect actual
// allergen knowledge, independent of the event name or the existence of a complete meal object"), in the real page.
// The upcoming special meals list in Edit Menu says "allergens not verified" from what is known about the saved meal's
// dishes (D30a's one owner, doorTypedDishUnanswered, and the label check), never from the event name or the meal copy.
//   1. A special meal with an event name and a meal copy holding typed dishes nobody answered (gravy and dessert under
//      "Also on the plate") names them: "allergens not verified: Gravy, Yule Log".
//   2. A special meal whose every dish is answered (declared, or linked with its label checked) says nothing.
//   3. A dish whose label is not checked is named.
//   4. A special meal with no meal copy (an older save, or one synced from elsewhere) still says "allergens not verified".
//   7. Review fold: the list reads the meal as its plating sheet does, so a vegan or halal line version nobody answered
//      and a linked recipe whose label is not checked on today's list are named too.
//   5. A meal copy holding no dish cannot be answered: "allergens not verified".
//   6. Saving a special meal no longer writes a "verified" mark from the event name (EXPO and HUB never read it; the
//      plating sheet already reads the dishes).
// Invented meals only; nothing is sent. Authored to fail on DOOR main 7c00e3e.
import path from 'node:path'; import fs from 'node:fs';
import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
const req = createRequire(import.meta.url);
let pw; try { pw = req('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass ? ' ' + String(JSON.stringify(detail === undefined ? null : detail)).slice(0, 700) : '')); };

const menu = {};
for (const w of [1, 2, 3, 4]) { menu[w] = {}; for (const d of ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']) {
  const day = menu[w][d] = {}; for (const p of ['breakfast', 'lunch', 'dinner']) Object.assign(day, { [p]: 'Plain Rice', [p + '_mainItem']: 'Plain Rice', [p + '_sides']: '', [p + '_veg']: 'Plain Rice', [p + '_flags']: {}, [p + '_gfMeal']: 'Plain Rice' });
} }
// Dates far ahead so they always count as upcoming.
const meal = (slots) => ({ '': 'Gate Festive Dinner', _slots: slots });
const specials = {
  '2099-12-25-dinner': { specialName: 'Gate Festive Dinner', eventName: 'Gate Feast', veg: '', allergens: ['hasDairy'], verified: true,
    _meal: meal({ main: { manual: 'Gate Roast Beef', flags: { hasBeef: true }, declared: true },
      platextras: [{ manual: 'Gravy', flags: {} }, { manual: 'Yule Log', flags: {} }] }) },
  '2099-12-26-dinner': { specialName: 'Gate Boxing Day', eventName: 'Gate Feast Two', veg: '', allergens: [], verified: true,
    _meal: meal({ main: { manual: 'Gate Turkey Soup', flags: { hasTurkey: true, hasGluten: true }, declared: true },
      starch: { manual: 'Gate Bread', flags: { hasGluten: true }, declared: true } }) },
  '2099-12-27-dinner': { specialName: 'Gate Label Day', eventName: 'Gate Feast Three', veg: '', allergens: [], verified: true,
    _meal: meal({ main: { manual: 'Gate Stew', flags: {}, declared: true }, xtra: { recipeName: 'Gate Bought Pie', labelUnchecked: true, flags: {} } }) },
  '2099-12-28-dinner': { specialName: 'Gate Sheet Dinner', veg: '', allergens: [], verified: false },
  '2099-12-29-dinner': { specialName: 'Gate Empty Copy', eventName: 'Gate Feast Four', veg: '', allergens: [], verified: true, _meal: meal({}) },
  '2099-12-30-dinner': { specialName: 'Gate Line Version', eventName: 'Gate Feast Five', veg: '', allergens: [], verified: true,
    _meal: meal({ main: { manual: 'Gate Roast', flags: {}, declared: true },
      starch: { manual: 'Gate Mash', flags: { hasDairy: true }, declared: true, lines: { vegan: { mode: 'swap', manual: 'Gate Vegan Mash', flags: {} } } } }) }
};

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, timezoneId: 'America/Toronto' });
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push(e.message));
await page.route(/^https?:/, (r) => r.abort());
await page.addInitScript(({ menu, specials }) => {
  if (sessionStorage.getItem('d30cBooted')) return; sessionStorage.setItem('d30cBooted', '1');
  localStorage.clear(); localStorage.setItem('concUploadedMenu', JSON.stringify(menu)); localStorage.setItem('concMenuBase', '{}');
  localStorage.setItem('concSpecialMeals', JSON.stringify(specials));
  localStorage.setItem('concRegistryState', JSON.stringify({ residents: [], anaphRooms: [] }));
  localStorage.setItem('concAltFlagSweepV1', '1'); localStorage.setItem('concFirstRunDone', '1'); localStorage.setItem('concOperatorName', 'QA Lead');
  window.Chart = function () { return { destroy() {}, update() {} }; };
}, { menu, specials });
await page.goto(pathToFileURL(source).href);
await page.waitForFunction(() => typeof renderSpecialsBanner === 'function');
const rows = await page.evaluate(() => { renderSpecialsBanner(); const list = document.getElementById('mc-specials-list');
  return list ? [...list.children].map((d) => d.textContent.replace(/\s+/g, ' ').trim()) : []; });
const row = (date) => rows.find((r) => r.startsWith(date)) || '';

check('1 an event name and a meal copy do not make it verified: the dishes nobody answered are named',
  /allergens not verified: Gravy, Yule Log/.test(row('2099-12-25')), row('2099-12-25'));
check('2 every dish answered: no warning', row('2099-12-26') && !/not verified|unverified/i.test(row('2099-12-26')), row('2099-12-26'));
check('3 a dish whose label is not checked is named', /allergens not verified: Gate Bought Pie/.test(row('2099-12-27')), row('2099-12-27'));
check('4 a special meal with no meal copy still warns', /allergens not verified$/.test(row('2099-12-28')), row('2099-12-28'));
check('5 a meal copy holding no dish warns', /allergens not verified$/.test(row('2099-12-29')), row('2099-12-29'));
check('7 a vegan line version nobody answered is named (as the plating sheet names it)', /allergens not verified: Gate Vegan Mash/.test(row('2099-12-30')), row('2099-12-30'));
const html = fs.readFileSync(source, 'utf8');
check('6 saving a special meal writes no "verified" mark from the event name', !/verified: !!eventName/.test(html), null);
check('no page errors', errors.length === 0, errors);
await browser.close();
const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
