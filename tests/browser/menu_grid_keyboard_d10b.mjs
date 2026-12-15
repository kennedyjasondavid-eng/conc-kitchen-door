// tests/browser/menu_grid_keyboard_d10b.mjs — 2026-12-15, HOUSE service workplan child D10b (relief walk). The Edit Menu
// week grid works by keyboard.
//
// Before D10b: each meal in the week grid was a table cell with only a click handler. Tab never reached it, so a keyboard
// user could not open a meal at all; a screen reader read it as plain text. The week tabs were drawn again on each
// choice, so focus fell back to the top of the page.
//
// Checks (the built-in menu; no network, nothing sent):
//   - Tab reaches a meal card, which is a button named with its day, date, meal and dish;
//   - Enter opens that meal and moves focus into it; Close puts focus back on the card;
//   - Space opens a meal too;
//   - a focused card shows a visible focus mark;
//   - choosing a week tab by keyboard keeps focus on the tab chosen, marked pressed;
//   - in Swap Slots mode, Enter picks a card and focus stays on it after the grid redraws;
//   - no page error.
// Authored to fail on main 025bbfb.
import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass && detail !== undefined ? ' ' + JSON.stringify(detail) : '')); };
const browser = await chromium.launch();
const p = await browser.newPage({ viewport: { width: 1280, height: 900 } });
p.on('pageerror', (e) => errors.push(e.message));
p.on('dialog', async (x) => { await x.accept(); });
await p.route(/^https?:/, (r) => r.abort());
await p.addInitScript(() => { window.Chart = function () { return { destroy() {}, update() {} }; }; });
await p.goto(pathToFileURL(source).href);
await p.waitForFunction(() => typeof renderMenuConfig === 'function' && typeof openMenuEdit === 'function');
await p.evaluate(() => { showScreen('menu-config'); mcWeek = 1; renderMenuConfig(); });

const active = () => p.evaluate(() => {
  const a = document.activeElement;
  return { tag: a && a.tagName, slot: a && a.dataset ? a.dataset.mcSlot || '' : '', id: a && a.id || '', role: a && a.getAttribute && a.getAttribute('role'), label: a && a.getAttribute && a.getAttribute('aria-label') || '', text: a ? (a.textContent || '').trim().slice(0, 40) : '', pressed: a && a.getAttribute && a.getAttribute('aria-pressed') };
});

// 1. Tab reaches a meal card.
await p.focus('#mc-week-tabs button:last-child');
let reached = null;
for (let i = 0; i < 40 && !reached; i++) { await p.keyboard.press('Tab'); const a = await active(); if (a.slot) reached = a; }
check('Tab reaches a meal card in the week grid', !!reached, reached);
check('the card is a button named with its day, date, meal and dish', reached && reached.role === 'button' && /^[A-Z][a-z]{2} [A-Z][a-z]{2} \d{1,2}, (Breakfast|Lunch|Dinner): .+\. Open the meal$/.test(reached.label), reached);
const ring = await p.evaluate(() => { const a = document.activeElement; const s = getComputedStyle(a); return { cell: !!(a.dataset && a.dataset.mcSlot), shadow: s.boxShadow, outline: s.outlineStyle }; });
check('a focused card shows a focus mark', ring.cell && (ring.shadow && ring.shadow !== 'none' || ring.outline !== 'none'), ring);

// 2. Enter opens it; focus moves into the meal; Close returns focus to the card.
const slot = reached && reached.slot;
await p.keyboard.press('Enter');
const opened = await p.evaluate(() => ({ key: mcMenuEditKey, shown: getComputedStyle(document.getElementById('mc-menu-edit-panel')).display !== 'none' }));
const inMeal = await p.evaluate(() => !!document.activeElement.closest('#mc-menu-edit-panel'));
check('Enter opens that meal', opened.shown && opened.key === slot, { opened, slot });
check('focus moves into the meal', inMeal);
await p.evaluate(() => closeMenuEdit());
await p.waitForTimeout(100);
const back = await active();
check('closing the meal puts focus back on its card', back.slot === slot, back);

// 3. Space opens a meal too (the next card).
await p.keyboard.press('Tab');
const next = await active();
await p.keyboard.press(' ');
const opened2 = await p.evaluate(() => mcMenuEditKey);
check('Space opens a meal', next.slot && opened2 === next.slot, { next, opened2 });
await p.evaluate(() => closeMenuEdit());
await p.waitForTimeout(100);

// 4. A week tab chosen by keyboard keeps focus, marked pressed.
await p.focus('#mc-week-tabs button:nth-child(2)');
await p.keyboard.press('Enter');
const tab = await active();
const wk = await p.evaluate(() => mcWeek);
check('a week tab chosen by keyboard keeps focus and reads pressed', wk === 2 && tab.tag === 'BUTTON' && /^Week 2/.test(tab.text) && tab.pressed === 'true', { wk, tab });

// 5. Swap Slots: Enter picks a card and focus stays on it after the redraw.
const sw = await p.evaluate(() => {
  slotSwapMode = true; slotSwapFirst = null; renderMenuConfig();
  const td = document.querySelector('#mc-grid-body td[data-mc-slot]'); td.focus();
  return { slot: td.dataset.mcSlot, label: td.getAttribute('aria-label') };
});
await p.keyboard.press('Enter');
const afterSw = await active();
const first = await p.evaluate(() => slotSwapFirst && (slotSwapFirst.week + '-' + slotSwapFirst.day + '-' + slotSwapFirst.period));
check('in Swap Slots mode the card says it is for choosing', /\. Choose to swap$/.test(sw.label), sw);
check('Enter picks it and focus stays on it after the grid redraws', first === sw.slot && afterSw.slot === sw.slot, { first, afterSw, sw });
await p.evaluate(() => { slotSwapMode = false; slotSwapFirst = null; renderMenuConfig(); });

// 6. Review fold: a background redraw (a sync, a theme change, a save) keeps focus where it was.
{
  const r = await p.evaluate(async () => {
    mcWeek = 1; renderMenuConfig();
    const cells = [...document.querySelectorAll('#mc-grid-body td[data-mc-slot]')];
    cells[0].focus(); cells[0].click(); closeMenuEdit(true); await new Promise((x) => setTimeout(x, 50));
    const other = document.querySelector('#mc-grid-body td[data-mc-slot]:nth-child(6)'); const want = other.dataset.mcSlot; other.focus();
    renderMenuConfig();
    const onCell = document.activeElement.dataset.mcSlot;
    document.querySelectorAll('#mc-week-tabs button')[2].focus(); renderMenuConfig();
    const onTab = document.activeElement.textContent;
    cells[0] && document.querySelector('#mc-grid-body td[data-mc-slot]').click(); document.activeElement.blur(); renderMenuConfig();
    const open = { key: mcMenuEditKey, inGrid: !!document.activeElement.closest('#mc-grid-body') };
    closeMenuEdit(true);
    return { want, onCell, onTab, open };
  });
  check('a redraw keeps focus on the card it was on, not the last one opened', r.onCell === r.want, r);
  check('a redraw keeps focus on the week tab it was on', /^Week 3/.test(r.onTab), r);
  check('with a meal open, a redraw does not move focus to the grid behind it', r.open.key && !r.open.inGrid, r);
}

check('no page error', errors.length === 0, errors);
await browser.close();
const failed = results.filter((r) => !r.pass).length;
console.log(`menu_grid_keyboard_d10b: ${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
