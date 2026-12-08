// tests/browser/two_lists_p.mjs — 2026-12-08. The meal editor as two lists, slice p: On the plate is one list with one
// Add (docs/DOOR_MEAL_PANEL_TWO_LISTS_PLAN_2026-12-07.md, T6 and §5 p; Jason, 2026-12-07: "Follow leans").
// On the frozen publication, at 2000, 820, 390 and 320 px:
//   1 every published meal opens with nothing changed; the regular plate offers one "+ Add a dish" (never the five box
//     buttons) exactly when one of its dish boxes is out of sight; every plate-box tick (on the plate, no dish names it)
//     is a "Not on any dish" row; nothing past the screen edge;
//   2 + Add a dish places a dish by kind: a recipe of the same name by its category, else the kind words, else Also
//     served; when its box is full, Also served; Part of the dish and Event name go to their boxes; with every menu box
//     full it says so and writes nothing; Cancel and Escape write nothing; Enter adds; the cursor goes into the row and
//     back to the button;
//   3 On the menu is the answer to the part-of-the-dish question: a dish added on the menu is not asked again;
//   4 Not on any dish: It belongs to a dish... lists the regular dishes; picking one moves the tick from the plate box to
//     that dish (a typed dish takes it as moved, not as an answer); Keep it on the meal writes nothing;
//   5 with Show all details on, every box shows and there is no + Add a dish;
//   6 no uncaught browser errors.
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
      let withAdd = 0, rows = 0;
      const REG = ['starch', 'vegside', 'xtra', 'platextras', 'extras'];
      for (const w of ['1', '2', '3', '4']) for (const d of DAYS) for (const per of ['breakfast', 'lunch', 'dinner']) {
        openMenuEdit(w, d, per);
        const key = w + d + per;
        if (doorMenuDraftIsDirty()) dirty.push(key);
        const card = document.querySelector('#mc-menu-edit-panel [data-plate-card="regular"]');
        if (!card) { bad.push(key + ' no regular card'); closeMenuEdit(true); continue; }
        const old = [...card.querySelectorAll('.door-add-box-btn')].map((b) => b.getAttribute('data-box')).filter((id) => REG.indexOf(id) >= 0);
        if (old.length) bad.push(key + ' old buttons ' + old.join(','));
        const hidden = REG.some((id) => !doorBoxShown(id));
        const add = card.querySelector('.door-add-dish-btn');
        if (!!add !== hidden) bad.push(key + ' add a dish ' + !!add + ' with hidden ' + hidden);
        if (add) withAdd++;
        const ticks = FLAG_DEFS.filter((fd) => !fd.mealLevel).filter((fd) => { const cb = document.getElementById('mc-edit-flag-' + fd.key); return cb && cb.checked; }).map((fd) => fd.key).sort();
        const shown = [...card.querySelectorAll('.door-not-on-dish-row')].map((r) => r.getAttribute('data-flag')).sort();
        if (JSON.stringify(ticks) !== JSON.stringify(shown)) bad.push(key + ' not-on-dish rows ' + shown.join(',') + ' vs ' + ticks.join(','));
        rows += shown.length;
        const panel = document.getElementById('mc-menu-edit-panel');
        if (panel && panel.scrollWidth > panel.clientWidth + 2) over.push(key);
        closeMenuEdit(true);
      }
      return { bad, over, dirty, withAdd, rows };
    }, DAYS);
    check(width + ': 1 one + Add a dish when a dish box is out of sight; each plate-box tick is a Not on any dish row', c.bad.length === 0 && c.withAdd > 60 && c.rows > 0, { bad: c.bad.slice(0, 10), withAdd: c.withAdd, rows: c.rows });
    check(width + ': 1 opening a meal changes nothing and nothing runs past the edge', c.dirty.length === 0 && c.over.length === 0, { dirty: c.dirty, over: c.over });

    // 2 + Add a dish on Wk3 SUN lunch (its side, vegetable and also served boxes are empty on the frozen publication).
    const t2 = await p.evaluate(() => {
      openMenuEdit('3', 'SUNDAY', 'lunch');
      const free = ['starch', 'vegside', 'xtra'].every((id) => !MEAL_SLOT_STATE[id] || !_slotText(MEAL_SLOT_STATE[id]));
      const btn = document.querySelector('.door-add-dish-btn');
      btn.click();
      const focusIn = document.activeElement && document.activeElement.id === 'door-add-dish-input';
      const notDirtyOpen = !doorMenuDraftIsDirty();
      doorAddDishCancel();
      const cancelClean = !doorMenuDraftIsDirty() && document.activeElement && document.activeElement.classList.contains('door-add-dish-btn');
      const add = (words, where) => { doorAddDishOpen(); const i = document.getElementById('door-add-dish-input'); i.value = words; if (where) DOOR_ADD_DISH.where = where; doorAddDishPlace(); };
      // a recipe of the same name places by its category
      const rec = DOOR_RECIPE_DATA.find((r) => r.category === 'veg_side' && r.recipeName && !/,|&/.test(r.recipeName));
      add(rec.recipeName);
      const recPlaced = _slotText(MEAL_SLOT_STATE.vegside);
      const recLinked = (MEAL_SLOT_STATE.vegside || {}).recipeName === rec.recipeName;   // review fold P3-8: it links
      add('Jasmine Rice');
      const starch = _slotText(MEAL_SLOT_STATE.starch);
      add('Steamed Carrots');   // vegetable box full: goes to Also served
      const xtra = _slotText(MEAL_SLOT_STATE.xtra);
      add('Pickled Onions', 'part');
      const part = _slotText(MEAL_SLOT_STATE.platextras);
      const hadEvent = !!_slotText(MEAL_SLOT_STATE.extras);
      add(rec.recipeName, 'event');   // review fold P2: an event name named like a recipe stays typed words
      const event = _slotText(MEAL_SLOT_STATE.extras);
      const eventTyped = !!MEAL_SLOT_STATE.extras && !MEAL_SLOT_STATE.extras.recipeName && !MEAL_SLOT_STATE.extras.recipeId && !Object.keys(MEAL_SLOT_STATE.extras.flags || {}).length;
      const before = JSON.stringify(_buildSlotSnapshot());
      add('Cake');
      const note = (document.querySelector('.door-add-dish-note') || {}).textContent || '';
      const fullWritesNothing = JSON.stringify(_buildSlotSnapshot()) === before;
      // Enter adds, Escape cancels
      doorAddDishCancel();
      closeMenuEdit(true);
      openMenuEdit('3', 'SUNDAY', 'lunch');
      doorAddDishOpen();
      const inp = document.getElementById('door-add-dish-input');
      inp.value = 'Garlic Bread';
      inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      const enter = _slotText(MEAL_SLOT_STATE.starch);
      doorAddDishOpen();
      const inp2 = document.getElementById('door-add-dish-input');
      inp2.value = 'Soup';
      inp2.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      const esc = !document.getElementById('door-add-dish-input') && !['vegside', 'xtra'].some((id) => _slotText(MEAL_SLOT_STATE[id]) === 'Soup');
      const asks = Object.keys(DOOR_PLATE_ITEM_ASKS).length;
      closeMenuEdit(true);
      return { free, focusIn, notDirtyOpen, cancelClean, rec: rec.recipeName, recPlaced, recLinked, eventTyped, starch, xtra, part, event, hadEvent, note, fullWritesNothing, enter, esc, asks };
    });
    check(width + ': 2 the row opens with the cursor in it; Cancel writes nothing and gives the cursor back', t2.free && t2.focusIn && t2.notDirtyOpen && t2.cancelClean, t2);
    check(width + ': 2 placed by kind (recipe category, words, then Also served); Part of the dish and Event name go to their boxes', t2.recPlaced === t2.rec && t2.recLinked && t2.starch === 'Jasmine Rice' && t2.xtra === 'Steamed Carrots' && t2.part === 'Pickled Onions' && !t2.hadEvent && t2.event === t2.rec && t2.eventTyped, t2);
    check(width + ': 2 every menu box full: it says so and writes nothing; Enter adds, Escape writes nothing', /in use/.test(t2.note) && t2.fullWritesNothing && t2.enter === 'Garlic Bread' && t2.esc, t2);
    check(width + ': 3 a dish added on the menu is not asked the part-of-the-dish question', t2.asks === 0, t2);

    // 4 Not on any dish.
    const t4 = await p.evaluate(() => {
      openMenuEdit('3', 'SUNDAY', 'lunch');
      doorAddDishOpen(); document.getElementById('door-add-dish-input').value = 'Jasmine Rice'; doorAddDishPlace();
      const cb = document.getElementById('mc-edit-flag-hasSesame');
      cb.checked = true; updateSlotSummary();
      const row = document.querySelector('.door-not-on-dish-row[data-flag="hasSesame"]');
      const dirtyBefore = doorMenuDraftIsDirty();
      const sigBefore = doorMenuDraftSignature();
      document.querySelector('.door-not-on-dish-row[data-flag="hasSesame"] .door-not-on-dish-keep').click();
      const keptGone = !document.querySelector('.door-not-on-dish-row[data-flag="hasSesame"]') && cb.checked && doorMenuDraftSignature() === sigBefore && dirtyBefore === true;
      closeMenuEdit(true);
      openMenuEdit('3', 'SUNDAY', 'lunch');
      doorAddDishOpen(); document.getElementById('door-add-dish-input').value = 'Jasmine Rice'; doorAddDishPlace();
      const cb2 = document.getElementById('mc-edit-flag-hasSesame');
      cb2.checked = true; updateSlotSummary();
      document.querySelector('.door-not-on-dish-row[data-flag="hasSesame"] .door-not-on-dish-belongs').click();
      const choices = [...document.querySelectorAll('.door-not-on-dish-row[data-flag="hasSesame"] .door-not-on-dish-move')].map((b) => b.textContent);
      const focusChoice = document.activeElement && document.activeElement.classList.contains('door-not-on-dish-move');
      [...document.querySelectorAll('.door-not-on-dish-move')].find((b) => b.textContent === 'Jasmine Rice').click();
      const st = MEAL_SLOT_STATE.starch;
      const moved = !!(st.flags || {}).hasSesame && !document.getElementById('mc-edit-flag-hasSesame').checked;
      const asMoved = Array.isArray(st.moved) && st.moved.indexOf('hasSesame') >= 0;
      const stillUnanswered = typeof doorTypedDishUnanswered === 'function' ? doorTypedDishUnanswered(st, 'starch') : null;
      const snap = _buildSlotSnapshot();
      const plateHas = !!(snap.plate && snap.plate.flags && snap.plate.flags.hasSesame);
      const rowGone = !document.querySelector('.door-not-on-dish-row[data-flag="hasSesame"]');
      closeMenuEdit(true);
      return { row: !!row, dirtyBefore, keptGone, choices, focusChoice, moved, asMoved, stillUnanswered, plateHas, rowGone };
    });
    check(width + ': 4 Keep it on the meal writes nothing; It belongs to a dish... lists the dishes with the cursor on them', t4.row && t4.keptGone && t4.choices.indexOf('Jasmine Rice') >= 0 && t4.focusChoice, t4);
    check(width + ': 4 the tick moves to the dish (as moved, not an answer) and off the plate box', t4.moved && t4.asMoved && t4.stillUnanswered === true && !t4.plateHas && t4.rowGone, t4);

    // 5 Show all details.
    const t5 = await p.evaluate(() => {
      openMenuEdit('3', 'SUNDAY', 'lunch');
      if (!doorEveryBoxOn()) doorToggleEveryBox();
      const out = { add: !!document.querySelector('.door-add-dish-btn'), hidden: ['starch', 'vegside', 'xtra', 'platextras', 'extras'].filter((id) => !doorBoxShown(id)) };
      doorToggleEveryBox();
      closeMenuEdit(true);
      return out;
    });
    check(width + ': 5 Show all details shows every box and no + Add a dish', !t5.add && t5.hidden.length === 0, t5);
    await p.close();
  }
  check('6 no uncaught browser errors', errors.length === 0, errors.slice(0, 5));
} catch (e) {
  check('gate ran', false, String(e && e.stack || e));
} finally {
  await browser.close();
}
const failed = results.filter((r) => !r.pass);
console.log((results.length - failed.length) + '/' + results.length + ' passed');
process.exit(failed.length ? 1 : 0);
