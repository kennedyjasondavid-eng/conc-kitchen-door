// tests/browser/meal_close_offclick.mjs — 2026-12-06. Jason: the meal editor needs a close X when you are scrolled
// down, and should close when you click off it, asking to save changes first.
// Checks, at 2000 px (side panel), 1280 px (meal in the page) and 390 px (full screen):
//   - Close stays on screen at the top of the meal after it scrolls to its end;
//   - a click on the page beside the side panel closes an unchanged meal, and asks about a changed one
//     (Stay and keep editing keeps it open with the change; Discard changes closes it);
//   - a click on another meal card opens that meal, a click on a button beside it does its own job, and a press that
//     starts inside the meal and ends outside never closes it;
//   - in the page and on a phone, a click off never closes the meal.
// Made-up menu only; no network, nothing sent.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
import { published } from '../helpers/published.mjs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass && detail !== undefined ? ' ' + JSON.stringify(detail) : '')); };
const menu = published('menu_current.json').menu;
const d = menu['3'].SUNDAY;
Object.assign(d, { dinner: 'Audit Chili', dinner_veg: 'Audit Vegan Chili', dinner_mainItem: 'Audit Chili', dinner_mainAlt: '', dinner_sides: '', dinner_halal: '', dinner_flags: {},
  dinner_slots: { main: { recipeName: 'Audit Chili', recipeId: 'audit-chili', flags: {} }, veganalt: { manual: 'Audit Vegan Chili', flags: {} } },
  dinner_altMeals: [], dinner_altMealsNone: false, dinner_softAlt: '', dinner_noPorkAlt: '' });
delete d.dinner_original;
const browser = await chromium.launch();
const pause = (p, ms = 150) => p.waitForTimeout(ms);
const isOpen = (p) => p.evaluate(() => !!mcMenuEditKey && document.getElementById('mc-menu-edit-panel').style.display !== 'none');
const asks = (p) => p.locator('.door-ask').count();
async function boot(width) {
  const p = await browser.newPage({ viewport: { width, height: 900 } });
  p.on('pageerror', (e) => errors.push(width + ': ' + e.message));
  p.on('dialog', async (x) => { await x.accept(); });
  await p.route(/^https?:/, (r) => r.abort());
  await p.addInitScript((m) => { localStorage.setItem('concUploadedMenu', JSON.stringify(m)); localStorage.setItem('concMenuBase', '{}'); localStorage.setItem('concAltFlagSweepV1', 'done'); window.Chart = function () { return { destroy() {}, update() {} }; }; }, menu);
  await p.goto(pathToFileURL(source).href);
  await p.waitForFunction(() => typeof openMenuEdit === 'function');
  await p.evaluate(() => { DOOR_RECIPE_DATA = [{ recipeName: 'Audit Chili', recipeId: 'audit-chili', allergens: ['None'], category: 'protein', stream: 'regular' }]; showScreen('menu-config'); });
  await pause(p, 400);
  return p;
}
const open = async (p) => { await p.evaluate(() => openMenuEdit(3, 'SUNDAY', 'dinner')); await pause(p); };
/* Re-pinned 2026-12-06 (rise to meet, slice j): a settled dish is one line; Change opens its controls first. */
const makeChange = async (p) => { await p.evaluate(() => { if (document.querySelector('[data-slot="main"][data-dish-folded]')) doorDishToggle('main'); }); await p.locator('#slot-showas-main').fill('Audit renamed chili'); await p.locator('#slot-showas-main').dispatchEvent('change'); await pause(p); };
// The page beside the panel: the subtitle under the Menu Config title (plain text, no handler).
const offSpot = (p) => p.locator('#screen-menu-config .topbar-sub');

