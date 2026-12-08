// tests/browser/two_lists_o.mjs — 2026-12-08. The meal editor as two lists, slice o: Contains shows what is ticked
// (docs/DOOR_MEAL_PANEL_TWO_LISTS_PLAN_2026-12-07.md §5 o; Jason, 2026-12-07: "Follow leans").
// On the frozen publication, at 2000, 820, 390 and 320 px:
//   1 every published meal opens with nothing changed; every allergen row in the meal keeps all its allergen buttons in
//     the page (rule R1); the ticked ones are in sight and the others hidden; "+ Add an allergen" shows exactly when one
//     is hidden; nothing past the screen edge;
//   2 + Add an allergen shows every button and puts the cursor on the first one that was hidden; a button pressed then
//     stays in sight after it is unticked, and after Done; opening the meal again starts fresh;
//   3 a typed dish with no ticks reads "Add what it contains:" and Nothing to declare comes before its allergen row;
//   4 with Show all details on, every button is in sight and there is no + Add an allergen;
//   5 no uncaught browser errors.
// Nothing sent; no network.
import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
import { published } from '../helpers/published.mjs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass && detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 900) : '')); };
const menu = published('menu_current.json').menu, overlay = published('menu_overlay.json');
const browser = await chromium.launch();
async function boot(width) {
  const p = await browser.newPage({ viewport: { width, height: 900 }, hasTouch: width < 900 });
  p.on('pageerror', (e) => errors.push(width + ': ' + e.message));
  p.on('dialog', async (x) => { await x.accept(); });
  await p.route(/^https?:/, (r) => r.abort());
  await p.addInitScript(({ m, o }) => {
    localStorage.setItem('concUploadedMenu', JSON.stringify(m)); localStorage.setItem('concMenuBase', JSON.stringify(o));
    localStorage.setItem('concAltFlagSweepV1', 'done'); localStorage.setItem('concOperatorName', 'QA');
    localStorage.removeItem('concMenuShowEveryBox');
    // Review fold P2-2: "out of sight" is what is drawn, not the attribute: a row on screen is judged by its boxes; a row
    // inside a folded box (not drawn at all) by the hidden attribute.
    window.__gone = (b) => { const r = b.closest('.slot-flags'); return r && r.getClientRects().length ? b.getClientRects().length === 0 : b.hidden; };
    window.Chart = function () { return { destroy() {}, update() {} }; };
  }, { m: menu, o: overlay });
  await p.goto(pathToFileURL(source).href);
  await p.waitForFunction(() => typeof openMenuEdit === 'function');
  await p.evaluate(() => { window.publishAndSync = function () {}; REGISTRY_LIST.length = 0; anaphRooms = []; showScreen('menu-config'); });
  await p.waitForTimeout(300);
  return p;
}
const DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
try {
  for (const width of [2000, 820, 390, 320]) {
    const p = await boot(width);
    // 1 the census.
    const c = await p.evaluate((DAYS) => {
      const bad = [], over = [], dirty = [];
      let rows = 0, withAdd = 0; const drawnRows = new Set();
      const N = FLAG_DEFS.filter((fd) => !fd.mealLevel).length;
      for (const w of ['1', '2', '3', '4']) for (const d of DAYS) for (const per of ['breakfast', 'lunch', 'dinner']) {
        openMenuEdit(w, d, per);
        const key = w + d + per;
        if (doorMenuDraftIsDirty()) dirty.push(key);
        document.querySelectorAll('#mc-menu-edit-panel [data-slot]').forEach((box) => {
          const id = box.getAttribute('data-slot');
          const row = box.querySelector('.slot-flags');
          if (!row || !MEAL_SLOT_STATE[id]) return;
          rows++;
          const f = MEAL_SLOT_STATE[id].flags || {};
          const pills = [...row.querySelectorAll('.slot-pill')];
          if (pills.length !== N) bad.push(key + ' ' + id + ' has ' + pills.length + ' buttons');
          let hidden = 0;
          pills.forEach((b) => {
            const on = !!f[b.getAttribute('data-flag')];
            if (on && __gone(b)) bad.push(key + ' ' + id + ' ticked ' + b.getAttribute('data-flag') + ' hidden');
            if (!on && !__gone(b)) bad.push(key + ' ' + id + ' unticked ' + b.getAttribute('data-flag') + ' in sight');
            if (__gone(b)) hidden++;
            if (row.getClientRects().length) drawnRows.add(key + id);
          });
          const add = row.querySelector('.slot-add-allergen');
          if (!!add !== hidden > 0) bad.push(key + ' ' + id + ' add button ' + !!add + ' with ' + hidden + ' hidden');
          if (add) withAdd++;
        });
        const panel = document.getElementById('mc-menu-edit-panel');
        if (panel && panel.scrollWidth > panel.clientWidth + 2) over.push(key);
        closeMenuEdit(true);
      }
      return { bad, over, dirty, rows, withAdd, drawn: drawnRows.size };
    }, DAYS);
    check(width + ': 1 every row keeps its buttons; only the ticked ones in sight; + Add an allergen when one is hidden', c.bad.length === 0 && c.rows > 150 && c.withAdd > 150 && c.drawn > 0, { bad: c.bad.slice(0, 12), rows: c.rows, withAdd: c.withAdd, drawn: c.drawn });
    check(width + ': 1 opening a meal changes nothing and nothing runs past the edge', c.dirty.length === 0 && c.over.length === 0, { dirty: c.dirty, over: c.over });

    // 2 + Add an allergen on Wk2 MON lunch's main box.
    const t2 = await p.evaluate(() => {
      openMenuEdit('2', 'MONDAY', 'lunch');
      const id = 'main';
      if (DOOR_DISH_OPEN && doorDishFolded && doorDishFolded(id)) doorDishToggle(id);
      if (!document.querySelector('[data-slot="main"] .slot-flags')) slotExpandFlags(id);
      const box = () => document.querySelector('#mc-menu-edit-panel [data-slot="main"]');
      const f = MEAL_SLOT_STATE[id].flags || {};
      const firstHidden = [...box().querySelectorAll('.slot-flags .slot-pill')].find((b) => __gone(b));
      const firstKey = firstHidden && firstHidden.getAttribute('data-flag');
      const add = box().querySelector('.slot-add-allergen');
      if (!add) return { err: 'no add button' };
      add.click();
      const all = [...box().querySelectorAll('.slot-flags .slot-pill')];
      const allShown = all.every((b) => !__gone(b)) && !box().querySelector('.slot-add-allergen');
      const focusKey = document.activeElement && document.activeElement.getAttribute('data-flag');
      // tick then untick an allergen not held: it stays in sight
      const pick = all.find((b) => !f[b.getAttribute('data-flag')]).getAttribute('data-flag');
      slotToggleFlag(id, pick); slotToggleFlag(id, pick);
      const dirtyAfter = doorMenuDraftIsDirty();
      // Done (or Change then Done) closes the full list; the pressed one stays in sight
      const done = box().querySelector('.slot-flags-done') || box().querySelector('.slot-dish-done');
      if (done) done.click();
      if (!box().querySelector('.slot-flags')) slotExpandFlags(id);
      if (doorDishFolded && doorDishFolded(id)) doorDishToggle(id);
      const after = [...box().querySelectorAll('.slot-flags .slot-pill')];
      const pickShown = after.some((b) => b.getAttribute('data-flag') === pick && !__gone(b));
      const othersHidden = after.filter((b) => !f[b.getAttribute('data-flag')] && b.getAttribute('data-flag') !== pick).every((b) => __gone(b));
      closeMenuEdit(true);
      openMenuEdit('2', 'MONDAY', 'lunch');
      if (doorDishFolded && doorDishFolded(id)) doorDishToggle(id);
      if (!box().querySelector('.slot-flags')) slotExpandFlags(id);
      const fresh = [...box().querySelectorAll('.slot-flags .slot-pill')].some((b) => b.getAttribute('data-flag') === pick && __gone(b));
      closeMenuEdit(true);
      return { allShown, focusOk: focusKey === firstKey, pickShown, othersHidden, fresh, dirtyAfter };
    });
    check(width + ': 2 + Add an allergen shows every button, the cursor on the first that was hidden', t2.allShown && t2.focusOk, t2);
    check(width + ': 2 a pressed button stays in sight after unticking and Done; the others go back out of sight; a new open starts fresh', t2.pickShown && t2.othersHidden && t2.fresh, t2);   // a tick and untick on a typed dish records that someone answered it (slice S3), so the draft may change

    // 3 a typed dish with no ticks.
    const t3 = await p.evaluate(() => {
      openMenuEdit('2', 'MONDAY', 'lunch');
      const id = MEAL_SLOT_STATE.xtra && (MEAL_SLOT_STATE.xtra.manual || MEAL_SLOT_STATE.xtra.recipeName) ? 'xtra_2' : 'xtra';
      if (typeof doorAddBox === 'function') doorAddBox('xtra');
      slotAutoSave('xtra', 'Mystery Stew QA');
      const box = document.querySelector('#mc-menu-edit-panel [data-slot="xtra"]');
      const head = box && box.querySelector('.slot-flags-head');
      const note = box && box.querySelector('.slot-typed-note');
      const nothing = note && [...note.querySelectorAll('button')].find((b) => /Nothing to declare/.test(b.textContent));
      const row = box && box.querySelector('.slot-flags');
      const before = !!(nothing && row && (nothing.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING));
      const visible = row ? [...row.querySelectorAll('.slot-pill')].filter((b) => !__gone(b)).length : -1;
      const out = { id, head: head && head.textContent, before, visible, add: !!(row && row.querySelector('.slot-add-allergen')) };
      closeMenuEdit(true);
      return out;
    });
    check(width + ': 3 a typed dish with no ticks: "Add what it contains:", Nothing to declare first, + Add an allergen', t3.head === 'Add what it contains:' && t3.before && t3.visible === 0 && t3.add, t3);

    // 4 Show all details on.
    const t4 = await p.evaluate(() => {
      openMenuEdit('2', 'MONDAY', 'lunch');
      if (!doorEveryBoxOn()) doorToggleEveryBox();
      const rows = [...document.querySelectorAll('#mc-menu-edit-panel .slot-flags')];
      const out = { rows: rows.length, hidden: rows.reduce((n, r) => n + [...r.querySelectorAll('.slot-pill')].filter((b) => __gone(b)).length, 0), add: document.querySelectorAll('#mc-menu-edit-panel .slot-add-allergen').length };
      doorToggleEveryBox();
      closeMenuEdit(true);
      return out;
    });
    check(width + ': 4 Show all details shows every allergen button and no + Add an allergen', t4.rows > 0 && t4.hidden === 0 && t4.add === 0, t4);
    await p.close();
  }
  check('5 no uncaught browser errors', errors.length === 0, errors.slice(0, 5));
} catch (e) {
  check('gate ran', false, String(e && e.stack || e));
} finally {
  await browser.close();
}
const failed = results.filter((r) => !r.pass);
console.log((results.length - failed.length) + '/' + results.length + ' passed');
process.exit(failed.length ? 1 : 0);
