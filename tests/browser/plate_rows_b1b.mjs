// tests/browser/plate_rows_b1b.mjs — 2026-12-10. Breakfast rows, slice b1b: the plate rows at breakfast
// (docs/DOOR_MEAL_PANEL_BREAKFAST_ROWS_PLAN_2026-12-09.md section 5, B1 and B4; Jason, 2026-12-09: "Follow leans on all
// nine"). On screen only. On the frozen publication, made-up residents only:
//   1 at 2000, 820, 390 and 320 px, on every breakfast: the meal opens with nothing changed; every shown plate row has one
//     head (name, what they get, one chip); a row folds unless its chip is red; a chip counting warnings counts what the
//     collector holds for that row; the count on a head is the plating engine count; opening and folding every row
//     changes nothing; the draft signature, the Save snapshot and the warnings equal those with Show all details on;
//     nothing in a head runs past the screen edge;
//   2 an opened breakfast row keeps the breakfast controls (its words box; the soft row its type list and words); it offers
//     no house plate or changed answer, no house plate picker and no item card (re-pinned 2026-12-10, b2 asks the question);
//   3 a plate not made that the engine would seat residents on is a folded row whose answers are Something else and the
//     not-made one only (B4); the diabetic one says the regular plate, a green row; Something else adds the row with the
//     cursor in its box and writes nothing until words are typed; a house plate or changed answer does nothing;
//   review fold (2026-12-10): a made kitchen row counts what its sheet section seats; a named diabetic, no-dairy or
//     no-egg breakfast plate asks for an allergen check; typing words makes a change and clearing them takes it back;
//     with no resident list breakfast keeps the add buttons;
//   4 lunch keeps its not-made answers (A house plate, The regular plate, changed);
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
const TAGS = [['Regular'], ['Vegan'], ['Halal'], ['No Pork'], ['GF'], ['No Dairy'], ['No Eggs'], ['No Spicy'], ['Soft Meals'], ['Diabetic'], ['No Processed Food'], ['Halal', 'Soft Meals'], ['GF', 'No Dairy']];
const RES = TAGS.map((tags, i) => ({ room: 'B' + String(100 + i), tags, rawRestriction: tags.join(', '), section: '' }));
RES.push({ room: 'B900', tags: ['No Eggs'], rawRestriction: 'No Eggs', isAnaph: true, anaphTags: ['noEggs'] });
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
    REGISTRY_LIST.length = 0; res.forEach((r) => REGISTRY_LIST.push(r));
    anaphRooms = res.filter((r) => r.isAnaph).map((r) => r.room);
    showScreen('menu-config');
  }, RES);
  await p.waitForTimeout(300);
  return p;
}
const DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
const MEALS = []; for (const w of ['1', '2', '3', '4']) for (const d of DAYS) MEALS.push([w, d, 'breakfast']);
try {
  // ── 1 ──
  for (const width of [2000, 820, 390, 320]) {
    const q = await boot(width);
    const r = await q.evaluate((MEALS) => {
      const out = { dirty: [], shape: [], fold: [], count: [], engine: [], sheet: [], sheetN: 0, dirtyOpen: [], same: [], wide: [], rows: 0, red: 0, folded: 0, meals: 0 };
      const SEC = { gfAlt: 'gf', diabeticAlt: 'diabetic', noDairyAlt: 'no_dairy', noEggAlt: 'no_egg', blandAlt: 'bland', noProcessedAlt: 'no_processed' };
      const shownRow = (k) => { const b = document.getElementById('door-prow-body-' + k); if (!b) return false; for (let e = b; e && e.nodeType === 1; e = e.parentElement) { if (e.style && e.style.display === 'none') return false; } return true; };
      const vis = (el) => { for (let e = el; e && e.nodeType === 1; e = e.parentElement) { if (getComputedStyle(e).display === 'none') return false; if (e.tagName === 'DETAILS' && e !== el && !e.open) return false; } return true; };
      const look = (k) => {
        const had = DOOR_PROW_OPEN.has(k); DOOR_PROW_OPEN.add(k); doorProwRefresh();
        const body = document.getElementById('door-prow-body-' + k);
        const n = [...body.querySelectorAll('[data-door-warn]')].filter((e) => vis(e) && !e.getAttribute('data-quiet') && e.getAttribute('data-door-warn') !== 'alt-required').length;
        if (!had) DOOR_PROW_OPEN.delete(k); doorProwRefresh();
        return n;
      };
      const sig = () => JSON.stringify({ s: doorMenuDraftSignature(), snap: _buildSlotSnapshot(), w: doorPlateWarnings().other.map((w) => w.plate + ':' + w.kind).sort() });
      for (const [w, d, per] of MEALS) {
        const key = w + d.slice(0, 3);
        openMenuEdit(w, d, per); updateSlotSummary();
        out.meals++;
        if (doorMenuDraftIsDirty()) out.dirty.push(key);
        const before = sig();
        const m = DOOR_LAST_WGW;
        // review fold P3-3: a made kitchen row counts the residents its plating sheet section seats
        const pd = computePlatingData(per, w, d), secN = {};
        pd.sections.forEach((x) => { secN[x.rule.key] = (secN[x.rule.key] || 0) + x.residents.length; });
        doorProwKeys().forEach((k) => {
          if (!shownRow(k)) return;
          out.rows++;
          const head = document.querySelector('.door-prow-head[data-prow="' + k + '"]');
          const chips = head ? head.querySelectorAll('.door-prow-chip') : [];
          if (!head || chips.length !== 1 || !head.querySelector('.door-prow-name') || !head.querySelector('.door-prow-gets') || !head.querySelector('.door-prow-gets').textContent.trim()) { out.shape.push(key + ':' + k); return; }
          const chip = chips[0], lvl = chip.getAttribute('data-door-chip');
          const body = document.getElementById('door-prow-body-' + k);
          const btn = head.querySelector('.door-prow-toggle');
          if (lvl === 'red') { out.red++; if (body.hidden || btn.getAttribute('aria-expanded') !== 'true') out.fold.push(key + ':' + k + ':red folded'); }
          else { if (!body.hidden) out.fold.push(key + ':' + k + ':open'); else out.folded++; }
          if (lvl === 'green') out.count.push(key + ':' + k + ': green at breakfast');
          const mm = /^(\d+) to (look at|answer)$/.exec(chip.textContent.trim());
          if (mm && Number(mm[1]) !== look(k)) out.count.push(key + ':' + k + ':' + chip.textContent + ' vs ' + look(k));
          if (!mm && look(k) && lvl !== 'red') out.count.push(key + ':' + k + ': warnings but chip ' + chip.textContent);
          // the count is the engine count
          const cntEl = head.querySelector('.door-prow-count'), row = m && m.rows && m.rows[k];
          if (row && !(k === 'soft' && row.none)) {
            const n = row.made ? row.count : (typeof row.would === 'number' ? row.would : row.count);
            const want = n + (n === 1 ? ' resident' : ' residents');
            if (!cntEl || cntEl.textContent !== want) out.engine.push(key + ':' + k + ':' + (cntEl && cntEl.textContent) + ' vs ' + want);
          }
          const box = document.getElementById('mc-kalt-' + k);
          if (SEC[k] && box && box.value.trim() && cntEl) {
            out.sheetN++;
            const want2 = (secN[SEC[k]] || 0); const got = Number((cntEl.textContent.match(/^(\d+)/) || [])[1]);
            if (got !== want2) out.sheet.push(key + ':' + k + ':' + cntEl.textContent + ' vs sheet ' + want2);
          }
          if (lvl === 'grey' && ['diabeticAlt', 'noDairyAlt', 'noEggAlt'].indexOf(k) >= 0 && box && box.value.trim()) out.count.push(key + ':' + k + ': named, CONTAINS from the main, but grey');
          const vw = document.documentElement.clientWidth; const bb = head.getBoundingClientRect(); if (bb.width && bb.right > vw + 1) out.wide.push(key + ':' + k);
        });
        doorProwKeys().forEach((k) => { if (shownRow(k)) { doorProwToggle(k); doorProwToggle(k); } });
        if (doorMenuDraftIsDirty()) out.dirtyOpen.push(key);
        if (sig() !== before) out.same.push(key + ':toggle');
        doorApplyEveryBox(true); updateSlotSummary();
        const every = sig();
        doorApplyEveryBox(false); updateSlotSummary();
        if (every !== sig()) out.same.push(key + ':every');
        closeMenuEdit();
      }
      return out;
    }, MEALS);
    check('1a at ' + width + ' px every breakfast opens with nothing changed (' + r.meals + ')', r.dirty.length === 0 && r.meals === 28, r.dirty);
    check('1b at ' + width + ' px every shown breakfast plate row has one head: name, what they get, one chip (' + r.rows + ' rows)', r.shape.length === 0 && r.rows >= 56, r.shape);
    check('1c at ' + width + ' px a row folds unless its chip is red (' + r.red + ' red open, ' + r.folded + ' folded)', r.fold.length === 0 && r.folded > 20, r.fold);
    check('1d at ' + width + ' px a chip counts what the collector holds for its row, and none is green', r.count.length === 0, r.count);
    check('1e at ' + width + ' px the count on a head is the plating engine count', r.engine.length === 0, r.engine);
    check('1e2 at ' + width + ' px a made kitchen row counts what its plating sheet section seats (' + r.sheetN + ' rows)', r.sheet.length === 0 && r.sheetN > 20, r.sheet);
    check('1f at ' + width + ' px opening and folding every row changes nothing; Show all details changes nothing', r.dirtyOpen.length === 0 && r.same.length === 0, r);
    check('1g at ' + width + ' px nothing in a head runs past the screen edge', r.wide.length === 0, r.wide);
    await q.close();
  }
  // ── 2: the breakfast body keeps its controls, asks nothing yet ──
  const p = await boot(1280);
  const t2 = await p.evaluate(() => {
    const out = { bad: [], soft: 0, kitchen: 0 };
    const vis = (e) => !!(e && e.getClientRects().length);
    for (const w of ['1', '2', '3', '4']) for (const d of ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']) {
      openMenuEdit(w, d, 'breakfast'); updateSlotSummary();
      const key = w + d.slice(0, 3);
      doorProwKeys().forEach((k) => {
        const body = document.getElementById('door-prow-body-' + k);
        if (!body) return;
        const row = body.closest('.mc-kalt-row');
        if (row && row.style.display === 'none') return;
        DOOR_PROW_OPEN.add(k); doorProwRefresh();
        if (body.hidden) out.bad.push(key + ':' + k + ' did not open');
        // Re-pinned 2026-12-10 (b2): breakfast now asks What do they get?, with no house plate or changed answer (plate_rows_b2).
        if (body.querySelector('.door-prow-answer[data-ans="house"], .door-prow-answer[data-ans="changed"]')) out.bad.push(key + ':' + k + ' offers a house plate or changed answer');
        if (body.querySelector('.door-plate-pick, .door-alt-plate') || [...body.querySelectorAll('[id^="door-alt-plate-"]')].some((e) => e.children.length)) out.bad.push(key + ':' + k + ' house picker or item card');
        if (k === 'soft') {
          out.soft++;
          const none = ALT_MEALS_NONE || !ALT_MEALS.length;   // a breakfast storing no soft entry has no type list (as on main)
          if (!none && !vis(body.querySelector('.door-soft-kind-sel'))) out.bad.push(key + ':soft type list hidden');
          if (!none && !vis(body.querySelector('.door-soft-classic input'))) out.bad.push(key + ':soft words hidden');
        } else {
          out.kitchen++;
          if (!vis(document.getElementById('mc-kalt-' + k))) out.bad.push(key + ':' + k + ' words box hidden');
        }
        DOOR_PROW_OPEN.delete(k); doorProwRefresh();
      });
      if (doorMenuDraftIsDirty()) out.bad.push(key + ' dirty');
      closeMenuEdit();
    }
    return out;
  });
  check('2 an opened breakfast row keeps its words box (soft: type list and words), offers no house plate or changed answer, no house plate picker or item card (' + t2.soft + ' soft, ' + t2.kitchen + ' kitchen)', t2.bad.length === 0 && t2.soft >= 28 && t2.kitchen >= 28, t2.bad);
  // ── 3: plates not made at breakfast ──
  const t3 = await p.evaluate(() => {
    const out = { rows: 0, bad: [], diabetic: '', typed: null, refused: null };
    let target = null;
    for (const w of ['1', '2', '3', '4']) for (const d of ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']) {
      openMenuEdit(w, d, 'breakfast'); updateSlotSummary();
      const key = w + d.slice(0, 3);
      document.querySelectorAll('#mc-kalt-add .door-notmade-row').forEach((row) => {
        out.rows++;
        const k = row.getAttribute('data-kalt');
        const body = row.querySelector('.door-nm-body');
        if (!body || !body.hidden) out.bad.push(key + ':' + k + ' not folded');
        const ans = [...row.querySelectorAll('.door-prow-answer')].map((b) => b.getAttribute('data-ans')).sort().join(',');
        if (ans !== 'notmade,typed') out.bad.push(key + ':' + k + ' answers ' + ans);
        if (k === 'diabeticAlt') out.diabetic = row.textContent;
        if (!target && k === 'diabeticAlt') target = [w, d, k];
      });
      closeMenuEdit();
    }
    if (target) {
      openMenuEdit(target[0], target[1], 'breakfast'); updateSlotSummary();
      const k = target[2];
      out.refused = [doorNotMadeAnswer(k, 'house'), doorNotMadeAnswer(k, 'changed'), doorMenuDraftIsDirty(), (document.querySelector('.mc-kalt-row[data-kalt="' + k + '"]') || {}).style.display];
      doorNotMadeAnswer(k, 'typed');
      const box = document.getElementById('mc-kalt-' + k);
      const row = document.querySelector('.mc-kalt-row[data-kalt="' + k + '"]');
      out.typed = { shown: row && row.style.display !== 'none', focus: document.activeElement === box, value: box && box.value, dirty: doorMenuDraftIsDirty() };
      box.value = 'Toast and peanut butter'; box.dispatchEvent(new Event('input', { bubbles: true })); updateSlotSummary();
      out.typed.dirtyAfter = doorMenuDraftIsDirty();
      out.typed.chip = (document.querySelector('.door-prow-head[data-prow="' + k + '"] .door-prow-chip') || {}).textContent;
      box.value = ''; box.dispatchEvent(new Event('input', { bubbles: true })); updateSlotSummary();
      out.typed.dirtyCleared = doorMenuDraftIsDirty();
      closeMenuEdit();
    }
    return out;
  });
  check('3a a breakfast plate not made that the engine would seat residents on is a folded row; its answers are Something else and the not-made one (' + t3.rows + ' rows)', t3.rows > 0 && t3.bad.length === 0, t3.bad);
  check('3b the diabetic breakfast row says the regular plate, a green row', /regular plate, a green row/.test(t3.diabetic), t3.diabetic.slice(0, 300));
  check('3c at breakfast a house plate or changed answer does nothing', !!t3.refused && t3.refused[0] === false && t3.refused[1] === false && t3.refused[2] === false && t3.refused[3] === 'none', t3.refused);
  check('3d Something else adds the row with the cursor in its box and writes nothing until words are typed', !!t3.typed && t3.typed.shown && t3.typed.focus && t3.typed.value === '' && t3.typed.dirty === false && t3.typed.dirtyAfter === true && t3.typed.dirtyCleared === false, t3.typed);
  check('3e a named breakfast diabetic plate asks for an allergen check (its CONTAINS comes from the main meal), never grey', !!t3.typed && t3.typed.chip === 'Check allergens', t3.typed);
  // review fold P3-3: with no resident list breakfast keeps the add buttons and draws no not-made row
  const t3n = await p.evaluate(() => {
    const keep = REGISTRY_LIST.slice(); REGISTRY_LIST.length = 0;
    openMenuEdit('1', 'MONDAY', 'breakfast'); updateSlotSummary(); doorRenderAddPlate();
    const o = { rows: document.querySelectorAll('.door-notmade-row, .door-not-needed').length, add: !!(document.querySelector('#mc-kalt-add .door-add-plates') || {}).getClientRects && document.querySelector('#mc-kalt-add .door-add-plates').getClientRects().length > 0, heads: [...document.querySelectorAll('.door-prow-count')].map((e) => e.textContent) };
    closeMenuEdit(); keep.forEach((r) => REGISTRY_LIST.push(r));
    return o;
  });
  check('3f with no resident list breakfast draws no not-made row, keeps the add buttons, and every count says not available', t3n.rows === 0 && t3n.add && t3n.heads.length > 0 && t3n.heads.every((x) => x === 'counts not available'), t3n);
  // ── 4: lunch keeps its answers ──
  const t4 = await p.evaluate(() => {
    for (const w of ['1', '2', '3', '4']) for (const d of ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']) {
      openMenuEdit(w, d, 'lunch'); updateSlotSummary();
      const row = document.querySelector('#mc-kalt-add .door-notmade-row');
      const ans = row ? [...row.querySelectorAll('.door-prow-answer')].map((b) => b.getAttribute('data-ans')).sort().join(',') : null;
      closeMenuEdit();
      if (ans) return { key: w + d, ans };
    }
    return null;
  });
  check('4 lunch keeps its not-made answers (A house plate, The regular plate, changed)', !!t4 && t4.ans === 'changed,house,notmade,typed', t4);
  await p.close();
} finally {
  await browser.close();
}
check('5 no uncaught browser errors', errors.length === 0, errors);
const failed = results.filter((r) => !r.pass);
console.log('\n' + (results.length - failed.length) + '/' + results.length + ' passed');
process.exit(failed.length ? 1 : 0);