try {
  for (const width of [2000, 1280, 390]) {
    const p = await boot(width);
    await open(p);
    // Close in view at the end of the meal.
    const view = await p.evaluate(async () => {
      const panel = document.getElementById('mc-menu-edit-panel');
      const fixed = getComputedStyle(panel).position === 'fixed';
      if (fixed) panel.scrollTop = panel.scrollHeight; else panel.scrollIntoView({ block: 'end' });
      document.getElementById('mc-menu-edit-footer').scrollIntoView({ block: 'end' });
      await new Promise((r) => setTimeout(r, 200));
      const btn = document.querySelector('#mc-menu-edit-head .mc-close-btn');
      const r = btn.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      const head = document.getElementById('mc-menu-edit-head').getBoundingClientRect(), pr = panel.getBoundingClientRect();
      // A panel that scrolls itself: the head sits at its top edge, with nothing of the meal showing above it.
      const flush = !fixed || head.top - pr.top <= 3;
      return { inView: r.top >= 0 && r.bottom <= innerHeight && r.width > 0, onTop: !!hit && (hit === btn || btn.contains(hit)), text: btn.textContent.trim(), top: Math.round(r.top), flush, gap: Math.round(head.top - pr.top) };
    });
    check(width + ' Close stays on screen and clickable after scrolling to the end of the meal', view.inView && view.onTop && view.flush && view.text === 'Close', view);
    await p.locator('#mc-menu-edit-head .mc-close-btn').click(); await pause(p);
    check(width + ' Close closes an unchanged meal with no question', !(await isOpen(p)) && (await asks(p)) === 0);

    if (width === 2000) {
      await open(p);
      await offSpot(p).click(); await pause(p);
      check(width + ' a click beside the side panel closes an unchanged meal', !(await isOpen(p)) && (await asks(p)) === 0);

      await open(p); await makeChange(p);
      await offSpot(p).click(); await pause(p);
      check(width + ' a click beside a changed meal asks first', (await asks(p)) === 1 && (await isOpen(p)));
      await p.locator('.door-ask button', { hasText: /Stay and keep editing/ }).click(); await pause(p);
      check(width + ' Stay and keep editing keeps the meal open with its change', (await isOpen(p)) && (await p.locator('#slot-showas-main').inputValue()) === 'Audit renamed chili' && (await asks(p)) === 0);
      await offSpot(p).click(); await pause(p);
      await p.locator('.door-ask button', { hasText: /Discard changes/ }).click(); await pause(p);
      const kept = await p.evaluate(() => getMenuData()['3'].SUNDAY.dinner);
      check(width + ' Discard changes closes the meal and saves nothing', !(await isOpen(p)) && kept === 'Audit Chili', kept);

      // A press inside the meal that ends outside (selecting words) never closes it.
      await open(p);
      const box = await p.locator('#mc-menu-edit-title').boundingBox();
      const off = await offSpot(p).boundingBox();
      await p.mouse.move(box.x + 4, box.y + box.height / 2); await p.mouse.down();
      await p.mouse.move(off.x + 4, off.y + off.height / 2, { steps: 4 }); await p.mouse.up(); await pause(p);
      check(width + ' a drag from inside the meal to the page never closes it', await isOpen(p));

      // Another meal card opens that meal.
      // A card's handler is set in code (td.onclick), not as an attribute: tag one to find it.
      const hasCell = await p.evaluate(() => { const td = [...document.querySelectorAll('#mc-grid td')].find((x) => typeof x.onclick === 'function' && !/SUNDAY/.test(String(x.dataset && x.dataset.day || ''))) ; if (td) td.setAttribute('data-audit-cell', '1'); return !!td; });
      const cell = p.locator('[data-audit-cell]').first();
      if (hasCell) {
        await cell.click(); await pause(p, 300);
        const key = await p.evaluate(() => mcMenuEditKey);
        check(width + ' a click on another meal card opens that meal', (await isOpen(p)) && !!key && key !== '3|SUNDAY|dinner', key);
      } else check(width + ' a meal card is on the page', false, 'no meal card');
      // A button beside the panel (a week tab) does its own job and leaves the meal alone.
      await open(p);
      const tab = p.locator('#screen-menu-config button', { hasText: /^Week 2$/ }).first();
      if (await tab.count()) { await tab.click(); await pause(p); check(width + ' a week tab beside the panel leaves the meal open', await isOpen(p)); }
      else check(width + ' a week tab is on the page', false);
    } else {
      await open(p);
      const target = width === 1280 ? offSpot(p) : null;
      if (target) { await target.click(); await pause(p); }
      else await p.evaluate(() => doorMealPanelClickOff(document.querySelector('#screen-menu-config .topbar-sub')));
      check(width + ' a click off never closes the meal ' + (width === 1280 ? 'in the page' : 'on a phone'), await isOpen(p));
    }
    await p.close();
  }
  check('no uncaught browser errors', errors.length === 0, errors);
} finally { await browser.close(); }
const failed = results.filter((r) => !r.pass);
console.log(`${results.length - failed.length}/${results.length} passed`);
process.exitCode = failed.length ? 1 : 0;
