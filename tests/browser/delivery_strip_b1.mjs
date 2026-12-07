// B1 (HOUSE walkthrough fix plan 2026-11-28 §4 B1; friction log 29, 30, 108), in the real page at 1280 and 390 px:
// the delivery strip shows on Menu Config (not only Enter Changes) with Try again on a connected computer, one Save
// reads as one Save, the Save footer resolves to "In the kitchen hh:mm" or "Not sent … Try again", and an offline Save
// says "Offline: it will send when the connection is back". Published menu, network blocked, sends stubbed.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
import { published } from '../helpers/published.mjs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass ? ' ' + JSON.stringify(detail).slice(0, 600) : '')); };
const menu = published('menu_current.json').menu;
const overlay = published('menu_overlay.json');
const browser = await chromium.launch();
async function boot(width, height) {
  const ctx = await browser.newContext({ viewport: { width, height } });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('dialog', async (d) => { await d.accept(); });
  await p.route(/^https?:/, (r) => r.abort());
  await p.addInitScript(({ m, o }) => {
    if (sessionStorage.getItem('_s')) return; sessionStorage.setItem('_s', '1');
    localStorage.setItem('concUploadedMenu', JSON.stringify(m)); localStorage.setItem('concMenuBase', JSON.stringify(o));
    localStorage.setItem('concAltFlagSweepV1', 'done'); localStorage.setItem('concOperatorName', 'QA Lead');
    localStorage.setItem('concFirstRunDone', '1');
    window.Chart = function () { return { destroy() {}, update() {} }; };
  }, { m: menu, o: overlay });
  await p.goto(pathToFileURL(source).href);
  await p.waitForFunction(() => typeof openMenuEdit === 'function' && typeof doorRenderDeliveryStrip === 'function');
  // A connected computer: a saved key; sends are stubbed per check.
  await p.evaluate(() => {
    PublishAuth.getSavedToken = () => 'stub-key'; PublishAuth.isExpired = () => false;
    window.doorAsk = async () => true; window.doorDeliveryRender = () => {};
    localStorage.removeItem('concLastPublishSkip'); localStorage.removeItem('concPublishOutbox');
    localStorage.setItem('concLastGenerated', '2026-11-29T10:00:00Z'); localStorage.setItem('concLastPublishOk', '2026-11-29T10:00:05Z');
  });
  return { p, ctx };
}
const stripState = (p) => p.evaluate(() => {
  const el = document.getElementById('door-delivery-strip');
  const r = el.getBoundingClientRect();
  return { hidden: el.hidden, text: el.textContent, cls: el.className, top: r.top, bottom: r.bottom, right: r.right,
    sideScroll: document.documentElement.scrollWidth > window.innerWidth + 1 };
});
try {
  for (const [w, h] of [[1280, 900], [390, 860]]) {
    const { p, ctx } = await boot(w, h);
    // 1. A failed Save on a connected computer: the overlay request, its own skip, the meal request (the walkthrough).
    await p.evaluate(() => {
      const t = Date.now(), at = (ms) => new Date(t + ms).toISOString();
      localStorage.setItem('concPublishOutbox', JSON.stringify([{ operationId: 'a', ts: at(0), context: 'Menu overlay', reason: 'pending' },
        { operationId: 'b', ts: at(40), context: 'Menu overlay', reason: 'error' }, { operationId: 'c', ts: at(900), context: 'menu edit saved', reason: 'error' }]));
      localStorage.setItem('concLastPublishSkip', JSON.stringify({ reason: 'error', message: 'x', at: at(900) }));
      showScreen('menu-config', document.querySelector('[data-screen="menu-config"]'));
    });
    let s = await stripState(p);
    check(w + ' Menu Config shows the strip: one Save has not reached the kitchen, Try again, no Connect',
      !s.hidden && /A save on this computer has not reached the kitchen/.test(s.text) && /Try again/.test(s.text) && !/Connect/.test(s.text) && /is-red/.test(s.cls), s);
    check(w + ' the strip is on screen at the top, with no sideways scroll', s.top >= 0 && s.bottom <= h && s.right <= w + 1 && !s.sideScroll, s);
    await p.evaluate(() => { showScreen('enter', document.querySelector('[data-screen="enter"]')); updateDailyImportPrompt(); });
    s = await stripState(p);
    const banner = await p.evaluate(() => document.getElementById('daily-import-prompt').textContent);
    check(w + ' Enter Changes keeps its full banner, and the strip steps aside', s.hidden && /NOT reached the kitchen/.test(banner) && !/3 sets of changes/.test(banner) && /Try again/.test(banner), { s, banner: banner.slice(0, 300) });
    // 2. Try again sends again (the stubbed send succeeds) and the strip clears.
    const tried = await p.evaluate(async () => {
      showScreen('plating', document.querySelector('[data-screen="plating"]'));
      let calls = 0;
      window.publishToGitHub = async () => { calls++; localStorage.removeItem('concPublishOutbox'); localStorage.removeItem('concLastPublishSkip'); localStorage.setItem('concLastPublishOk', new Date().toISOString()); return { ok: true }; };
      document.querySelector('#door-delivery-strip .door-strip-btn').click();
      await new Promise((r) => setTimeout(r, 200));
      return { calls, hidden: document.getElementById('door-delivery-strip').hidden };
    });
    check(w + ' Try again sends once and the strip clears', tried.calls === 1 && tried.hidden, tried);
    // 3. The Save footer resolves: In the kitchen hh:mm.
    const ok = await p.evaluate(async () => {
      showScreen('menu-config', document.querySelector('[data-screen="menu-config"]'));
      openMenuEdit(2, 'TUESDAY', 'dinner');
      new MutationObserver(() => { const y = document.getElementById('_halal-yes'); if (y) y.click(); }).observe(document.body, { childList: true, subtree: true });
      slotSaveManual('xtra', 'Audit Fruit Cup'); MEAL_SLOT_STATE.xtra.declared = true;
      await saveMenuEdit();
      await new Promise((r) => setTimeout(r, 300));
      return document.getElementById('mc-footer-status').textContent;
    });
    check(w + ' after a Save that lands, the footer says In the kitchen hh:mm', /In the kitchen \d{1,2}:\d{2}/.test(ok) && !/Sending/.test(ok) && !/status bar/.test(ok), ok);
    // 4. A Save whose send fails: Not sent, with Try again in the footer.
    const bad = await p.evaluate(async () => {
      window.publishToGitHub = async () => ({ skipped: true, reason: 'error', message: 'x' });
      slotSaveManual('xtra', 'Audit Second Cup'); MEAL_SLOT_STATE.xtra.declared = true;
      await saveMenuEdit();
      await new Promise((r) => setTimeout(r, 300));
      const el = document.getElementById('mc-footer-status');
      return { text: el.textContent, btn: !!el.querySelector('button') };
    });
    check(w + ' after a Save that does not land, the footer says Not sent and offers Try again', /Not sent/.test(bad.text) && bad.btn, bad);
    // 4b. Review P2-1: a quick success from the first Save never resolves the second Save, whose own send fails.
    const order = await p.evaluate(async () => {
      window.publishToGitHub = () => { const mode = window.__mode; return new Promise((r) => setTimeout(() => r(mode === 'ok' ? { ok: true } : { skipped: true, reason: 'error', message: 'x' }), mode === 'ok' ? 150 : 500)); };
      window.__mode = 'ok'; slotSaveManual('xtra', 'Audit Order One'); MEAL_SLOT_STATE.xtra.declared = true;
      const one = saveMenuEdit();
      await new Promise((r) => setTimeout(r, 20));
      window.__mode = 'fail'; slotSaveManual('xtra', 'Audit Order Two'); MEAL_SLOT_STATE.xtra.declared = true;
      await one; await saveMenuEdit();
      await new Promise((r) => setTimeout(r, 250));
      const mid = document.getElementById('mc-footer-status').textContent;
      await new Promise((r) => setTimeout(r, 600));
      return { mid, end: document.getElementById('mc-footer-status').textContent };
    });
    check(w + ' an earlier send finishing does not resolve the next Save; its own failed send reads Not sent',
      /Sending to the kitchen/.test(order.mid) && /Not sent/.test(order.end) && !/In the kitchen/.test(order.end), order);
    // 4c. Review P1-1: a change A10 held is never In the kitchen.
    const held = await p.evaluate(async () => {
      window.publishToGitHub = async () => ({ ok: true, held: [{ week: '2', day: 'TUESDAY' }] });
      slotSaveManual('xtra', 'Audit Held Cup'); MEAL_SLOT_STATE.xtra.declared = true;
      await saveMenuEdit();
      await new Promise((r) => setTimeout(r, 300));
      const el = document.getElementById('mc-footer-status');
      return { text: el.textContent, color: el.style.color };
    });
    check(w + ' a Save whose change was held (another computer changed the meal) reads Held, in red', /Held: another computer changed this meal/.test(held.text) && !/In the kitchen/.test(held.text) && /danger/.test(held.color), held);
    // 5. Offline: the Save says so and nothing is tried.
    await p.evaluate(() => { localStorage.removeItem('concPublishOutbox'); localStorage.removeItem('concLastPublishSkip'); });
    await ctx.setOffline(true);
    const off = await p.evaluate(async () => {
      let calls = 0; window.publishToGitHub = async () => { calls++; return { ok: true }; };
      slotSaveManual('xtra', 'Audit Third Cup'); MEAL_SLOT_STATE.xtra.declared = true;
      await saveMenuEdit();
      await new Promise((r) => setTimeout(r, 300));
      closeMenuEdit(true); showScreen('settings', document.querySelector('[data-screen="settings"]'));
      return { calls, footer: document.getElementById('mc-footer-status').textContent, owed: JSON.parse(localStorage.getItem('concPublishOutbox') || '[]').length,
        strip: document.getElementById('door-delivery-strip').textContent };
    });
    check(w + ' an offline Save says Offline: it will send when the connection is back, and is kept owed', off.calls === 0 && /Offline: it will send when the connection is back/.test(off.footer) && off.owed >= 1 && /offline: it will send when the connection is back/.test(off.strip), off);
    // 6. Back online, the owed Save sends by itself.
    const back = await p.evaluate(() => { window.__sent = 0; window.publishToGitHub = async () => { window.__sent++; localStorage.removeItem('concPublishOutbox'); localStorage.removeItem('concLastPublishSkip'); return { ok: true }; }; });
    await ctx.setOffline(false);
    await p.waitForTimeout(400);
    const sent = await p.evaluate(() => ({ sent: window.__sent, hidden: document.getElementById('door-delivery-strip').hidden }));
    check(w + ' back online, the owed Save sends by itself and the strip clears', sent.sent >= 1 && sent.hidden, sent);
    // 7. Added 2026-11-30 (the CI race behind check 5): a send begun before the computer went offline (the boot outbox
    // drain, in CI) fails after the offline Save. The strip still says Offline, never that the last send failed.
    await p.evaluate(() => {
      localStorage.removeItem('concPublishOutbox'); localStorage.removeItem('concLastPublishSkip');
      window.publishToGitHub = () => new Promise((r) => setTimeout(() => r({ skipped: true, reason: 'error', message: 'x' }), 600));
      openMenuEdit(2, 'TUESDAY', 'dinner');
      window.__late = publishAndSync('a send begun before going offline');
    });
    await ctx.setOffline(true);
    const race = await p.evaluate(async () => {
      slotSaveManual('xtra', 'Audit Race Cup'); MEAL_SLOT_STATE.xtra.declared = true;
      await saveMenuEdit();
      await window.__late; await new Promise((r) => setTimeout(r, 200));
      closeMenuEdit(true); showScreen('settings', document.querySelector('[data-screen="settings"]'));
      return { footer: document.getElementById('mc-footer-status').textContent, strip: document.getElementById('door-delivery-strip').textContent };
    });
    check(w + ' a send begun before going offline that fails later leaves the strip on Offline', /offline: it will send when the connection is back/.test(race.strip) && !/didn.t go through/.test(race.strip), race);
    await ctx.setOffline(false);
    await ctx.close();
  }
  check('no uncaught browser errors', errors.length === 0, errors);
} finally { await browser.close(); }
const failed = results.filter((r) => !r.pass).length;
console.log((results.length - failed) + '/' + results.length + ' passed');
if (failed) process.exit(1);
