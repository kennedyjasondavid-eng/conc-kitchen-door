// tests/browser/when_meal_k.mjs — 2026-12-06. Rise to meet, slice k (plan docs/DOOR_MEAL_PANEL_RISE_PLAN_2026-12-06.md):
// the When row and the whole meal each read as one line with a button that opens them.
// Checks, at 2000 px (side panel), 820 px (tablet), 390 px and 320 px (phones):
//   1 on every published meal: the When row reads "This change is for: Every week" with Change when, its buttons kept in
//     the page (hidden); the whole meal reads one line naming exactly the boxes ticked in its grid, with Change, and every
//     grid checkbox is kept in the page (rule R1: Save reads them); the Save snapshot, the draft signature, the warnings
//     and the ticked grid boxes equal those with Show every box on; nothing changed on open;
//   2 Change when opens the row; Just on shows the full row (no line, rule R5); back to Every week, Done folds it; opening
//     and closing is no change; a breakfast keeps the reason a one-date change is not available on the line;
//   3 the whole meal: Change opens the grid, a tick shows on the line at once and is a change, Done folds it again with
//     the cursor on its button;
//   4 nothing runs past the screen edge;
//   5 no uncaught browser errors.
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

try {
  for (const width of [2000, 820, 390, 320]) {
    const p = await boot(width);
    const census = await p.evaluate((DAYS) => {
      const bad = []; let meals = 0;
      const reopen = (w, d, per) => { if (mcMenuEditKey) { _doorMenuDraftBaseline = null; closeMenuEdit(true); } openMenuEdit(w, d, per); };
      const warn = () => JSON.stringify(Object.fromEntries(Object.entries(doorPlateWarnings()).map(([k, v]) => [k, v.length])));
      const ticked = () => Array.from(document.querySelectorAll('#mc-edit-flag-grid input[type="checkbox"]')).filter((c) => c.checked).map((c) => c.id).sort().join(',');
      for (const w of [1, 2, 3, 4]) for (const d of DAYS) for (const per of ['breakfast', 'lunch', 'dinner']) {
        const key = w + '-' + d + '-' + per;
        if (doorEveryBoxOn()) doorToggleEveryBox();
        reopen(w, d, per); meals++;
        if (doorMenuDraftIsDirty()) bad.push([key, 'dirty on open']);
        const when = document.getElementById('mc-when-choice');
        const line = when.querySelector('.door-when-line'), body = when.querySelector('.door-when-body');
        if (!line || !/This change is for: Every week/.test(line.textContent) || !line.querySelector('.door-when-toggle')) bad.push([key, 'no When line']);
        if (!body || !body.hidden || !body.querySelector('button')) bad.push([key, 'When body not kept hidden']);
        const wbody = document.getElementById('mc-whole-meal-body');
        const boxes = wbody ? wbody.querySelectorAll('input[type="checkbox"]').length : 0;
        if (!wbody || !wbody.hidden || boxes < 10) bad.push([key, 'whole meal body not kept hidden', boxes]);
        // the line names exactly what is ticked (worked out here from the checkboxes and FLAG_DEFS)
        const marks = FLAG_DEFS.filter((fd) => fd.mealLevel && document.getElementById('mc-edit-flag-' + fd.key) && document.getElementById('mc-edit-flag-' + fd.key).checked).map((fd) => fd.label);
        const plate = FLAG_DEFS.filter((fd) => !fd.mealLevel && document.getElementById('mc-edit-flag-' + fd.key) && document.getElementById('mc-edit-flag-' + fd.key).checked).map((fd) => fd.label);
        const words = document.getElementById('mc-whole-meal-words').textContent;
        if (marks.some((m) => words.indexOf(m) < 0) || (plate.length && words.indexOf('On the plate, no dish names it') < 0) || (!marks.length && !plate.length && !/^No meal marks/.test(words))) bad.push([key, 'whole meal words', words, marks, plate]);
        const snap = JSON.stringify(_buildSlotSnapshot()), sig = doorMenuDraftSignature(), wr = warn(), tk = ticked();
        doorToggleEveryBox();
        if (document.getElementById('mc-whole-meal-body').hidden || document.querySelector('#mc-when-choice .door-when-body').hidden) bad.push([key, 'not open under every box']);
        if (JSON.stringify(_buildSlotSnapshot()) !== snap || doorMenuDraftSignature() !== sig || warn() !== wr || ticked() !== tk) bad.push([key, 'differs from every box']);
        doorToggleEveryBox();
      }
      return { bad, meals };
    }, DAYS);
    check(width + ' 1 every published meal: When and the whole meal are one line each, their controls kept, the line true to the ticks; same Save, signature, warnings and ticks as every box (' + census.meals + ' meals)',
      census.bad.length === 0 && census.meals === 84, census.bad.slice(0, 6));

    // 2 Change when, Just on, back, Done; breakfast refusal
    const when = await p.evaluate(() => {
      const out = {};
      if (mcMenuEditKey) { _doorMenuDraftBaseline = null; closeMenuEdit(true); }
      openMenuEdit(2, 'MONDAY', 'lunch');
      const q = (s) => document.querySelector('#mc-when-choice ' + s);
      q('.door-when-toggle').click();
      out.opened = !q('.door-when-body').hidden && document.activeElement === q('.door-when-toggle') && q('.door-when-toggle').textContent === 'Done';
      out.dirty1 = doorMenuDraftIsDirty();
      const justOn = Array.from(document.querySelectorAll('#mc-when-choice button')).find((b) => /^Just on/.test(b.textContent));
      if (justOn && !justOn.disabled) justOn.click();
      out.dateMode = _doorSaveWhen === 'date' && !q('.door-when-line') && !q('.door-when-body').hidden;
      Array.from(document.querySelectorAll('#mc-when-choice button')).find((b) => b.textContent === 'Every week').click();
      q('.door-when-toggle').click();
      out.folded = q('.door-when-body').hidden && q('.door-when-toggle').textContent === 'Change when';
      out.dirty2 = doorMenuDraftIsDirty();
      _doorMenuDraftBaseline = null; closeMenuEdit(true);
      openMenuEdit(2, 'MONDAY', 'breakfast');
      out.breakfast = q('.door-when-line') ? q('.door-when-line').textContent : null;
      return out;
    });
    check(width + ' 2 Change when opens the row; Just on shows it whole; Done folds it; no change; breakfast says why', when.opened && !when.dirty1 && when.dateMode && when.folded && !when.dirty2 && /breakfast/i.test(when.breakfast || ''), when);

    // 3 the whole meal
    await p.evaluate(() => { if (mcMenuEditKey) { _doorMenuDraftBaseline = null; closeMenuEdit(true); } openMenuEdit(2, 'TUESDAY', 'dinner'); });
    await p.click('#mc-whole-meal-toggle');
    const meal = await p.evaluate(() => {
      const out = { opened: !document.getElementById('mc-whole-meal-body').hidden };
      const cb = document.getElementById('mc-edit-flag-isSpicy');
      const was = cb.checked;
      cb.click();
      out.words = document.getElementById('mc-whole-meal-words').textContent;
      out.namesSpicy = /Spicy/.test(out.words) !== was;
      out.dirty = doorMenuDraftIsDirty();
      return out;
    });
    await p.focus('#mc-whole-meal-toggle');
    await p.keyboard.press('Enter');
    const shut = await p.evaluate(() => ({ hidden: document.getElementById('mc-whole-meal-body').hidden, focus: document.activeElement && document.activeElement.id }));
    check(width + ' 3 the whole meal: Change opens the grid, a tick shows on the line and is a change, Done folds it with the cursor kept', meal.opened && meal.namesSpicy && meal.dirty && shut.hidden && shut.focus === 'mc-whole-meal-toggle', { meal, shut });

    // 3b review fold (P3-1): with every box on, Done folds each section, and turning every box off keeps them folded.
    // P3-2: a press on Every week inside the open row keeps the cursor in the row.
    const fold = await p.evaluate(() => {
      if (mcMenuEditKey) { _doorMenuDraftBaseline = null; closeMenuEdit(true); }
      openMenuEdit(2, 'MONDAY', 'lunch');
      doorToggleEveryBox();
      const out = { onWhen: !document.getElementById('mc-when-body').hidden, onMeal: !document.getElementById('mc-whole-meal-body').hidden };
      document.querySelector('#mc-when-choice .door-when-toggle').click();
      document.getElementById('mc-whole-meal-toggle').click();
      out.doneWhen = document.getElementById('mc-when-body').hidden;
      out.doneMeal = document.getElementById('mc-whole-meal-body').hidden;
      doorToggleEveryBox();
      out.offWhen = document.getElementById('mc-when-body').hidden;
      out.offMeal = document.getElementById('mc-whole-meal-body').hidden;
      document.querySelector('#mc-when-choice .door-when-toggle').click();
      const wk = Array.from(document.querySelectorAll('#mc-when-body button')).find((b) => b.textContent === 'Every week');
      wk.focus(); wk.click();
      const a = document.activeElement;
      out.focusKept = !!(a && document.getElementById('mc-when-choice').contains(a));
      out.dirty = doorMenuDraftIsDirty();
      return out;
    });
    check(width + ' 3b with every box on, Done folds each section and they stay folded after; the cursor stays in the When row', fold.onWhen && fold.onMeal && fold.doneWhen && fold.doneMeal && fold.offWhen && fold.offMeal && fold.focusKept && !fold.dirty, fold);

    const edge = await p.evaluate(() => { const pnl = document.getElementById('mc-menu-edit-panel'); const vw = document.documentElement.clientWidth; const over = ['mc-whole-meal-toggle'].map((id) => document.getElementById(id)).concat(Array.from(document.querySelectorAll('.door-when-toggle'))).filter((b) => b && b.getBoundingClientRect().right > vw + 1).length; return { over, scroll: pnl.scrollWidth - pnl.clientWidth }; });
    check(width + ' 4 the two lines and their buttons stay on screen', edge.over === 0 && edge.scroll <= 1, edge);
    await p.evaluate(() => { _doorMenuDraftBaseline = null; if (mcMenuEditKey) closeMenuEdit(true); });
    await p.close();
  }
} finally {
  await browser.close();
}
check('5 no uncaught browser errors', errors.length === 0, errors.slice(0, 5));
const failed = results.filter((r) => !r.pass);
console.log(results.length - failed.length + '/' + results.length + ' passed');
process.exit(failed.length ? 1 : 0);
