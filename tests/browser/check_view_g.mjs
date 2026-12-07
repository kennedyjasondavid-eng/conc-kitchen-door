// tests/browser/check_view_g.mjs — 2026-12-06. Calmer meal panel, slice g (Jason: "Follow leans on all four ... Review at
// each slice. Let's just ensure we aren't losing any important functionality"): one check view and the footer.
// Checks, at 2000 px (side panel), 820 px (tablet), 390 px and 320 px (phones):
//   1 on every published meal the check view is one section, "Check before saving", holding What changes, the plates as
//     served and who gets which plate, in that order; no "Section Preview"; the footer has Check plates and, with nothing
//     changed, reads what the regular plate contains; opening changes nothing;
//   2 a change names every plate it moves on the footer line: an egg on the main (regular plate gains Eggs, in amber),
//     the vegan main losing its allergens (vegan plate loses ...), a typed dish whose label is not checked (amber), and
//     review fold: a new label not checked beside a gain names both; held words never read as an all-clear;
//   3 Check plates brings the check view into the screen and gives it the cursor;
//   4 no uncaught browser errors.
// Made-up changes only; no network, nothing sent.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
import { published } from '../helpers/published.mjs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass && detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 900) : '')); };
const menu = published('menu_current.json').menu;
const browser = await chromium.launch();
async function boot(width) {
  const p = await browser.newPage({ viewport: { width, height: 900 } });
  p.on('pageerror', (e) => errors.push(width + ': ' + e.message));
  p.on('dialog', async (x) => { await x.accept(); });
  await p.route(/^https?:/, (r) => r.abort());
  await p.addInitScript((m) => { localStorage.setItem('concUploadedMenu', JSON.stringify(m)); localStorage.setItem('concMenuBase', '{}'); localStorage.setItem('concAltFlagSweepV1', 'done'); window.Chart = function () { return { destroy() {}, update() {} }; }; }, menu);
  await p.goto(pathToFileURL(source).href);
  await p.waitForFunction(() => typeof openMenuEdit === 'function');
  await p.evaluate(() => showScreen('menu-config'));
  await p.waitForTimeout(400);
  return p;
}
const DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];

