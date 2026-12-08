// tests/browser/empty_boxes_i.mjs — 2026-12-06. Rise to meet, slice i (plan docs/DOOR_MEAL_PANEL_RISE_PLAN_2026-12-06.md):
// an optional box that holds nothing is out of sight until the cook adds it, and every hidden box is offered by name.
// Checks, at 2000 px (side panel), 820 px (tablet), 390 px and 320 px (phones):
//   1 on every published meal: every optional box (side, vegetable, also served, on the plate, event name, only on the
//     vegan / halal plate) is hidden exactly when it holds nothing, and stays in the page with its inputs (rule R1); the
//     Add to this plate row names exactly the hidden ones of its card; the Save snapshot, the warnings and the draft
//     signature are the same as with Show every box on; nothing changed on open;
//   2 + Side shows the box with the cursor in it, and is no change; the next meal opens with it out of sight again;
//   3 a box emptied with x stays in sight, waiting for new words; words held back keep an empty box in sight;
//   4 quick picks and allergen buttons are buttons: Enter on a quick pick fills the box; a pill says whether it is on;
//   5 nothing runs past the screen edge;
//   review fold: + Side then leaving it empty is no change; a dish moved into a hidden box (It is part of the dish, into Also on the
//   plate) shows it; Enter on an allergen button keeps the cursor on it;
//   6 no uncaught browser errors.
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
async function boot(width) {
  const p = await browser.newPage({ viewport: { width, height: 900 } });
  p.on('pageerror', (e) => errors.push(width + ': ' + e.message));
  p.on('dialog', async (x) => { await x.accept(); });
  await p.route(/^https?:/, (r) => r.abort());
  await p.addInitScript((m) => { localStorage.removeItem('concMenuShowEveryBox'); localStorage.setItem('concUploadedMenu', JSON.stringify(m)); localStorage.setItem('concMenuBase', '{}'); localStorage.setItem('concAltFlagSweepV1', 'done'); window.Chart = function () { return { destroy() {}, update() {} }; }; }, menu);
  await p.goto(pathToFileURL(source).href);
  await p.waitForFunction(() => typeof openMenuEdit === 'function');
  await p.evaluate(() => showScreen('menu-config'));
  await p.waitForTimeout(400);
  return p;
}
const DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
const OPTIONAL = ['starch', 'vegside', 'xtra', 'platextras', 'extras', 'vegextras', 'halalextras'];

