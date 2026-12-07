// tests/browser/meal_panel_small_fixes.mjs — 2026-12-06. The meal editor small fixes (slice a of the calmer meal panel;
// Jason: "Follow leans on all four, start with the small fixes").
// Checks, at 2000 px (side panel) and 390 px (phone):
//   - the footer names the gluten flag Gluten, as the editor does (it said Wheat);
//   - with no resident list on this computer, a plate never says "0 residents get this plate": the count is not available;
//     with a list, the count is still shown;
//   - the Gluten free label in Other plates sits level with its box (it sat at the foot of the row);
//   - the date chooser reads "Or pick a date", in sentence case (it read ANOTHER DATE);
//   - on a phone the menu button never covers the meal title;
//   - nothing else lost: the Gluten free box, the plate card, the date box and Save are all still there.
// Made-up residents only; no network, nothing sent.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
import { published } from '../helpers/published.mjs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass && detail !== undefined ? ' ' + JSON.stringify(detail) : '')); };
const menu = published('menu_current.json').menu;
const d = menu['1'].SATURDAY;
// A made-up lunch with gluten on the regular plate, a gluten-free plate and a soft plate.
Object.assign(d, { lunch: 'Audit Chicken, Audit Rice', lunch_veg: 'Audit Tofu', lunch_mainItem: 'Audit Chicken', lunch_sides: 'Audit Rice',
  lunch_flags: { hasGluten: true, hasSoy: true }, lunch_allergens: 'gluten, soy',
  lunch_slots: { main: { manual: 'Audit Chicken', flags: { hasGluten: true, hasSoy: true } }, starch: { manual: 'Audit Rice', flags: {} }, veganalt: { manual: 'Audit Tofu', flags: { hasSoy: true } } },
  lunch_gfAlt: 'Audit Plain Chicken, Audit Rice', lunch_altMeals: [{ type: 'soft', text: 'Audit Soft Chicken' }], lunch_altMealsNone: false });
delete d.lunch_original;
const browser = await chromium.launch();
const pause = (p, ms = 200) => p.waitForTimeout(ms);
async function boot(width) {
  const p = await browser.newPage({ viewport: { width, height: 900 } });
  p.on('pageerror', (e) => errors.push(width + ': ' + e.message));
  p.on('dialog', async (x) => { await x.accept(); });
  await p.route(/^https?:/, (r) => r.abort());
  await p.addInitScript((m) => { localStorage.setItem('concUploadedMenu', JSON.stringify(m)); localStorage.setItem('concMenuBase', '{}'); localStorage.setItem('concAltFlagSweepV1', 'done'); window.Chart = function () { return { destroy() {}, update() {} }; }; }, menu);
  await p.goto(pathToFileURL(source).href);
  await p.waitForFunction(() => typeof openMenuEdit === 'function');
  await p.evaluate(() => { REGISTRY_LIST.splice(0, REGISTRY_LIST.length); showScreen('menu-config'); });
  await pause(p, 400);
  return p;
}
const open = async (p) => { await p.evaluate(() => openMenuEdit(1, 'SATURDAY', 'lunch')); await pause(p, 500); };

try {
  for (const width of [2000, 390]) {
    const p = await boot(width);
    await open(p);
    const foot = await p.evaluate(() => document.getElementById('mc-footer-summary').textContent);
    check(width + ' the footer names Gluten, not Wheat', /Gluten/.test(foot) && !/Wheat/i.test(foot), foot);

    const noList = await p.evaluate(() => ['door-alt-feedback-gfAlt', 'door-alt-feedback-0'].map((id) => (document.getElementById(id) || {}).textContent || ''));
    check(width + ' with no resident list a plate never says 0 residents', noList.every((t) => t && !/\b0 residents\b/.test(t) && /not available/.test(t)), noList);
    // Review fold: an unnamed anaphylactic plate with no list still says to check the anaphylactic list.
    const anaph = await p.evaluate(() => { doorAddPlateRow('anaphAlt'); updateSlotSummary(); const el = document.getElementById('door-alt-feedback-anaphAlt'); return el ? el.textContent : ''; });
    check(width + ' with no resident list an unnamed anaphylactic plate says to check the list', /not available/.test(anaph) && /NOT READY/.test(anaph) && /Check the anaphylactic list/.test(anaph), anaph);

    await p.evaluate(() => {
      REGISTRY_LIST.push({ room: '901a', name: 'Audit Resident', tags: ['GF'], section: 'Gluten Free', accommodations: [], allergens: [] });
      REGISTRY_LIST.push({ room: '902a', name: 'Audit Resident Two', tags: ['Soft Meals'], section: 'Soft Meals', accommodations: [], allergens: [] });
      updateSlotSummary();
    });
    await pause(p);
    const withList = await p.evaluate(() => (document.getElementById('door-alt-feedback-gfAlt') || {}).textContent || '');
    check(width + ' with a resident list the count is shown', /\b1 resident gets this plate\b/.test(withList) && !/not available/.test(withList), withList);

    const label = await p.evaluate(() => {
      const row = document.querySelector('.mc-kalt-row[data-kalt="gfAlt"]');
      const l = row.querySelector('label'), i = row.querySelector('input');
      return { gap: Math.abs(l.getBoundingClientRect().top - i.getBoundingClientRect().top), caps: getComputedStyle(l).textTransform, text: l.textContent, box: !!i, card: !!document.getElementById('door-alt-plate-gfAlt') };
    });
    check(width + ' the Gluten free label sits level with its box, in sentence case', label.gap <= 12 && label.caps === 'none' && label.text === 'Gluten free' && label.box && label.card, label);

    const date = await p.evaluate(() => {
      const i = document.getElementById('mc-when-date'); const l = i && i.closest('label');
      return { has: !!i, text: l ? l.textContent.trim() : '', caps: l ? getComputedStyle(l).textTransform : '' };
    });
    check(width + ' the date chooser reads Or pick a date, not in capitals', date.has && /^Or pick a date/.test(date.text) && date.caps === 'none', date);

    if (width === 390) {
      const cover = await p.evaluate(() => {
        const b = document.getElementById('mobile-menu-btn').getBoundingClientRect(), t = document.getElementById('mc-menu-edit-title').getBoundingClientRect();
        return { overlap: !(b.right <= t.left || t.right <= b.left || b.bottom <= t.top || t.bottom <= b.top), btn: [Math.round(b.left), Math.round(b.right)], title: [Math.round(t.left), Math.round(t.right), Math.round(t.top)] };
      });
      check(width + ' the menu button never covers the meal title', !cover.overlap, cover);
    }
    check(width + ' Save and Close are still in the meal', await p.evaluate(() => !!document.getElementById('mc-menu-save-btn') && !!document.querySelector('#mc-menu-edit-head .mc-close-btn')));
    await p.close();
  }
  check('no uncaught browser errors', errors.length === 0, errors);
} finally { await browser.close(); }
const failed = results.filter((r) => !r.pass);
console.log(`${results.length - failed.length}/${results.length} passed`);
process.exitCode = failed.length ? 1 : 0;
