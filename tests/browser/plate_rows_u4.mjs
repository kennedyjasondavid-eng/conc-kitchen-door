// tests/browser/plate_rows_u4.mjs — 2026-12-09. Plates not made, slice u4 of the plate rows line
// (docs/DOOR_MEAL_PANEL_PLATE_ROWS_PLAN_2026-12-09.md section 7; Jason, 2026-12-09: "Follow leans on all six", rulings P1
// and P2). On screen only: a not-made row writes nothing until a making answer, which adds the plate as + Add a plate did.
// On the frozen publication, made-up residents only:
//   1 at 2000, 820, 390 and 320 px, on every published lunch and dinner: a kitchen plate not made (not gluten free or
//     anaphylactic) is a folded row exactly when the plating engine would seat residents on it, its count the engine's
//     and its chip grey; the others are named on one Not needed line; no plate is drawn twice; every add button stays in
//     the page; opening changes nothing; nothing past the screen edge;
//   2 with Show all details on there are no not-made rows and no Not needed line; with no resident list
//     the add buttons show as before (re-pinned 2026-12-10, b1b: breakfast draws not-made rows too);
//   3 Make one anyway shows the add buttons of the plates not needed, and one adds its plate;
//   4 a making answer on a not-made row adds the plate as its add button did and asks its question; the not-made answer
//     writes nothing; the row opens and folds on its head with the cursor kept;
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
const TAGS = [['Regular'], ['Soft Meals'], ['Diabetic'], ['Diabetic'], ['No Dairy'], ['No Eggs'], ['No Spicy'], ['No Processed Food'], ['GF'], ['Halal'], ['No Peanuts'], ['GF', 'No Dairy']];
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
    REGISTRY_LIST.length = 0; res.forEach((r) => REGISTRY_LIST.push(r)); anaphRooms = ['W110']; REGISTRY_LIST.find((x) => x.room === 'W110').isAnaph = true;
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
      if (typeof doorNotMadeAnswer !== 'function') return { missing: true };
      const out = { bad: [], dirty: [], wide: [], rows: 0, lines: 0, meals: 0, pork: 0 };
      const vis = (e) => !!(e && e.getClientRects().length);
      const FIX = ['diabeticAlt', 'blandAlt', 'noDairyAlt', 'noEggAlt', 'noProcessedAlt'];
      for (const [w, d, per] of MEALS) {
        const key = w + d.slice(0, 3) + per[0];
        openMenuEdit(w, d, per); updateSlotSummary(); doorRenderAddPlate();
        out.meals++;
        const m = DOOR_LAST_WGW;
        const hidden = Object.keys(DOOR_KITCHEN_ALT_LABELS).filter((k) => document.querySelector('.mc-kalt-row[data-kalt="' + k + '"]').style.display === 'none');
        const want = hidden.filter((k) => FIX.includes(k) && m.rows[k] && m.rows[k].would > 0);
        const rows = [...document.querySelectorAll('#mc-kalt-add .door-notmade-row')].map((e) => e.getAttribute('data-kalt'));
        if (JSON.stringify(rows) !== JSON.stringify(want)) out.bad.push(key + ' rows ' + rows + ' want ' + want);
        out.rows += rows.length;
        for (const k of want) {
          const row = document.querySelector('.door-notmade-row[data-kalt="' + k + '"]');
          const chip = row.querySelector('.door-prow-chip');
          if (!chip || chip.getAttribute('data-door-chip') !== 'grey') out.bad.push(key + ' ' + k + ' chip');
          if (row.querySelector('.door-prow-count').textContent !== doorWgwN(m.rows[k].would)) out.bad.push(key + ' ' + k + ' count');
          if (vis(row.querySelector('.door-nm-body'))) out.bad.push(key + ' ' + k + ' open');
          if (!vis(row.querySelector('.door-prow-toggle'))) out.bad.push(key + ' ' + k + ' no head');
          if (vis(document.querySelector('.door-add-plate[data-kalt="' + k + '"]'))) out.bad.push(key + ' ' + k + ' twice');
        }
        // Review fold P2: gluten free and the anaphylactic plate are never on the line; a plate named there seats nobody.
        const rest = hidden.filter((k) => FIX.includes(k) && !want.includes(k));
        const line = document.querySelector('#mc-kalt-add .door-not-needed');
        if (rest.some((k) => !(m.rows[k] && m.rows[k].would === 0))) out.bad.push(key + ' rest with residents');
        if (line && /Gluten free|Anaphylactic/.test(line.textContent)) out.bad.push(key + ' line names GF or anaphylactic');
        if (rest.length) {
          out.lines++;
          if (!line || !rest.every((k) => line.textContent.includes(DOOR_KITCHEN_ALT_LABELS[k]))) out.bad.push(key + ' line');
        } else if (line) out.bad.push(key + ' line with nothing');
        // The no processed food row says where the engine seats them on this meal (on a pork meal, the halal plate).
        if (want.includes('noProcessedAlt')) {
          const o = document.querySelector('.door-notmade-row[data-kalt="noProcessedAlt"] .door-prow-outcome').textContent;
          if (o.indexOf(doorWgwWhere(m.rows.noProcessedAlt.until)) < 0) out.bad.push(key + ' outcome ' + o);
          if (DOOR_LAST_ALT_FLAGS && DOOR_LAST_ALT_FLAGS.hasPork) { out.pork = (out.pork || 0) + 1; if (!/[Hh]alal/.test(o)) out.bad.push(key + ' pork outcome ' + o); }
        }
        if (document.querySelectorAll('.door-add-plate').length !== hidden.length) out.bad.push(key + ' buttons kept');
        const shownBtns = [...document.querySelectorAll('#mc-kalt-add .door-add-plate')].filter(vis).map((b) => b.getAttribute('data-kalt'));
        if (shownBtns.some((k) => FIX.includes(k))) out.bad.push(key + ' add buttons shown ' + shownBtns);
        if (hidden.filter((k) => !FIX.includes(k)).some((k) => !shownBtns.includes(k))) out.bad.push(key + ' GF or anaphylactic cannot be added');
        if (doorMenuDraftIsDirty()) out.dirty.push(key);
        const panel = document.getElementById('mc-menu-edit-panel');
        [...panel.querySelectorAll('#mc-kalt-add *')].forEach((e) => { const b = e.getBoundingClientRect(); if (b.width && b.right > window.innerWidth + 1) out.wide.push(key); });
        closeMenuEdit(true);
      }
      out.wide = [...new Set(out.wide)];
      return out;
    }, MEALS);
    if (r.missing) { check('1 at ' + width + ' px the not-made rows exist', false, 'no doorNotMadeAnswer'); break; }
    check('1 at ' + width + ' px a plate not made is a row exactly when residents would get it, the rest on one line (' + r.meals + ' meals, ' + r.rows + ' rows, ' + r.lines + ' lines)', r.bad.length === 0 && r.rows > 0 && r.lines > 0 && r.pork > 0, { bad: r.bad.slice(0, 6), pork: r.pork });
    check('1b at ' + width + ' px opening changes nothing and nothing runs past the edge', r.dirty.length === 0 && r.wide.length === 0, r);
    await q.close();
  }
  const p = await boot(1280);
  const t2 = await p.evaluate(() => {
    const out = {};
    openMenuEdit('1', 'MONDAY', 'dinner'); updateSlotSummary(); doorRenderAddPlate();
    out.rowsBefore = document.querySelectorAll('.door-notmade-row').length;
    doorToggleEveryBox(); doorRenderAddPlate();
    out.every = document.querySelectorAll('.door-notmade-row, .door-not-needed').length;
    doorToggleEveryBox(); closeMenuEdit(true);
    openMenuEdit('1', 'MONDAY', 'breakfast'); updateSlotSummary(); doorRenderAddPlate();
    out.bfRows = document.querySelectorAll('.door-notmade-row, .door-not-needed').length;   // re-pinned 2026-12-10 (b1b): breakfast draws not-made rows too
    const bf = document.querySelector('#mc-kalt-add .door-add-plates'); out.bfShown = !!(bf && bf.getClientRects().length);
    closeMenuEdit(true);
    const keep = REGISTRY_LIST.splice(0);
    openMenuEdit('1', 'MONDAY', 'dinner'); updateSlotSummary(); doorRenderAddPlate();
    out.noListRows = document.querySelectorAll('.door-notmade-row, .door-not-needed').length;
    const nl = document.querySelector('#mc-kalt-add .door-add-plates'); out.noListShown = !!(nl && nl.getClientRects().length) && /not available/.test(nl.textContent);
    closeMenuEdit(true); keep.forEach((x) => REGISTRY_LIST.push(x));
    return out;
  });
  check('2 Show all details draws no not-made row or line; breakfast draws them too (b1b); no resident list keeps the add buttons', t2.rowsBefore > 0 && t2.every === 0 && t2.bfRows > 0 && t2.noListRows === 0 && t2.noListShown, t2);
  const t3 = await p.evaluate(() => {
    const out = {};
    const FIX = ['diabeticAlt', 'blandAlt', 'noDairyAlt', 'noEggAlt', 'noProcessedAlt'];
    let meal = null;
    for (const w of ['1', '2', '3', '4']) { for (const d of ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']) { for (const per of ['lunch', 'dinner']) {
      openMenuEdit(w, d, per); updateSlotSummary(); doorRenderAddPlate();
      if (document.querySelector('.door-make-anyway') && document.querySelector('.door-notmade-row')) { meal = [w, d, per]; break; }
      closeMenuEdit(true);
    } if (meal) break; } if (meal) break; }
    if (!meal) return { err: 'no meal with both' };
    out.meal = meal.join('');
    document.querySelector('.door-make-anyway').click();
    const shown = [...document.querySelectorAll('#mc-kalt-add .door-add-plate')].filter((b) => b.getClientRects().length).map((b) => b.getAttribute('data-kalt'));
    const rows = [...document.querySelectorAll('.door-notmade-row')].map((e) => e.getAttribute('data-kalt'));
    out.shownNoNeeded = shown.length > 0 && shown.every((k) => !rows.includes(k));
    out.focus = document.activeElement && document.activeElement.classList.contains('door-add-plate');
    out.lineGone = !document.querySelector('.door-not-needed');
    const k = shown[0]; document.querySelector('.door-add-plate[data-kalt="' + k + '"]').click();
    out.added = document.querySelector('.mc-kalt-row[data-kalt="' + k + '"]').style.display === 'contents';
    closeMenuEdit(true);
    // 4: a making answer, against the add button.
    openMenuEdit(...meal); updateSlotSummary(); doorRenderAddPlate();
    const n = rows[0];
    const sig0 = doorMenuDraftSignature();
    const tog = document.getElementById('door-nm-toggle-' + n); tog.click();
    const nb = document.getElementById('door-nm-body-' + n);
    out.opened = !!nb.getClientRects().length && document.activeElement && document.activeElement.id === 'door-nm-toggle-' + n && document.getElementById('door-nm-toggle-' + n).getAttribute('aria-expanded') === 'true';
    nb.querySelector('.door-prow-answer[data-ans="notmade"]').click();
    out.notmadeNothing = doorMenuDraftSignature() === sig0 && document.querySelector('.mc-kalt-row[data-kalt="' + n + '"]').style.display === 'none';
    // Review fold P3: the not-made answer folds the row and the cursor goes to its head.
    out.folded = !document.getElementById('door-nm-body-' + n).getClientRects().length && document.activeElement && document.activeElement.id === 'door-nm-toggle-' + n;
    document.getElementById('door-nm-toggle-' + n).click();
    document.querySelector('#door-nm-body-' + n + ' .door-prow-answer[data-ans="typed"]').click();
    out.rowShown = document.querySelector('.mc-kalt-row[data-kalt="' + n + '"]').style.display === 'contents';
    out.focusInput = document.activeElement && document.activeElement.id === 'mc-kalt-' + n;
    out.rowGone = !document.querySelector('.door-notmade-row[data-kalt="' + n + '"]');
    const inp = document.getElementById('mc-kalt-' + n); inp.value = 'Gate plate'; inp.dispatchEvent(new Event('input', { bubbles: true }));
    const viaRow = doorMenuDraftSignature();
    closeMenuEdit(true);
    openMenuEdit(...meal); updateSlotSummary(); doorRenderAddPlate();
    doorAddPlateRow(n);
    const inp2 = document.getElementById('mc-kalt-' + n); inp2.value = 'Gate plate'; inp2.dispatchEvent(new Event('input', { bubbles: true }));
    out.same = doorMenuDraftSignature() === viaRow;
    closeMenuEdit(true);
    // house: the picker shows on the plate row
    openMenuEdit(...meal); updateSlotSummary(); doorRenderAddPlate();
    doorNotMadeAnswer(n, 'house');
    out.house = !!document.querySelector('#door-prow-q-' + n + ' .door-prow-house') && DOOR_PROW_OPEN.has(n);
    closeMenuEdit(true);
    // Review fold P2: the rows follow an edit. Spicy on a meal that is not spicy brings the bland row (No Spicy residents);
    // taking it off puts bland back on the Not needed line.
    for (const w of ['1', '2', '3', '4']) { let done = false; for (const d of ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']) {
      openMenuEdit(w, d, 'lunch'); updateSlotSummary(); doorRenderAddPlate();
      const cb = document.getElementById('mc-edit-flag-isSpicy');
      if (cb && !cb.checked && document.querySelector('.mc-kalt-row[data-kalt="blandAlt"]').style.display === 'none' && !document.querySelector('.door-notmade-row[data-kalt="blandAlt"]')) {
        cb.checked = true; cb.dispatchEvent(new Event('change', { bubbles: true })); updateSlotSummary();
        out.spicyRow = !!document.querySelector('.door-notmade-row[data-kalt="blandAlt"]');
        cb.checked = false; cb.dispatchEvent(new Event('change', { bubbles: true })); updateSlotSummary();
        out.spicyBack = !document.querySelector('.door-notmade-row[data-kalt="blandAlt"]');
        out.spicyMeal = w + d; done = true;
      }
      closeMenuEdit(true); if (done) break;
    } if (done) break; }
    return out;
  });
  check('3b the rows follow an edit: Spicy brings the bland row, and taking it off takes it away', t3.spicyRow && t3.spicyBack, t3);
  check('3 Make one anyway shows the add buttons of the plates not needed, and one adds its plate', t3.shownNoNeeded && t3.focus && t3.lineGone && t3.added, t3);
  check('4 a making answer adds the plate as its add button did; not made writes nothing; the head opens and folds', t3.opened && t3.notmadeNothing && t3.folded && t3.rowShown && t3.focusInput && t3.rowGone && t3.same && t3.house, t3);
  await p.close();
} finally { await browser.close(); }
check('5 no uncaught browser errors', errors.length === 0, errors.slice(0, 5));
const passed = results.filter((x) => x.pass).length;
console.log(passed + '/' + results.length + ' passed');
process.exit(passed === results.length ? 0 : 1);