try {
  for (const width of [2000, 820, 390, 320]) {
    const p = await boot(width);
    const census = await p.evaluate(([DAYS, OPTIONAL]) => {
      const bad = []; let meals = 0, hiddenBoxes = 0;
      const reopen = (w, d, per) => { if (mcMenuEditKey) { _doorMenuDraftBaseline = null; closeMenuEdit(true); } openMenuEdit(w, d, per); };
      const warn = () => JSON.stringify(Object.fromEntries(Object.entries(doorPlateWarnings()).map(([k, v]) => [k, v.length])));
      for (const w of [1, 2, 3, 4]) for (const d of DAYS) for (const per of ['breakfast', 'lunch', 'dinner']) {
        const key = w + '-' + d + '-' + per;
        if (doorEveryBoxOn()) doorToggleEveryBox();
        reopen(w, d, per); meals++;
        if (doorMenuDraftIsDirty()) bad.push([key, 'dirty on open']);
        for (const id of OPTIONAL) {
          const box = document.querySelector('[data-slot="' + id + '"]');
          if (!box) { bad.push([key, id, 'not in the page']); continue; }
          const hidden = !!box.closest('[hidden]') && !!box.closest('[data-box-absent]');
          const holds = !!_slotText(MEAL_SLOT_STATE[id]) || !!SLOT_HELD[id] || (doorSlotWarnings(id) || []).length > 0 || !!(MEAL_SLOT_STATE[id] && MEAL_SLOT_STATE[id].lines && Object.keys(MEAL_SLOT_STATE[id].lines).length);
          if (hidden === holds) bad.push([key, id, holds ? 'holds something but hidden' : 'empty but in sight']);
          if (hidden) {
            hiddenBoxes++;
            if (!box.querySelector('input')) bad.push([key, id, 'hidden without its input']);
            const card = box.closest('.door-plate-card');
            // Re-pinned 2026-12-08 (two lists slice p, T6): on the regular plate the dish boxes are offered through one
            // + Add a dish; the vegan and halal plates keep their own buttons.
            const viaAddDish = card && card.getAttribute('data-plate-card') === 'regular' && card.querySelector('.door-add-dish-btn');
            if (!card || !(viaAddDish || card.querySelector('.door-add-box-btn[data-box="' + id + '"]'))) bad.push([key, id, 'not offered in Add to this plate']);
          }
        }
        document.querySelectorAll('.door-add-box-btn').forEach((b) => { const id = b.getAttribute('data-box'); const box = document.querySelector('[data-slot="' + id + '"]'); if (!box || !box.closest('[data-box-absent]')) bad.push([key, id, 'offered but already in sight']); });
        const snap = JSON.stringify(_buildSlotSnapshot()), sig = doorMenuDraftSignature(), wr = warn();
        doorToggleEveryBox();
        if (JSON.stringify(_buildSlotSnapshot()) !== snap) bad.push([key, 'Save snapshot differs from every box']);
        if (doorMenuDraftSignature() !== sig) bad.push([key, 'draft signature differs from every box']);
        if (warn() !== wr) bad.push([key, 'warnings differ from every box']);
        doorToggleEveryBox();
      }
      return { bad, meals, hiddenBoxes };
    }, [DAYS, OPTIONAL]);
    check(width + ' 1 every published meal: an optional box is out of sight exactly when empty, kept in the page, offered by name; same Save, signature and warnings as every box (' + census.meals + ' meals, ' + census.hiddenBoxes + ' boxes hidden)',
      census.bad.length === 0 && census.meals === 84 && census.hiddenBoxes > 100, census.bad.slice(0, 6));

    // 2 + Side
    const add = await p.evaluate(() => {
      const reopen = (w, d, per) => { if (mcMenuEditKey) { _doorMenuDraftBaseline = null; closeMenuEdit(true); } openMenuEdit(w, d, per); };
      for (const w of [1, 2, 3, 4]) for (const d of ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']) for (const per of ['lunch', 'dinner']) {
        reopen(w, d, per);
        // Re-pinned 2026-12-08 (two lists slice p): the regular plate offers + Add a dish; the box is shown by doorAddBox.
        if (!document.querySelector('[data-slot="xtra"]').closest('[data-box-absent]') || !document.querySelector('.door-add-dish-btn')) continue;
        doorAddBox('xtra');
        const box = document.querySelector('[data-slot="xtra"]');
        const out = { key: w + d + per, shown: !box.closest('[hidden]'), focus: !!(document.activeElement && box.contains(document.activeElement)), dirty: doorMenuDraftIsDirty(), stillOffered: !!document.querySelector('.door-add-box-btn[data-box="xtra"]') || !!document.querySelector('[data-slot="xtra"]').closest('[data-box-absent]') };
        reopen(w, d, per);
        out.hiddenAgain = !!document.querySelector('[data-slot="xtra"]').closest('[hidden]');
        return out;
      }
      return null;
    });
    check(width + ' 2 + Also served shows the box with the cursor in it, is no change, and the next open hides it again', add && add.shown && add.focus && !add.dirty && !add.stillOffered && add.hiddenAgain, add);

    // review fold: + Side then x; a dish moved into the hidden Also on the plate box
    const fold = await p.evaluate(() => {
      if (mcMenuEditKey) { _doorMenuDraftBaseline = null; closeMenuEdit(true); }
      openMenuEdit(3, 'SUNDAY', 'lunch');
      const out = {};
      // + Side, then leaving the box with nothing typed (typing a starch ticks the meal Carb mark, which never comes off
      // by itself, A3a / W3a, so a typed then cleared side is rightly a change).
      doorAddBox('starch');   // re-pinned 2026-12-08 (two lists slice p): no per-box button on the regular plate
      const inp = document.activeElement; if (inp && inp.blur) inp.blur();
      out.sideThenX = { dirty: doorMenuDraftIsDirty(), shown: !document.querySelector('[data-slot="starch"]').closest('[hidden]') };
      out.platextrasHiddenBefore = !!document.querySelector('[data-slot="platextras"]').closest('[hidden]');
      doorAddBox('xtra');
      slotSaveManual('xtra', 'Made-up Pickles');
      const keep = document.querySelector('.plate-item-keep');
      out.asked = !!keep && !keep.closest('[hidden]');
      if (keep) keep.click();
      const pe = document.querySelector('[data-slot="platextras"]');
      out.moved = _slotText(MEAL_SLOT_STATE.platextras) === 'Made-up Pickles' && !!pe && !pe.closest('[hidden]');
      return out;
    });
    check(width + ' 2b + Side then leaving it empty is no change; a dish moved into the hidden Also on the plate box shows it', !fold.sideThenX.dirty && fold.sideThenX.shown && fold.platextrasHiddenBefore && fold.asked && fold.moved, fold);

    // 3 emptied with x stays; held words keep it
    const stay = await p.evaluate(() => {
      const reopen = (w, d, per) => { if (mcMenuEditKey) { _doorMenuDraftBaseline = null; closeMenuEdit(true); } openMenuEdit(w, d, per); };
      let out = null;
      for (const w of [1, 2, 3, 4]) for (const d of ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']) for (const per of ['lunch', 'dinner']) {
        if (out) break;
        reopen(w, d, per);
        if (!_slotText(MEAL_SLOT_STATE.starch)) continue;
        slotClear('starch');
        out = { key: w + d + per, emptiedShown: !document.querySelector('[data-slot="starch"]').closest('[hidden]') };
      }
      reopen(1, 'SUNDAY', 'dinner');
      const id = ['vegside', 'xtra', 'starch'].find((x) => !_slotText(MEAL_SLOT_STATE[x]) && document.querySelector('[data-slot="' + x + '"]').closest('[hidden]'));
      if (id) { SLOT_HELD[id] = { typed: 'Made-up', kind: 'partial', recipe: 'Made-up Dish' }; renderSlots(); out.heldShown = !document.querySelector('[data-slot="' + id + '"]').closest('[hidden]'); delete SLOT_HELD[id]; }
      out.heldId = id;
      return out;
    });
    check(width + ' 3 a box emptied with x stays in sight; words held back keep an empty box in sight', stay && stay.emptiedShown && stay.heldId && stay.heldShown, stay);

    // 4 quick picks and pills are buttons; Enter fills the box
    await p.evaluate(() => { if (mcMenuEditKey) { _doorMenuDraftBaseline = null; closeMenuEdit(true); } openMenuEdit(3, 'SUNDAY', 'lunch'); doorAddBox('starch'); });   // re-pinned 2026-12-08 (two lists slice p)
    const qp = await p.$('[data-slot="starch"] .slot-qp');
    let filled = null;
    if (qp) { await qp.focus(); const word = await qp.textContent(); await p.keyboard.press('Enter'); filled = await p.evaluate((wd) => _slotText(MEAL_SLOT_STATE.starch) === wd, word.trim()); }
    const pills = await p.evaluate(() => { const ps = Array.from(document.querySelectorAll('#mc-menu-edit-panel .slot-pill')); return { n: ps.length, allButtons: ps.every((x) => x.tagName === 'BUTTON' && x.hasAttribute('aria-pressed')), spans: document.querySelectorAll('#mc-menu-edit-panel span[onclick]').length }; });
    check(width + ' 4 quick picks and allergen buttons are buttons; Enter on a quick pick fills the box', qp && filled === true && pills.n > 0 && pills.allButtons, { filled, pills });
    // Re-pinned 2026-12-08 (two lists slice n, T1): an old unanswered main is one line now; Answer opens it first.
    await p.evaluate(() => { if (document.querySelector('[data-slot="main"] > .slot-dish-unanswered')) doorDishToggle('main'); });
    // Re-pinned 2026-12-08 (two lists slice o): an open row shows only what is ticked; + Add an allergen shows the rest.
    await p.evaluate(() => { const a = document.querySelector('[data-slot="main"] .slot-add-allergen'); if (a) a.click(); });
    const pill = await p.$('[data-slot="main"] .slot-pill[data-flag="hasSesame"]');
    let pillFocus = null;
    if (pill) { await pill.focus(); await p.keyboard.press('Enter'); pillFocus = await p.evaluate(() => { const a = document.activeElement; return { flag: a && a.getAttribute('data-flag'), on: !!(MEAL_SLOT_STATE.main.flags || {}).hasSesame }; }); }
    check(width + ' 4b Enter on an allergen button keeps the cursor on it', pillFocus && pillFocus.flag === 'hasSesame' && pillFocus.on, pillFocus);

    // 5 nothing runs past the screen edge with the add row shown
    const edge = await p.evaluate(() => { if (mcMenuEditKey) { _doorMenuDraftBaseline = null; closeMenuEdit(true); } openMenuEdit(1, 'MONDAY', 'lunch'); const pnl = document.getElementById('mc-menu-edit-panel'); const vw = document.documentElement.clientWidth; const over = Array.from(pnl.querySelectorAll('.door-add-box-btn')).filter((b) => b.getBoundingClientRect().right > vw + 1).length; return { over, scroll: pnl.scrollWidth - pnl.clientWidth }; });
    check(width + ' 5 the Add to this plate buttons stay on screen', edge.over === 0 && edge.scroll <= 1, edge);
    await p.evaluate(() => { _doorMenuDraftBaseline = null; if (mcMenuEditKey) closeMenuEdit(true); });
    await p.close();
  }
} finally {
  await browser.close();
}
check('6 no uncaught browser errors', errors.length === 0, errors.slice(0, 5));
const failed = results.filter((r) => !r.pass);
console.log(results.length - failed.length + '/' + results.length + ' passed');
process.exit(failed.length ? 1 : 0);
