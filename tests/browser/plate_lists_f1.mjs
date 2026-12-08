// F1 of the HOUSE plate final-state plan (conc-kitchen-house docs/HOUSE_PLATE_FINAL_STATE_PLAN_2026-11-30.md, §5 F1), in
// the real page at 1280 and 390 px (F1 independent review, P2): the item boxes of Also on the plate. Two sides typed in
// the side boxes each ask their own question under their own box, and each "part of the dish" button (a real click, so
// the inline-handler allowlist is exercised) moves its dish to the next item; + Add another item (a real click) adds an
// empty box that takes the cursor and is no change; taking out a middle item moves the next one up; Save writes the list
// and reopening shows the same items. The published menu and overlay, network blocked, no resident data. Authored red on
// main 823800d (no item boxes there).
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
import { published } from '../helpers/published.mjs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass ? ' ' + JSON.stringify(detail).slice(0, 500) : '')); };
const menu = published('menu_current.json').menu;
const overlay = published('menu_overlay.json');
const browser = await chromium.launch();
async function boot(width) {
  const p = await browser.newPage({ viewport: { width, height: 900 } });
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('dialog', async (d) => { await d.accept(); });
  await p.route(/^https?:/, (r) => r.abort());
  await p.addInitScript(({ m, o }) => {
    if (sessionStorage.getItem('_s')) return; sessionStorage.setItem('_s', '1');
    localStorage.setItem('concUploadedMenu', JSON.stringify(m)); localStorage.setItem('concMenuBase', JSON.stringify(o));
    localStorage.setItem('concAltFlagSweepV1', 'done'); localStorage.setItem('concOperatorName', 'QA');
    window.Chart = function () { return { destroy() {}, update() {} }; };
  }, { m: menu, o: overlay });
  await p.goto(pathToFileURL(source).href);
  await p.waitForFunction(() => typeof openMenuEdit === 'function');
  await p.evaluate(() => { showScreen('menu-config'); window.doorAsk = async () => true; window.publishAndSync = () => {}; });
  return p;
}
const clickIn = (p, sel, attrPart) => p.evaluate(({ sel, attrPart }) => {
  const b = [...document.querySelectorAll(sel)].find(x => (x.getAttribute('onclick') || '').includes(attrPart));
  if (!b) return false; b.click(); return true;
}, { sel, attrPart });
try {
  for (const width of [1280, 390]) {
    const p = await boot(width);
    await p.evaluate(() => openMenuEdit(3, 'SATURDAY', 'lunch'));
    const opened = await p.evaluate(() => ({ first: MEAL_SLOT_STATE.platextras && MEAL_SLOT_STATE.platextras.recipeName, addBtns: document.querySelectorAll('.door-add-item').length }));
    check(width + ' the published strips open as the first item, with + Add another item after it', opened.first === 'Fajita Chicken Strips' && opened.addBtns >= 1, opened);
    // a question per box
    await p.evaluate(() => { slotSaveManual('xtra', 'Audit Bun'); slotSaveManual('vegside', 'Audit Pickle'); });
    const asks = await p.evaluate(() => [...document.querySelectorAll('.plate-item-ask')].map(x => x.getAttribute('data-plate-ask') + ':' + x.innerText.split('\n')[0]));
    check(width + ' each side typed asks its own question under its own box', asks.length === 2 && asks.some(a => /^xtra:.*Audit Bun/.test(a)) && asks.some(a => /^vegside:.*Audit Pickle/.test(a)), asks);
    const k1 = await clickIn(p, '.plate-item-keep', '"xtra"');
    const left = await p.evaluate(() => [...document.querySelectorAll('.plate-item-ask')].map(x => x.getAttribute('data-plate-ask')));
    const k2 = await clickIn(p, '.plate-item-keep', '"vegside"');
    const items = await p.evaluate(() => doorIdsFor(MEAL_SLOT_STATE, ['platextras']).map(k => k + '=' + (MEAL_SLOT_STATE[k] ? _slotText(MEAL_SLOT_STATE[k]) : '')));
    check(width + ' each Part of the dish (a real click) moves its dish; the other question stays until answered', k1 && k2 && JSON.stringify(left) === '["vegside"]'
      && JSON.stringify(items) === JSON.stringify(['platextras=Fajita Chicken Strips', 'platextras_2=Audit Bun', 'platextras_3=Audit Pickle']), { k1, k2, left, items });
    const labels = await p.evaluate(() => !!document.getElementById('slot-search-platextras_3') && document.body.innerText.includes('Part of the dish (not on the menu), item 3'));   // re-pinned 2026-12-07 (two lists slice m)
    check(width + ' each item is its own numbered box', labels);
    // take out the middle item
    const c = await clickIn(p, '.slot-clear', '"platextras_2"');
    const after = await p.evaluate(() => doorIdsFor(MEAL_SLOT_STATE, ['platextras']).map(k => k + '=' + (MEAL_SLOT_STATE[k] ? _slotText(MEAL_SLOT_STATE[k]) : '')));
    check(width + ' taking out the middle item moves the next one up, with nothing between', c && JSON.stringify(after) === JSON.stringify(['platextras=Fajita Chicken Strips', 'platextras_2=Audit Pickle']), after);
    // + Add another item: an empty box, focused, no change
    const sigBefore = await p.evaluate(() => doorMenuDraftSignature());
    const a = await clickIn(p, '.door-add-item', 'doorAddListItem');
    const add = await p.evaluate(() => ({ has: 'platextras_3' in MEAL_SLOT_STATE && MEAL_SLOT_STATE.platextras_3 === null, focus: document.activeElement && document.activeElement.id, sig: doorMenuDraftSignature() }));
    check(width + ' + Add another item (a real click) adds an empty box that takes the cursor', a && add.has && add.focus === 'slot-search-platextras_3', add);
    check(width + ' an empty added box is no change to the meal', add.sig === sigBefore);
    // Save and reopen
    const saved = await p.evaluate(async () => {
      const r = await Promise.race([saveMenuEdit(), new Promise((res) => setTimeout(() => res('timeout'), 6000))]);
      const st = (((JSON.parse(localStorage.getItem('concMenuBase') || '{}')['3'] || {}).SATURDAY || {}).lunch_slots || {}).platextras;
      closeMenuEdit(true); openMenuEdit(3, 'SATURDAY', 'lunch');
      return { r, stored: Array.isArray(st) ? st.map(x => x.recipeName || x.manual) : st, reopened: doorIdsFor(MEAL_SLOT_STATE, ['platextras']).map(k => _slotText(MEAL_SLOT_STATE[k])),
        words: getMenuData()['3'].SATURDAY.lunch, inName: Array.isArray(st) && st.every(x => x.inName === false) };
    });
    check(width + ' Save writes the list, every item out of the menu words', saved.r === true && JSON.stringify(saved.stored) === JSON.stringify(['Fajita Chicken Strips', 'Audit Pickle']) && saved.inName
      && !/Audit/.test(saved.words), saved);
    check(width + ' reopening shows the same items, in order', JSON.stringify(saved.reopened) === JSON.stringify(['Fajita Chicken Strips', 'Audit Pickle']), saved.reopened);
    await p.close();
  }
  check('no uncaught browser errors', errors.length === 0, errors);
} finally { await browser.close(); }
const failed = results.filter((r) => !r.pass).length;
console.log((results.length - failed) + '/' + results.length + ' passed');
if (failed) process.exit(1);
