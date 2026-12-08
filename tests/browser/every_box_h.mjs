// tests/browser/every_box_h.mjs — 2026-12-06. Rise to meet, slice h (Jason: "I want all the control and granularity in
// the older version, but with a simplified interface that is only present when needed"; "UI must make it clear to user
// how to access advanced editing"). One switch, Show every box, opens the full editor.
// Checks, at 2000 px (side panel), 820 px (tablet), 390 px and 320 px (phones):
//   1 on every published meal the switch is in the meal head, off, a button (never an input); turning it on and off
//     again never makes the meal read as changed (review rule R2);
//   2 on every published meal, with it on: every plate card open, no answered dish folded, every vegan and halal line
//     choice open, every alternative plate open; and every control and inline handler reachable by opening each fold by
//     hand is drawn (the no-loss census; the Done of an allergen list is the one thing it leaves out, nothing folds);
//   3 the switch is remembered on this computer: the next meal and a new page open with every box;
//   4 while it is on, a dish picked later opens its allergens too;
//   5 the head keeps the title, the switch and Close side by side on screen at 320 px; Enter on the switch toggles it;
//   6 review fold: the same warnings and the same Save snapshot with it on and off; no kitchen plate row hidden while on,
//     and the same rows after off; a card head and a line choice closed by hand stay closed; after a Save the meal keeps
//     what the cook left open; off puts back what was open before;
//   7 no uncaught browser errors.
// Made-up changes only; no network, nothing sent or saved.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
import { published } from '../helpers/published.mjs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass && detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 900) : '')); };
const menu = published('menu_current.json').menu;
const browser = await chromium.launch();
async function boot(ctx, width, first) {
  const p = await ctx.newPage();
  await p.setViewportSize({ width, height: 900 });
  p.on('pageerror', (e) => errors.push(width + ': ' + e.message));
  p.on('dialog', async (x) => { await x.accept(); });
  await p.route(/^https?:/, (r) => r.abort());
  if (first) await p.addInitScript((m) => { if (!sessionStorage.getItem('everyBoxSeeded')) { sessionStorage.setItem('everyBoxSeeded', '1'); localStorage.removeItem('concMenuShowEveryBox'); } localStorage.setItem('concUploadedMenu', JSON.stringify(m)); localStorage.setItem('concMenuBase', '{}'); localStorage.setItem('concAltFlagSweepV1', 'done'); window.Chart = function () { return { destroy() {}, update() {} }; }; }, menu);
  else await p.addInitScript(() => { window.Chart = function () { return { destroy() {}, update() {} }; }; });
  await p.goto(pathToFileURL(source).href);
  await p.waitForFunction(() => typeof openMenuEdit === 'function');
  await p.evaluate(() => showScreen('menu-config'));
  await p.waitForTimeout(400);
  return p;
}
const DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];

