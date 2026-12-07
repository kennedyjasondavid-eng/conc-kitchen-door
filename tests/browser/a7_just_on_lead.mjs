// A7, DOOR half (HOUSE walkthrough fix plan §3 A7, W4; 2026-11-29): lead time is checked where the change is made. At
// "Just on <date>" DOOR reads EXPO's last published board (hub_schedule.json RECIPE_LEADS, conc-kitchen-expo
// schemas/HUB_SCHEDULE_SCHEMA.md "Recipe leads") and looks each dish up by its box recipeId only. The walkthrough case:
// Sat Nov 28, Butter Chicken "Just on" Wed Dec 2 (Wk2 WED dinner), its lead 5 days, so its first step (Fri Nov 27) passed.
//   1  the panel names the board date and the dish, the passed day, and offers the next turn (Wed Dec 30) or Save anyway;
//   2  a dish with no recipeId, or no lead, reads "EXPO plans it; if it is cooked ahead it may be too late";
//   3  Save asks once: Use the next turn saves Dec 30, Save anyway saves Dec 2, Go back saves nothing;
//   4  in time (lead 2): no warning and no question;
//   5  the board unreadable, or a newer kind (v 2): the generic line, no question, Save works;
//   6  the pure check: recipeId only, a bad lead is no lead.
// Real page, the published menu, network blocked but for a made-up board; today pinned to Sat Nov 28 2026.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
import { published } from '../helpers/published.mjs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass ? ' ' + String(JSON.stringify(detail)).slice(0, 800) : '')); };
const menu = published('menu_current.json').menu;
const overlay = published('menu_overlay.json');
const browser = await chromium.launch();
async function boot(board) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('dialog', async (d) => { await d.accept(); });
  await p.clock.install({ time: new Date('2026-11-28T15:00:00') });
  await p.route(/^https?:/, (r) => {
    if (/conc-kitchen-hub\/hub_schedule\.json/.test(r.request().url())) return board ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(board) }) : r.fulfill({ status: 404, body: 'nf' });
    return r.abort();
  });
  await p.addInitScript(({ m, o }) => {
    if (sessionStorage.getItem('_s')) return; sessionStorage.setItem('_s', '1');
    localStorage.setItem('concUploadedMenu', JSON.stringify(m)); localStorage.setItem('concMenuBase', JSON.stringify(o));
    localStorage.setItem('concAltFlagSweepV1', 'done'); localStorage.setItem('concOperatorName', 'QA');
    localStorage.setItem('concMealSwaps', '{}'); localStorage.setItem('concSpecialMeals', '{}');
    window.Chart = function () { return { destroy() {}, update() {} }; };
  }, { m: menu, o: overlay });
  await p.goto(pathToFileURL(source).href);
  await p.waitForFunction(() => typeof openMenuEdit === 'function' && typeof doorJustOnTarget === 'function');
  await p.evaluate(() => { window.publishAndSync = () => {}; window.showToast = () => {}; showScreen('menu-config'); });
  return p;
}
const BOARD = (leads, v) => ({ _generated: '2026-11-28T15:30:00Z', RECIPE_LEADS: { v: v || 1, leads } });
// Open Wk2 WED dinner, put Butter Chicken (recipeId butter-chicken) in the main box, a typed side with no recipe, choose
// Just on, and wait for the board read.
const OPEN = async (p) => p.evaluate(async () => {
  openMenuEdit(2, 'WEDNESDAY', 'dinner');
  MEAL_SLOT_STATE.main = { recipeName: 'Butter Chicken', recipeId: 'butter-chicken', displayText: 'Butter Chicken', flags: { hasDairy: true, hasChicken: true } };
  MEAL_SLOT_STATE.starch = { manual: 'QA Rice', flags: {}, declared: true };
  if (typeof renderSlots === 'function') renderSlots();
  updateSlotSummary();
  doorSetSaveWhen('date');
  for (let i = 0; i < 50 && (_doorHubLeads.state === 'loading' || _doorHubLeads.state === 'idle'); i++) await new Promise((r) => setTimeout(r, 50));
  return { panel: (document.querySelector('#mc-when-choice .door-lead-panel') || {}).textContent || '', when: document.getElementById('mc-when-choice').textContent, key: doorJustOnTarget(mcMenuEditKey).key, state: _doorHubLeads.state };
});
const SAVE = async (p, answer) => p.evaluate(async (answer) => {
  window.__asks = [];
  window.doorAsk = async (q) => { window.__asks.push({ title: q.title, alt: q.altLabel || '', go: q.goLabel || '', lines: q.lines || [] });
    if (/Not enough time/.test(q.title || '')) return answer; return true; };
  new MutationObserver(() => { const y = document.getElementById('_halal-yes'); if (y) y.click(); }).observe(document.body, { childList: true, subtree: true });
  const ok = await Promise.race([saveMenuEdit(), new Promise((r) => setTimeout(() => r('timeout'), 6000))]);
  return { ok, asks: window.__asks, keys: Object.keys(loadMealSwaps()) };
}, answer);
try {
  // 1-3. late
  let p = await boot(BOARD({ 'butter-chicken': 5 }));
  const a = await OPEN(p);
  check('0 today is Sat Nov 28 and Wk2 WED dinner next falls on Wed Dec 2', a.key === '2026-12-02-dinner' && a.state === 'ok', a);
  check('1a the panel names the board date and says Butter Chicken starts 5 days ahead, on Fri Nov 27, which has passed',
    /EXPO’s board \(published Nov 28/.test(a.panel) && /Butter Chicken starts 5 days ahead, on Fri,? Nov 27, which has passed\./.test(a.panel), a.panel);
  check('1b it offers the next turn (Wed Dec 30) or Save anyway', /Use the next turn \(Wed,? Dec 30\)/.test(a.panel) && /Save anyway: EXPO will hold it until it is planned/.test(a.panel), a.panel);
  check('2 a dish with no recipeId reads the generic line', /QA Rice[^:]*: EXPO plans it; if it is cooked ahead it may be too late\./.test(a.panel), a.panel);
  const s1 = await SAVE(p, 'alt');
  check('3a Save asks once, naming the dish, with Save anyway and the next turn', s1.asks.filter((q) => /Not enough time/.test(q.title)).length === 1
    && s1.asks.some((q) => /Not enough time to cook it for Wed,? Dec 2\?/.test(q.title) && q.go === 'Save anyway' && /Use the next turn \(Wed,? Dec 30\)/.test(q.alt) && q.lines.some((l) => /Butter Chicken starts 5 days ahead/.test(l))), s1.asks);
  check('3b Use the next turn saves the change for Dec 30, not Dec 2', s1.keys.includes('2026-12-30-dinner') && !s1.keys.includes('2026-12-02-dinner'), s1);
  await p.close();
  p = await boot(BOARD({ 'butter-chicken': 5 }));
  await OPEN(p);
  const s2 = await SAVE(p, true);
  check('3c Save anyway saves Dec 2', s2.keys.includes('2026-12-02-dinner'), s2);
  await p.close();
  p = await boot(BOARD({ 'butter-chicken': 5 }));
  await OPEN(p);
  const s3 = await SAVE(p, false);
  check('3d Go back saves nothing', s3.keys.length === 0, s3);
  await p.close();
  // 4. in time
  p = await boot(BOARD({ 'butter-chicken': 2 }));
  const b = await OPEN(p);
  const s4 = await SAVE(p, false);
  check('4 in time (lead 2, Mon Nov 30): no warning, no question, saved', /Butter Chicken: starts Mon,? Nov 30, in time\./.test(b.panel) && !/has passed/.test(b.panel) && !s4.asks.some((q) => /Not enough time/.test(q.title)) && s4.keys.includes('2026-12-02-dinner'), { panel: b.panel, s4 });
  await p.close();
  // 5. unreadable, newer kind
  p = await boot(null);
  const c = await OPEN(p);
  const s5 = await SAVE(p, false);
  check('5a the board unreadable: the generic line, no question, Save works', c.state === 'unread' && /could not be read/.test(c.panel) && /EXPO plans it; if it is cooked ahead it may be too late/.test(c.panel) && s5.keys.includes('2026-12-02-dinner'), { c, s5 });
  await p.close();
  p = await boot(BOARD({ 'butter-chicken': 5 }, 2));
  const d = await OPEN(p);
  check('5b a newer kind of board (v 2) is refused out loud, with the generic line', d.state === 'refused' && /newer kind/.test(d.panel), d);
  // 7 (review fold): what the change does not bring, the reset, the panel button, a board still loading
  await p.close();
  p = await boot(BOARD({ 'butter-chicken': 5, 'okra-and-cassava-stew': 6 }));
  const g = await OPEN(p);
  check('7a a dish already in the meal (the rotation Okra and Cassava Stew, lead 6) is not checked: EXPO holds nothing for it', !/Okra/.test(g.panel) && /Butter Chicken starts 5 days ahead/.test(g.panel), g.panel);
  const g2 = await p.evaluate(async () => {
    closeMenuEdit(true); openMenuEdit(2, 'WEDNESDAY', 'dinner');
    MEAL_SLOT_STATE.starch = { manual: 'Coconut Rice and peas', flags: {}, declared: true };
    doorSetSaveWhen('date');
    const panel = (document.querySelector('#mc-when-choice .door-lead-panel') || {}).textContent || '';
    window.__asks = []; window.doorAsk = async (q) => { window.__asks.push(q.title); return true; };
    new MutationObserver(() => { const y = document.getElementById('_halal-yes'); if (y) y.click(); }).observe(document.body, { childList: true, subtree: true });
    slotAutoSave('xtra', 'Fried Plantain', 'enter'); updateSlotSummary();
    const panel2 = (document.querySelector('#mc-when-choice .door-lead-panel') || {}).textContent || '';
    const ok = await Promise.race([saveMenuEdit(), new Promise((r) => setTimeout(() => r('timeout'), 6000))]);
    return { panel, panel2, asks: window.__asks, keys: Object.keys(loadMealSwaps()) };
  });
  check('7b only the rotation dishes: "No new dish", and after a side is added the panel follows the boxes; no lead question', /No new dish for this date/.test(g2.panel) && /Fried Plantain[^:]*: EXPO plans it/.test(g2.panel2) && !g2.asks.some((t) => /Not enough time/.test(t)), g2);
  await p.close();
  p = await boot(BOARD({ 'butter-chicken': 5 }));
  await OPEN(p);
  const h = await p.evaluate(() => {
    const k0 = doorJustOnTarget(mcMenuEditKey).key;
    const btn = [...document.querySelectorAll('#mc-when-choice button')].find((b) => /Use the next turn/.test(b.textContent));
    if (btn) btn.click();
    const k1 = doorJustOnTarget(mcMenuEditKey).key;
    doorSetSaveWhen('week'); const k2 = doorJustOnTarget(mcMenuEditKey).key;
    doorSetSaveWhen('date'); document.querySelector('#mc-when-choice button[onclick="doorJustOnNextTurn()"]').click();
    closeMenuEdit(true); openMenuEdit(2, 'WEDNESDAY', 'dinner'); const k3 = doorJustOnTarget(mcMenuEditKey).key;
    return { k0, k1, k2, k3, clicked: !!btn };
  });
  check('7c the panel button moves the date to the next turn; Every week and reopening the meal put it back', h.clicked && h.k0 === '2026-12-02-dinner' && h.k1 === '2026-12-30-dinner' && h.k2 === '2026-12-02-dinner' && h.k3 === '2026-12-02-dinner', h);
  await p.close();
  // a board that answers after Save is pressed: Save waits for it, then asks
  p = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  p.on('pageerror', (e) => errors.push(e.message));
  await p.clock.install({ time: new Date('2026-11-28T15:00:00') });
  await p.route(/^https?:/, async (r) => {
    if (/conc-kitchen-hub\/hub_schedule\.json/.test(r.request().url())) { await new Promise((res) => setTimeout(res, 1500)); return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(BOARD({ 'butter-chicken': 5 })) }); }
    return r.abort();
  });
  await p.addInitScript(({ m, o }) => {
    if (sessionStorage.getItem('_s')) return; sessionStorage.setItem('_s', '1');
    localStorage.setItem('concUploadedMenu', JSON.stringify(m)); localStorage.setItem('concMenuBase', JSON.stringify(o));
    localStorage.setItem('concAltFlagSweepV1', 'done'); localStorage.setItem('concOperatorName', 'QA'); localStorage.setItem('concMealSwaps', '{}'); localStorage.setItem('concSpecialMeals', '{}');
    window.Chart = function () { return { destroy() {}, update() {} }; };
  }, { m: menu, o: overlay });
  await p.goto(pathToFileURL(source).href);
  await p.waitForFunction(() => typeof openMenuEdit === 'function' && typeof doorJustOnTarget === 'function');
  const w = await p.evaluate(async () => {
    window.publishAndSync = () => {}; window.showToast = () => {}; showScreen('menu-config');
    openMenuEdit(2, 'WEDNESDAY', 'dinner');
    MEAL_SLOT_STATE.main = { recipeName: 'Butter Chicken', recipeId: 'butter-chicken', displayText: 'Butter Chicken', flags: { hasDairy: true, hasChicken: true } };
    updateSlotSummary(); doorSetSaveWhen('date');
    const st = _doorHubLeads.state;
    window.__asks = []; window.doorAsk = async (q) => { window.__asks.push(q.title); return /Not enough time/.test(q.title) ? false : true; };
    new MutationObserver(() => { const y = document.getElementById('_halal-yes'); if (y) y.click(); }).observe(document.body, { childList: true, subtree: true });
    await Promise.race([saveMenuEdit(), new Promise((r) => setTimeout(() => r('timeout'), 12000))]);
    return { st, asks: window.__asks, keys: Object.keys(loadMealSwaps()) };
  });
  check('7d Save while the board is still loading waits for it, then asks (Go back: nothing saved)', w.st === 'loading' && w.asks.some((t) => /Not enough time/.test(t)) && w.keys.length === 0, w);
  // 6. the pure check
  const e = await p.evaluate(() => ({
    byName: doorLeadCheck({ main: { recipeName: 'Butter Chicken', flags: {} } }, '2026-12-02', '2026-11-28', { 'butter-chicken': 5 }),
    wrongId: doorLeadCheck({ main: { recipeName: 'Butter Chicken', recipeId: 'chicken-al-pastor', flags: {} } }, '2026-12-02', '2026-11-28', { 'butter-chicken': 5 }),
    bad: doorLeadCheck({ main: { recipeName: 'A', recipeId: 'a' }, starch: { recipeName: 'B', recipeId: 'b' }, vegside: { recipeName: 'C', recipeId: 'c' } }, '2026-12-02', '2026-11-28', { a: '5', b: 20, c: -1 }),
    edge: doorLeadCheck({ main: { recipeName: 'A', recipeId: 'a' } }, '2026-12-02', '2026-11-28', { a: 4 }),
  }));
  check('6a a dish is looked up by recipeId only: a matching name with no id, or another id, is no answer', e.byName.unknown.length === 1 && e.wrongId.unknown.length === 1 && !e.byName.late.length && !e.wrongId.late.length, e);
  check('6b a lead that is not a whole number of days from 0 to 14 is no lead', e.bad.unknown.length === 3, e.bad);
  check('6c a first step today (Nov 28) is in time', e.edge.inTime.length === 1 && e.edge.inTime[0].first === '2026-11-28', e.edge);
  await p.close();
  check('no uncaught browser errors', errors.length === 0, errors);
} finally { await browser.close(); }
const failed = results.filter((x) => !x.pass).length;
console.log((results.length - failed) + '/' + results.length + ' passed');
if (failed) process.exit(1);