try {
  for (const width of [2000, 820, 390, 320]) {
    const p = await boot(width);
    const census = await p.evaluate((DAYS) => {
      const bad = []; let meals = 0;
      for (const w of [1, 2, 3, 4]) for (const d of DAYS) for (const per of ['breakfast', 'lunch', 'dinner']) {
        if (mcMenuEditKey) { _doorMenuDraftBaseline = null; closeMenuEdit(true); }
        openMenuEdit(w, d, per); meals++;
        const key = w + '-' + d + '-' + per;
        const sec = document.getElementById('mc-check');
        const title = document.getElementById('mc-check-title');
        if (!sec || !title || title.textContent.trim() !== 'Check before saving') { bad.push([key, 'no check section']); continue; }
        const order = ['mc-what-changes', 'mc-slot-name-preview', 'mc-menu-edit-preview'].map((id) => document.getElementById(id));
        if (order.some((e) => !e || !sec.contains(e))) bad.push([key, 'a part is outside the check']);
        else if (!(order[0].compareDocumentPosition(order[1]) & 4) || !(order[1].compareDocumentPosition(order[2]) & 4)) bad.push([key, 'order']);
        if (/Section Preview/.test(document.getElementById('mc-menu-edit-panel').textContent)) bad.push([key, 'Section Preview']);
        if (!document.getElementById('mc-check-btn')) bad.push([key, 'no Check plates']);
        const foot = document.getElementById('mc-footer-summary').textContent;
        if (!/^Regular plate contains: /.test(foot)) bad.push([key, 'footer', foot]);
        if (doorMenuDraftIsDirty()) bad.push([key, 'dirty on open']);
      }
      return { bad, meals };
    }, DAYS);
    check(width + ' 1 every published meal: one check section in order, Check plates, the regular plate line, nothing changed (' + census.meals + ' meals)',
      census.bad.length === 0 && census.meals === 84, census.bad.slice(0, 6));

    const changes = await p.evaluate((DAYS) => {
      const out = {};
      const reopen = (w, d, per) => { if (mcMenuEditKey) { _doorMenuDraftBaseline = null; closeMenuEdit(true); } openMenuEdit(w, d, per); };
      const foot = () => { const e = document.getElementById('mc-footer-summary'); return { text: e.textContent, warnInk: getComputedStyle(e).color }; };
      const ink = (() => { const x = document.createElement('span'); x.style.color = 'var(--warn-ink, #92400e)'; document.body.appendChild(x); const v = getComputedStyle(x).color; x.remove(); return v; })();
      // an egg on a main that has none
      for (const w of [1, 2, 3, 4]) for (const d of DAYS) for (const per of ['lunch', 'dinner']) {
        if (out.egg) break;
        reopen(w, d, per);
        const st = MEAL_SLOT_STATE.main;
        if (!st || !(st.recipeName || st.manual) || (st.flags || {}).hasEgg || (window.__DOOR_PLATE_SUMMARY__ || {}).allergenStr && /egg/i.test(window.__DOOR_PLATE_SUMMARY__.allergenStr)) continue;
        slotToggleFlag('main', 'hasEgg'); updateSlotSummary();
        out.egg = { key: w + d + per, ...foot(), amber: foot().warnInk === ink };
        // review fold P2: a new label not checked beside the gain; both on the line
        MEAL_SLOT_STATE.xtra = { manual: 'Made-up Crackers', declared: true, labelUnchecked: true, flags: {} };
        renderSlots(); updateSlotSummary();
        out.both = foot().text;
      }
      // the vegan main emptied on a meal whose vegan plate lists something only it holds
      for (const w of [1, 2, 3, 4]) for (const d of DAYS) for (const per of ['lunch', 'dinner']) {
        if (out.vegan) break;
        reopen(w, d, per);
        if (!MEAL_SLOT_STATE.veganalt || !(MEAL_SLOT_STATE.veganalt.recipeName || MEAL_SLOT_STATE.veganalt.manual)) continue;
        slotClear('veganalt'); updateSlotSummary();
        const m = window.__DOOR_WHAT_CHANGES__;
        if (!m || !(m.plates || []).some((x) => x.plate === 'Vegan')) continue;
        out.vegan = { key: w + d + per, ...foot() };
      }
      // a typed dish whose label is not checked
      reopen(1, 'MONDAY', 'lunch');
      MEAL_SLOT_STATE.xtra = { manual: 'Made-up Crackers', declared: true, labelUnchecked: true, flags: {} };
      renderSlots(); updateSlotSummary();
      out.label = { ...foot(), amber: foot().warnInk === ink };
      // review fold P3: held words never read as an all-clear
      reopen(1, 'MONDAY', 'lunch');
      SLOT_HELD.main = { typed: 'Chick', kind: 'partial', recipe: 'Made-up' };
      updateSlotSummary();
      out.held = { ...foot(), amber: foot().warnInk === ink };
      delete SLOT_HELD.main;
      out.ink = ink;
      return out;
    }, DAYS);
    check(width + ' 2 an egg on the main: the footer says the regular plate gains Eggs, in amber', changes.egg && /Regular plate gains Eggs/.test(changes.egg.text) && changes.egg.amber, changes.egg);
    check(width + ' 2 a new label not checked beside a gain: the footer names both', /Label not checked: Made-up Crackers/.test(changes.both || '') && /Regular plate gains Eggs/.test(changes.both || ''), changes.both);
    check(width + ' 2 held words: no all-clear, the footer says something waits', changes.held && !/^No plate gains or loses an allergen$/.test(changes.held.text) && /to look at/.test(changes.held.text) && changes.held.amber, changes.held);
    check(width + ' 2 a vegan change: the footer names the vegan plate', changes.vegan && /Vegan plate (gains|loses) /.test(changes.vegan.text), changes.vegan);
    check(width + ' 2 a dish whose label is not checked: the footer says so in amber', changes.label && /Label not checked: Made-up Crackers/.test(changes.label.text) && changes.label.amber, changes.label);

    await p.evaluate(() => { _doorMenuDraftBaseline = null; if (mcMenuEditKey) closeMenuEdit(true); openMenuEdit(2, 'MONDAY', 'lunch'); window.scrollTo(0, 0); });
    await p.click('#mc-check-btn');
    await p.waitForTimeout(900);
    const shown = await p.evaluate(() => { const r = document.getElementById('mc-check').getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: innerHeight, focus: document.activeElement && document.activeElement.id }; });
    check(width + ' 3 Check plates brings the check view into the screen and gives it the cursor', shown.top < shown.h && shown.bottom > 0 && shown.focus === 'mc-check', shown);
    await p.evaluate(() => { _doorMenuDraftBaseline = null; if (mcMenuEditKey) closeMenuEdit(true); });
    await p.close();
  }
} finally {
  await browser.close();
}
check('4 no uncaught browser errors', errors.length === 0, errors.slice(0, 5));
const failed = results.filter((r) => !r.pass);
console.log(results.length - failed.length + '/' + results.length + ' passed');
process.exit(failed.length ? 1 : 0);