try {
  for (const width of [2000, 820, 390, 320]) {
    const ctx = await browser.newContext();
    const p = await boot(ctx, width, true);
    const census = await p.evaluate((DAYS) => {
      const bad = []; let meals = 0;
      const panel = () => document.getElementById('mc-menu-edit-panel');
      const reopen = (w, d, per) => { if (mcMenuEditKey) { _doorMenuDraftBaseline = null; closeMenuEdit(true); } openMenuEdit(w, d, per); };
      const shown = (el) => { if (el.closest('[hidden]')) return false; const st = getComputedStyle(el); if (st.display === 'none' || st.visibility === 'hidden') return false; let x = el.parentElement; while (x && x !== panel()) { if (x.tagName === 'DETAILS' && !x.open && el.closest('summary') !== x.querySelector('summary')) return false; x = x.parentElement; } const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
      const inv = () => {
        const els = Array.from(panel().querySelectorAll('button,input,select,textarea,summary,[onclick]')).filter(shown);
        const hs = new Set(); els.forEach((el) => { for (const a of el.attributes) if (/^on/.test(a.name)) { const m = a.value.match(/([A-Za-z_$][\w$]*)\s*\(/); if (m) hs.add(m[1]); } });
        return { n: els.length, hs };
      };
      for (const w of [1, 2, 3, 4]) for (const d of DAYS) for (const per of ['breakfast', 'lunch', 'dinner']) {
        const key = w + '-' + d + '-' + per;
        if (doorEveryBoxOn()) doorToggleEveryBox();
        reopen(w, d, per); meals++;
        const warnOff = JSON.stringify(Object.fromEntries(Object.entries(doorPlateWarnings()).map(([k, v]) => [k, v.length])));
        const snapOff = JSON.stringify(_buildSlotSnapshot());
        const rowsOff = Array.from(document.querySelectorAll('#mc-kitchen-alt-fields .mc-kalt-row')).map((r) => r.style.display).join(',');
        const b = document.getElementById('mc-show-every-box');
        if (!b || b.tagName !== 'BUTTON' || b.getAttribute('aria-pressed') !== 'false' || !document.getElementById('mc-menu-edit-head').contains(b)) { bad.push([key, 'switch']); continue; }
        // by hand: open every fold the cook can open
        document.querySelectorAll('.door-plate-head[aria-expanded="false"]').forEach((h) => h.click());
        Object.keys(MEAL_SLOT_STATE).forEach((id) => { SLOT_FLAGS_EXPANDED.add('slot:' + id); DOOR_LINES_FOLD_OPEN.add(id); });
        Object.keys(ALT_PLATE_ITEMS || {}).forEach((k) => DOOR_ALT_CARD_OPEN.add(k));
        renderSlots(); Object.keys(ALT_PLATE_ITEMS || {}).forEach((k) => doorRenderAltPlate(k)); updateSlotSummary();
        const byHand = inv();
        reopen(w, d, per);
        b.click();
        if (doorMenuDraftIsDirty()) bad.push([key, 'dirty after on']);
        const on = inv();
        const closedCard = document.querySelector('.door-plate-head[aria-expanded="false"]');
        const folded = document.querySelector('#mc-menu-edit-panel .slot-contains');
        const closedLines = document.querySelector('details.slot-lines-fold:not([open])');
        const closedAlt = document.querySelector('.door-alt-folded');
        if (closedCard || folded || closedLines || closedAlt) bad.push([key, 'something stays folded', !!closedCard, !!folded, !!closedLines, !!closedAlt]);
        // Done on an allergen list and the add-a-plate picker are the two things it leaves out: nothing folds, and every
        // kitchen plate row already shows. Re-pinned 2026-12-06 (slice i): the Add to this plate buttons too, every box
        // already shows.
        const missing = [...byHand.hs].filter((h) => h !== 'slotExpandFlags' && h !== 'doorAddPlateRow' && h !== 'doorAddBox' && h !== 'doorDishToggle' && h !== 'doorShowAllAllergens' && h !== 'doorAddDishOpen' && !on.hs.has(h));   // re-pinned 2026-12-08 (two lists slice p): + Add a dish goes too, every box already shows   // slice j: no dish line folds either. Re-pinned 2026-12-08 (two lists slice o): + Add an allergen goes, every allergen button already shows
        if (missing.length) bad.push([key, 'handlers missing with the switch on', missing]);
        if (on.n < byHand.n - Object.keys(MEAL_SLOT_STATE).filter((id) => doorSlotAnswered(id)).length) bad.push([key, 'fewer controls than by hand', on.n, byHand.n]);
        if (document.querySelector('#mc-kitchen-alt-fields .mc-kalt-row[style*="none"]')) bad.push([key, 'a kitchen plate row hidden while on']);
        const warnOn = JSON.stringify(Object.fromEntries(Object.entries(doorPlateWarnings()).map(([k, v]) => [k, v.length])));
        if (warnOn !== warnOff) bad.push([key, 'warnings differ', warnOff, warnOn]);
        if (JSON.stringify(_buildSlotSnapshot()) !== snapOff) bad.push([key, 'Save snapshot differs']);
        b.click();
        const rowsBack = Array.from(document.querySelectorAll('#mc-kitchen-alt-fields .mc-kalt-row')).map((r) => r.style.display).join(',');
        if (rowsBack !== rowsOff) bad.push([key, 'kitchen rows not as before', rowsOff, rowsBack]);
        if (doorMenuDraftIsDirty()) bad.push([key, 'dirty after off']);
        if (b.getAttribute('aria-pressed') !== 'false') bad.push([key, 'not off again']);
      }
      if (doorEveryBoxOn()) doorToggleEveryBox();
      return { bad, meals };
    }, DAYS);
    check(width + ' 1+2 every published meal: the switch is a button in the head; on, nothing is folded and no control is lost; on and off is no change (' + census.meals + ' meals)',
      census.bad.length === 0 && census.meals === 84, census.bad.slice(0, 6));

    // 3 remembered: the next meal, then a new page
    const rem = await p.evaluate(() => {
      if (mcMenuEditKey) { _doorMenuDraftBaseline = null; closeMenuEdit(true); }
      openMenuEdit(1, 'MONDAY', 'lunch');
      document.getElementById('mc-show-every-box').click();
      _doorMenuDraftBaseline = null; closeMenuEdit(true);
      openMenuEdit(2, 'TUESDAY', 'dinner');
      return { stored: localStorage.getItem('concMenuShowEveryBox'), pressed: document.getElementById('mc-show-every-box').getAttribute('aria-pressed'), closed: document.querySelectorAll('.door-plate-head[aria-expanded="false"]').length };
    });
    const p2 = await boot(ctx, width, false);
    const rem2 = await p2.evaluate(() => { openMenuEdit(3, 'SUNDAY', 'lunch'); return { pressed: document.getElementById('mc-show-every-box').getAttribute('aria-pressed'), closed: document.querySelectorAll('.door-plate-head[aria-expanded="false"]').length, dirty: doorMenuDraftIsDirty() }; });
    check(width + ' 3 remembered on this computer: the next meal and a new page open with every box', rem.stored === '1' && rem.pressed === 'true' && rem.closed === 0 && rem2.pressed === 'true' && rem2.closed === 0 && !rem2.dirty, { rem, rem2 });
    await p2.close();

    // 4 a dish picked later opens its allergens
    const later = await p.evaluate(() => {
      const def = MEAL_SLOT_DEFS.find((d) => d.id === 'starch');
      const recipe = (DOOR_RECIPE_DATA || []).find((r) => r.recipeName && Array.isArray(r.allergens) && r.allergens.some((a) => a && a !== 'None') && recipeMatchesSlotDef(r, def));
      if (!recipe) return { skipped: true };
      slotClear('starch'); slotSelect('starch', recipe.recipeName);
      const card = document.querySelector('[data-slot="starch"]');
      return { folded: !!(card && card.querySelector('.slot-contains')), pills: card ? card.querySelectorAll('.slot-pill').length : 0, done: card ? card.querySelectorAll('.slot-flags-done').length : -1 };
    });
    check(width + ' 4 while on, a dish picked later shows its allergens, with no Done to fold it', !later.skipped && !later.folded && later.pills > 0 && later.done === 0, later);

    // 6 review fold: closing by hand while on, Save keeps what was left open, off puts back what was open before
    const fold = await p.evaluate(() => {
      const out = {};
      _doorMenuDraftBaseline = null; if (mcMenuEditKey) closeMenuEdit(true);
      if (doorEveryBoxOn()) doorToggleEveryBox();
      openMenuEdit(1, 'FRIDAY', 'dinner');
      doorTogglePlateCard('vegan');                                   // opened by hand before the switch
      const before = doorPlateCardIsOpen('halal');
      doorToggleEveryBox();                                           // on
      doorTogglePlateCard('regular');                                 // closed by hand while on
      const det = document.querySelector('details.slot-lines-fold');
      if (det) { det.open = false; doorNoteFoldToggle(det); }
      const detId = det && det.getAttribute('data-fold');
      renderSlots(); updateSlotSummary();
      out.cardStaysClosed = !doorPlateCardIsOpen('regular');
      out.lineStaysClosed = !detId || !document.querySelector('details.slot-lines-fold[data-fold="' + detId + '"]').open;
      _doorReopenAfterSave = true; try { openMenuEdit(1, 'FRIDAY', 'dinner'); } finally { _doorReopenAfterSave = false; }
      out.saveKeeps = !doorPlateCardIsOpen('regular') && doorEveryBoxOn();
      doorToggleEveryBox();                                           // off
      out.offRestores = doorPlateCardIsOpen('vegan') && doorPlateCardIsOpen('halal') === before;
      out.dirty = doorMenuDraftIsDirty();
      return out;
    });
    check(width + ' 6 closed by hand stays closed; Save keeps it; off puts back what was open', fold.cardStaysClosed && fold.lineStaysClosed && fold.saveKeeps && fold.offRestores && !fold.dirty, fold);

    // 5 the head at this width; Enter toggles
    const head = await p.evaluate(() => {
      const r = (id) => { const e = document.getElementById(id); const b = e.getBoundingClientRect(); return { l: Math.round(b.left), r: Math.round(b.right), t: Math.round(b.top), b: Math.round(b.bottom), w: Math.round(b.width) }; };
      const close = document.querySelector('#mc-menu-edit-head .mc-close-btn').getBoundingClientRect();
      return { sw: r('mc-show-every-box'), title: r('mc-menu-edit-title'), close: { l: Math.round(close.left), r: Math.round(close.right), t: Math.round(close.top), b: Math.round(close.bottom) }, vw: document.documentElement.clientWidth };
    });
    const overlap = (a, b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
    check(width + ' 5 the switch and Close sit on screen in the head without covering each other or the title', head.sw.r <= head.vw && head.close.r <= head.vw && head.sw.l >= 0 && !overlap(head.sw, head.close) && !overlap(head.sw, head.title) && head.title.w >= 60, head);
    await p.evaluate(() => { if (!doorEveryBoxOn()) doorToggleEveryBox(); });
    await p.focus('#mc-show-every-box');
    await p.keyboard.press('Enter');
    const afterEnter = await p.evaluate(() => ({ pressed: document.getElementById('mc-show-every-box').getAttribute('aria-pressed'), stored: localStorage.getItem('concMenuShowEveryBox'), focus: document.activeElement && document.activeElement.id }));
    check(width + ' 5 Enter on the switch turns it off and keeps the cursor on it', afterEnter.pressed === 'false' && afterEnter.stored === '0' && afterEnter.focus === 'mc-show-every-box', afterEnter);
    await p.evaluate(() => { _doorMenuDraftBaseline = null; if (mcMenuEditKey) closeMenuEdit(true); });
    await p.close(); await ctx.close();
  }
} finally {
  await browser.close();
}
check('7 no uncaught browser errors', errors.length === 0, errors.slice(0, 5));
const failed = results.filter((r) => !r.pass);
console.log(results.length - failed.length + '/' + results.length + ' passed');
process.exit(failed.length ? 1 : 0);
