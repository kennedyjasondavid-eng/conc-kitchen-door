// tests/browser/plate_rows_u3.mjs — 2026-12-09. Soft or plain as a switch, and Split in the row menu, slice u3 of the
// plate rows line (docs/DOOR_MEAL_PANEL_PLATE_ROWS_PLAN_2026-12-09.md section 6; Jason, 2026-12-09: "Follow leans on all
// six"). On screen only: the switch writes the field the type list writes; Split adds the second plate the old button did,
// of the other kind, and says who would move.
// On the frozen publication, made-up residents only:
//   1 at 2000, 820, 390 and 320 px, on every published lunch and dinner with a soft or plain plate: one switch per plate,
//     the pressed side its type; the type list and + A second plain plate in the page and out of sight, shown with Show
//     all details; the row menu offers Split (or Remove the last plate with two); opening changes nothing; nothing past
//     the screen edge;
//   2 on every such meal the switch leaves the meal as the type list does;
//   3 Split adds a plate of the other kind (as the old button plus the type list would), its line names how many would
//     move, and Remove the last plate puts the meal back as it was;
//   4 a soft row on They can eat the regular plate has no switch and no menu;
//   5 no uncaught browser errors.
// Nothing sent; no network.
import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
import { published } from '../helpers/published.mjs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass && detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 1200) : '')); };
const menu = published('menu_current.json').menu, overlay = published('menu_overlay.json');
const TAGS = [['Regular'], ['Soft Meals'], ['Soft Meals'], ['Halal', 'Soft Meals'], ['No Processed Food'], ['GF'], ['Diabetic']];
const RES = TAGS.map((tags, i) => ({ room: 'W' + String(100 + i), tags, rawRestriction: tags.join(', '), section: '' }));
const browser = await chromium.launch();
async function boot(width) {
  const p = await browser.newPage({ viewport: { width, height: 900 }, hasTouch: width < 900 });
  p.on('pageerror', (e) => errors.push(width + ': ' + e.message));
  p.on('dialog', async (x) => { await x.accept(); });
  await p.route(/^https?:/, (r) => r.abort());
  await p.addInitScript(({ m, o }) => {
    localStorage.setItem('concUploadedMenu', JSON.stringify(m)); localStorage.setItem('concMenuBase', JSON.stringify(o));
    localStorage.setItem('concAltFlagSweepV1', 'done'); localStorage.setItem('concOperatorName', 'QA');
    localStorage.removeItem('concMenuShowEveryBox'); localStorage.removeItem('concMealSwaps');
    window.Chart = function () { return { destroy() {}, update() {} }; };
  }, { m: menu, o: overlay });
  await p.goto(pathToFileURL(source).href);
  await p.waitForFunction(() => typeof openMenuEdit === 'function');
  await p.evaluate((res) => {
    window.publishAndSync = function () {}; window.doorAsk = async () => true;
    REGISTRY_LIST.length = 0; res.forEach((r) => REGISTRY_LIST.push(r)); anaphRooms = [];
    showScreen('menu-config');
  }, RES);
  await p.waitForTimeout(300);
  return p;
}
const DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
const MEALS = []; for (const w of ['1', '2', '3', '4']) for (const d of DAYS) for (const per of ['lunch', 'dinner']) MEALS.push([w, d, per]);
try {
  for (const width of [2000, 820, 390, 320]) {
    const q = await boot(width);
    const r = await q.evaluate((MEALS) => {
      if (typeof doorProwSetKind !== 'function') return { missing: true };
      const out = { dirty: [], shape: [], old: [], every: [], wide: [], n: 0, none: 0 };
      const vis = (e) => !!(e && e.getClientRects().length);
      for (const [w, d, per] of MEALS) {
        const key = w + d.slice(0, 3) + per[0];
        openMenuEdit(w, d, per); updateSlotSummary();
        DOOR_PROW_OPEN.add('soft'); doorProwRefresh();
        if (ALT_MEALS_NONE || !ALT_MEALS.length) {
          out.none++;
          if (document.querySelector('#mc-alt-meals .door-prow-kind, #mc-alt-meals .door-prow-more')) out.shape.push(key + ' none has a switch or menu');
        } else {
          out.n++;
          // Review fold: the switch shows only with two plates, where the kind decides who gets which.
          const kinds = [...document.querySelectorAll('#mc-alt-meals .door-prow-kind')];
          if (kinds.length !== (ALT_MEALS.length === 2 ? 2 : 0)) out.shape.push(key + ' switches ' + kinds.length + ' plates ' + ALT_MEALS.length);
          kinds.forEach((g, i) => { const pr = [...g.querySelectorAll('.door-prow-kind-btn[aria-pressed="true"]')].map((b) => b.getAttribute('data-kind')); if (pr.length !== 1 || pr[0] !== (ALT_MEALS[i].type || 'plain')) out.shape.push(key + ' plate ' + i + ' pressed ' + pr); });
          const split = document.querySelector('#mc-alt-meals .door-prow-more .door-prow-split');
          const named = ALT_MEALS.some((a) => a && String(a.text || '').trim());
          if (!split || !(ALT_MEALS.length > 1 ? /Remove the last plate/ : /^Split/).test(split.textContent)) out.shape.push(key + ' menu');
          else if (!named && ALT_MEALS.length === 1 && !split.disabled) out.shape.push(key + ' Split offered with nothing named');
          document.querySelectorAll('#mc-alt-meals .door-soft-kind-sel, #mc-alt-meals .door-soft-second-btn').forEach((e) => { if (vis(e)) out.old.push(key + ':' + e.className); });
          if (!document.querySelectorAll('#mc-alt-meals .door-soft-kind-sel').length) out.old.push(key + ' type list gone');
          const vw = document.documentElement.clientWidth; kinds.forEach((g) => { const b = g.getBoundingClientRect(); if (b.width && b.right > vw + 1) out.wide.push(key); });
          doorToggleEveryBox();
          if (![...document.querySelectorAll('#mc-alt-meals .door-soft-kind-sel')].every(vis)) out.every.push(key);
          doorToggleEveryBox();
        }
        if (doorMenuDraftIsDirty()) out.dirty.push(key);
        closeMenuEdit(true);
      }
      return out;
    }, MEALS);
    if (r.missing) { check('1 at ' + width + ' px the switch exists', false, 'no doorProwSetKind'); await q.close(); break; }
    check('1a at ' + width + ' px every published meal opens with nothing changed', r.dirty.length === 0, r.dirty);
    check('1b at ' + width + ' px one switch per plate, its type pressed; the menu offers Split or Remove (' + r.n + ' meals with a plate)', r.shape.length === 0 && r.n > 20, r.shape.slice(0, 8));
    check('1c at ' + width + ' px the type list and + A second plain plate are out of sight, and shown with Show all details', r.old.length === 0 && r.every.length === 0, r);
    check('1d at ' + width + ' px nothing in the switch runs past the screen edge', r.wide.length === 0, r.wide);
    await q.close();
  }
  const p = await boot(2000);
  const t2 = await p.evaluate(async (MEALS) => {
    const state = () => JSON.stringify({ sig: doorMenuDraftSignature(), alt: ALT_MEALS.map((a) => [a.type, a.text]), none: ALT_MEALS_NONE });
    const out = { tried: 0, diff: [], split: [], offered: 0, refused: 0, same: [] };
    for (const [w, d, per] of MEALS) {
      openMenuEdit(w, d, per); updateSlotSummary();
      if (ALT_MEALS_NONE || ALT_MEALS.length !== 1 || !String(ALT_MEALS[0].text || '').trim()) { closeMenuEdit(true); continue; }
      const key = w + d.slice(0, 3) + per[0];
      DOOR_PROW_OPEN.add('soft'); doorProwRefresh();
      const btn = document.querySelector('#mc-alt-meals .door-prow-split');
      const words = document.querySelector('#mc-alt-meals .door-prow-more-say').textContent;
      const other = (ALT_MEALS[0].type || 'plain') === 'plain' ? 'soft' : 'plain';
      if (btn.disabled) {
        out.refused++;
        // Refused only when the engine seats nobody on the second plate; Split then writes nothing.
        const before = state(); doorProwSplit(); updateSlotSummary();
        if (state() !== before || !/No resident on this row would get/.test(words)) out.split.push({ key, refused: true, words });
        closeMenuEdit(true); continue;
      }
      out.offered++;
      const m = /: (\d+) residents? would move to it; (\d+) residents? keeps? this plate/.exec(words);
      const before = state();
      doorProwSplit(); updateSlotSummary();
      ALT_MEALS[1].text = 'Gate plate'; updateSlotSummary();
      const o = doorAltEditorOutcomes(DOOR_LAST_ALT_FLAGS, { ...doorKitchenAltInputValues(), noPorkAlt: buildNoPorkAlt() }, ALT_MEALS);
      const got = (o.find((x) => x.target === 1) || { residents: [] }).residents.length;
      const sNew = JSON.stringify(ALT_MEALS.map((a) => a.type));
      ALT_MEALS[1].text = ''; updateSlotSummary();
      doorProwSplit(); updateSlotSummary(); const back = state();
      if (!m || Number(m[1]) !== got || got === 0 || sNew !== JSON.stringify([ALT_MEALS[0].type, other]) || back !== before) out.split.push({ key, words, got, sNew, back: back === before });
      // The switch with two plates: one press sets the other plate to the opposite kind, as two type lists would.
      closeMenuEdit(true);
      openMenuEdit(w, d, per); updateSlotSummary(); doorProwSplit(); updateSlotSummary();
      await doorProwSetKind(0, other); updateSlotSummary(); const a = state();
      if (ALT_MEALS[0].type === ALT_MEALS[1].type) out.same.push(key);
      closeMenuEdit(true);
      openMenuEdit(w, d, per); updateSlotSummary(); doorProwSplit(); updateSlotSummary();
      const sels = document.querySelectorAll('#mc-alt-meals .door-soft-kind-sel');
      sels[0].value = other; sels[0].dispatchEvent(new Event('change', { bubbles: true }));
      sels[1].value = other === 'soft' ? 'plain' : 'soft'; sels[1].dispatchEvent(new Event('change', { bubbles: true }));
      renderAltMealsSection(); updateSlotSummary(); const b = state();
      out.tried++; if (a !== b) out.diff.push(key);
      closeMenuEdit(true);
    }
    return out;
  }, MEALS);
  check('2 with two plates the switch leaves the meal as the two type lists do, and never two of a kind (' + t2.tried + ' meals)', t2.diff.length === 0 && t2.same.length === 0 && t2.tried > 0, t2);
  check('3 Split states the count the engine seats on the new plate, writes nothing when that is nobody, and Remove puts the meal back (' + t2.offered + ' offered, ' + t2.refused + ' refused)', t2.split.length === 0 && t2.offered > 0 && t2.refused >= 0, t2.split.slice(0, 4));
  // Review fold P2-2: switching with a house plate change to answer or edited items asks first.
  const t3b = await p.evaluate(async () => {
    openMenuEdit('2', 'FRIDAY', 'lunch'); updateSlotSummary();
    if (ALT_MEALS_NONE) setAltMealsNone(false);
    while (ALT_MEALS.length < 2) addAltMeal(ALT_MEALS[0] && ALT_MEALS[0].type === 'plain' ? 'soft' : 'plain');
    ALT_MEALS[0].text = ALT_MEALS[0].text || 'Plate A'; ALT_MEALS[1].text = 'Plate B';
    ALT_PLATE_ITEMS.soft = { items: [], edited: true, lastText: 'x' };
    let asked = 0; const was = window.doorAsk; window.doorAsk = async () => { asked++; return false; };
    const t0 = ALT_MEALS.map((a) => a.type).join();
    await doorProwSetKind(0, ALT_MEALS[0].type === 'soft' ? 'plain' : 'soft');
    window.doorAsk = was;
    const out = { asked, same: ALT_MEALS.map((a) => a.type).join() === t0 };
    closeMenuEdit(true);
    return out;
  });
  check('3b switching with edited items asks first, and Go back changes nothing', t3b.asked === 1 && t3b.same, t3b);
  const t4 = await p.evaluate(() => {
    openMenuEdit('2', 'FRIDAY', 'lunch'); updateSlotSummary();
    setAltMealsNone(true); DOOR_PROW_OPEN.add('soft'); doorProwRefresh();
    const out = { kinds: document.querySelectorAll('#mc-alt-meals .door-prow-kind').length, menu: document.querySelectorAll('#mc-alt-meals .door-prow-more').length };
    closeMenuEdit(true);
    return out;
  });
  check('4 a soft row on They can eat the regular plate has no switch and no menu', t4.kinds === 0 && t4.menu === 0, t4);
  await p.close();
} finally { await browser.close(); }
check('5 no uncaught browser errors', errors.length === 0, errors.slice(0, 5));
const failed = results.filter((x) => !x.pass).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
