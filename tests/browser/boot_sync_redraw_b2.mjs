// B2 (HOUSE walkthrough fix plan 2026-11-28 §4 B2; friction log 1, 2), in the real page at 1280 and 390 px. A computer
// holding an older copy of the menu opens DOOR; the kitchen's menu_current.json arrives after the first paint. The
// sidebar Today lunch and dinner, today's routing panel and Menu Config are drawn again from the kitchen's menu, and the
// menu-source banner is checked again after the sync. With no menu at all and the kitchen unreachable, the banner never
// tells a novice to import a menu workbook first.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
import { published as frozen } from '../helpers/published.mjs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass ? ' ' + JSON.stringify(detail).slice(0, 700) : '')); };
const published = frozen('menu_current.json');
// The kitchen copy: every lunch and dinner renamed, so whatever today is, its meals read from it can be told apart.
const kitchen = JSON.parse(JSON.stringify(published));
for (const w of Object.keys(kitchen.menu)) for (const d of Object.keys(kitchen.menu[w])) {
  const day = kitchen.menu[w][d];
  day.lunch = 'Kitchen Copy Lunch ' + w + d.slice(0, 3); day.dinner = 'Kitchen Copy Dinner ' + w + d.slice(0, 3);
  delete day.lunch_slots; delete day.dinner_slots; delete day.lunch_mainItem; delete day.dinner_mainItem;
}
kitchen._meta = Object.assign({}, kitchen._meta, { exported: new Date(Date.now() + 60000).toISOString() });
const browser = await chromium.launch();
async function boot(width, height, { local, serveKitchen }) {
  const p = await browser.newPage({ viewport: { width, height } });
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('dialog', async (d) => { await d.accept(); });
  await p.route(/^https?:/, async (r) => {
    const u = r.request().url();
    if (serveKitchen && /menu_current\.json/.test(u)) {
      await new Promise((res) => setTimeout(res, 400));   // arrives after the first paint
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(kitchen) });
    }
    return r.abort();
  });
  await p.addInitScript(({ m }) => {
    if (sessionStorage.getItem('_s')) return; sessionStorage.setItem('_s', '1');
    if (m) { localStorage.setItem('concUploadedMenu', JSON.stringify(m)); localStorage.setItem('concUploadedMenuTimestamp', '1'); }
    localStorage.setItem('concMenuBase', '{}');
    localStorage.setItem('concAltFlagSweepV1', 'done'); localStorage.setItem('concOperatorName', 'QA Lead'); localStorage.setItem('concFirstRunDone', '1');
    window.Chart = function () { return { destroy() {}, update() {} }; };
  }, { m: local });
  await p.goto(pathToFileURL(source).href);
  await p.waitForFunction(() => typeof openMenuEdit === 'function');
  return p;
}
try {
  for (const [w, h] of [[1280, 900], [390, 860]]) {
    // 1. An older copy on this computer; the kitchen's copy arrives after the first paint.
    let p = await boot(w, h, { local: published.menu, serveKitchen: true });
    const first = await p.evaluate(() => document.getElementById('sidebar-lunch-name').textContent);
    await p.evaluate(() => showScreen('menu-config', document.querySelector('[data-screen="menu-config"]')));
    await p.waitForFunction(() => typeof _doorBootMenuSyncDone !== 'undefined' && _doorBootMenuSyncDone, null, { timeout: 15000 }).catch(() => {});
    await p.waitForTimeout(200);
    const after = await p.evaluate(() => ({
      done: typeof _doorBootMenuSyncDone !== 'undefined' && _doorBootMenuSyncDone,
      lunch: document.getElementById('sidebar-lunch-name').textContent,
      dinner: document.getElementById('sidebar-dinner-name').textContent,
      mealData: MEAL_DATA.lunch && MEAL_DATA.lunch.name, same: MEAL === MEAL_DATA,
      cards: (document.getElementById('screen-menu-config').textContent.match(/Kitchen Copy Lunch/g) || []).length,
      banner: (() => { const b = document.getElementById('mc-menu-source-banner'); return b.style.display === 'none' ? '' : b.textContent; })()
    }));
    check(w + ' the first paint was drawn from this computer’s older copy', !/Kitchen Copy/.test(first), first);
    check(w + ' after the sync the sidebar Today lunch and dinner are the kitchen’s', /^Kitchen Copy Lunch/.test(after.lunch) && /^Kitchen Copy Dinner/.test(after.dinner) && after.done, after);
    check(w + ' today’s meals are worked out again in place (MEAL is still MEAL_DATA)', /^Kitchen Copy Lunch/.test(after.mealData) && after.same, after);
    check(w + ' Menu Config is drawn again from the kitchen’s menu, with no menu-source banner', after.cards >= 7 && after.banner === '', after);
    const ctx = await p.evaluate(() => { const el = document.getElementById('today-meal-context') || document.querySelector('[id*="meal-context"]'); return el ? el.textContent : ''; });
    check(w + ' today’s meal panel reads the kitchen’s meals', /Kitchen Copy/.test(ctx), ctx.slice(0, 200));
    await p.close();
    // 2. No menu on this computer and the kitchen unreachable: the banner waits, then says what to do, never a workbook.
    p = await boot(w, h, { local: null, serveKitchen: false });
    await p.evaluate(() => showScreen('menu-config', document.querySelector('[data-screen="menu-config"]')));
    await p.waitForFunction(() => _doorBootMenuSyncDone, null, { timeout: 15000 }).catch(() => {});
    await p.waitForTimeout(200);
    const b = await p.evaluate(() => { const el = document.getElementById('mc-menu-source-banner'); return { shown: el.style.display !== 'none', text: el.textContent }; });
    check(w + ' kitchen unreachable: the banner says DOOR couldn’t get the kitchen’s menu, and never to import a workbook first',
      b.shown && /couldn’t get the kitchen’s menu/.test(b.text) && /ask Jason/.test(b.text) && !/workbook|Import/i.test(b.text), b);
    await p.close();
  }
  check('no uncaught browser errors', errors.length === 0, errors);
} finally { await browser.close(); }
const failed = results.filter((r) => !r.pass).length;
console.log((results.length - failed) + '/' + results.length + ' passed');
if (failed) process.exit(1);
