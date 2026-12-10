// tests/browser/plate_rows_u1.mjs — 2026-12-09. Every plate one row, slice u1 of the plate rows line
// (docs/DOOR_MEAL_PANEL_PLATE_ROWS_PLAN_2026-12-09.md section 4; Jason, 2026-12-09: "Follow leans on all six"). On screen
// only: each plate under Regular, Vegan and Halal (soft or plain, and each kitchen plate) is a head (name, count, what
// they get, one chip) and a body that folds; the body stays in the page (rule R1).
// On the frozen publication, made-up residents only:
//   1 at 2000, 820, 390 and 320 px, on every published lunch and dinner: the meal opens with nothing changed; every shown
//     plate row has one head with its name, what they get and one chip; a row folds unless its chip is red; a folded
//     amber or red chip counts what the warning collector holds for that row; opening and folding every row changes
//     nothing; the draft signature, the Save snapshot and the warnings equal those with Show all details on; nothing in a
//     head runs past the screen edge. Breakfast draws rows too (re-pinned 2026-12-10, b1b).
//   2 the count on a head is the plating engine count; with no resident list it says counts are not available;
//   3 a soft plate that is needed and not named is red, open, cannot fold, and is the one element saying alt-required;
//   4 a named plate whose allergens are not known reads Check allergens, never Ready (review fold P2-7);
//   5 the head opens and closes on a click and on Enter; folding a row holding the cursor moves it to the head;
//     + Add a plate for opens the new row with the cursor in its box;
//   6 no uncaught browser errors.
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
const RES = TAGS.map((tags, i) => ({ room: 'U' + String(100 + i), tags, rawRestriction: tags.join(', '), section: '' }));
RES.push({ room: 'U900', tags: ['No Peanuts'], rawRestriction: 'No Peanuts', isAnaph: true, anaphTags: ['noPeanuts'] });
const browser = await chromium.launch();
async function boot(width, withResidents) {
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
    REGISTRY_LIST.length = 0; (res || []).forEach((r) => REGISTRY_LIST.push(r));
    anaphRooms = (res || []).filter((r) => r.isAnaph).map((r) => r.room);
    showScreen('menu-config');
  }, withResidents ? RES : null);
  await p.waitForTimeout(300);
  return p;
}
const DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
const MEALS = []; for (const w of ['1', '2', '3', '4']) for (const d of DAYS) for (const per of ['lunch', 'dinner']) MEALS.push([w, d, per]);
try {
  // ── 1 ──
  for (const width of [2000, 820, 390, 320]) {
    const q = await boot(width, true);
    const r = await q.evaluate((MEALS) => {
      if (typeof doorProwRefresh !== 'function') return { missing: true };
      const out = { dirty: [], shape: [], fold: [], count: [], dirtyOpen: [], same: [], wide: [], rows: 0, red: 0, folded: 0, bf: [] };
      const shownRow = (k) => { const b = document.getElementById('door-prow-body-' + k); if (!b) return false; for (let e = b; e && e.nodeType === 1; e = e.parentElement) { if (e.style && e.style.display === 'none') return false; } return true; };
      // Review fold P2-2: the count is read from the drawn, tagged warnings of the opened row, not from the chip own filter.
      const vis = (el) => { for (let e = el; e && e.nodeType === 1; e = e.parentElement) { if (getComputedStyle(e).display === 'none') return false; if (e.tagName === 'DETAILS' && e !== el && !e.open && !(el.closest('summary') && el.closest('summary').parentElement === e)) return false; } return true; };
      const look = (k) => {
        const had = DOOR_PROW_OPEN.has(k); DOOR_PROW_OPEN.add(k); doorProwRefresh();
        const body = document.getElementById('door-prow-body-' + k);
        const n = [...body.querySelectorAll('[data-door-warn]')].filter((e) => vis(e) && !e.getAttribute('data-quiet') && e.getAttribute('data-door-warn') !== 'alt-required').length;
        if (!had) DOOR_PROW_OPEN.delete(k); doorProwRefresh();
        return n;
      };
      const sig = () => JSON.stringify({ s: doorMenuDraftSignature(), snap: _buildSlotSnapshot(), w: doorPlateWarnings().other.map((w) => w.plate + ':' + w.kind).sort() });
      for (const [w, d, per] of MEALS) {
        const key = w + d.slice(0, 3) + per[0];
        openMenuEdit(w, d, per); updateSlotSummary();
        if (doorMenuDraftIsDirty()) out.dirty.push(key);
        const before = sig();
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
          const m = /^(\d+) to (look at|answer)$/.exec(chip.textContent.trim());
          if (m && Number(m[1]) !== look(k)) out.count.push(key + ':' + k + ':' + chip.textContent + ' vs ' + look(k));
          if ((lvl === 'red' || lvl === 'amber') && !m && !/sheet|House default|Check allergens/.test(chip.textContent)) out.count.push(key + ':' + k + ':' + chip.textContent);
          if (!m && look(k) && lvl !== 'red') out.count.push(key + ':' + k + ': warnings but chip ' + chip.textContent);
          const vw = document.documentElement.clientWidth; const bb = head.getBoundingClientRect(); if (bb.width && bb.right > vw + 1) out.wide.push(key + ':' + k);
        });
        doorProwKeys().forEach((k) => { if (shownRow(k)) { doorProwToggle(k); doorProwToggle(k); } });
        if (doorMenuDraftIsDirty()) out.dirtyOpen.push(key);
        if (sig() !== before) out.same.push(key + ':toggle');
        doorApplyEveryBox(true); updateSlotSummary();
        const every = JSON.stringify({ s: doorMenuDraftSignature(), snap: _buildSlotSnapshot() });
        doorApplyEveryBox(false); updateSlotSummary();
        const after = JSON.stringify({ s: doorMenuDraftSignature(), snap: _buildSlotSnapshot() });
        if (every !== after) out.same.push(key + ':every');
        closeMenuEdit();
      }
      // Re-pinned 2026-12-10 (breakfast rows b1b, B1): breakfast draws rows too; plate_rows_b1b checks them.
      for (const w of ['1', '3']) for (const d of ['MONDAY', 'FRIDAY']) { openMenuEdit(w, d, 'breakfast'); updateSlotSummary(); if (!document.querySelectorAll('.door-prow-head').length) out.bf.push(w + d); closeMenuEdit(); }
      return out;
    }, MEALS);
    if (r.missing) { check('1 at ' + width + ' px the plate rows exist', false, 'no doorProwRefresh'); await q.close(); break; }
    check('1a at ' + width + ' px every published lunch and dinner opens with nothing changed', r.dirty.length === 0, r.dirty);
    check('1b at ' + width + ' px every shown plate row has one head: name, what they get, one chip (' + r.rows + ' rows)', r.shape.length === 0 && r.rows > 100, r.shape);
    check('1c at ' + width + ' px a row folds unless its chip is red (' + r.red + ' red open, ' + r.folded + ' folded)', r.fold.length === 0 && r.folded > 50, r.fold);
    check('1d at ' + width + ' px a chip counts what the collector holds for its row', r.count.length === 0, r.count);
    check('1e at ' + width + ' px opening and folding every row changes nothing', r.dirtyOpen.length === 0 && r.same.length === 0, r);
    check('1f at ' + width + ' px nothing in a head runs past the screen edge', r.wide.length === 0, r.wide);
    check('1g at ' + width + ' px breakfast draws plate rows too (b1b)', r.bf.length === 0, r.bf);
    await q.close();
  }
  // ── 2: the count is the engine count; no list says so ──
  const p = await boot(2000, true);
  const t2 = await p.evaluate(() => {
    const bad = []; let n = 0;
    for (const [w, d, per] of [['2', 'FRIDAY', 'lunch'], ['1', 'MONDAY', 'lunch'], ['4', 'MONDAY', 'lunch'], ['1', 'SUNDAY', 'lunch']]) {
      openMenuEdit(w, d, per); updateSlotSummary();
      Object.keys(DOOR_KITCHEN_ALT_LABELS).forEach((k) => {
        const head = document.querySelector('.door-prow-head[data-prow="' + k + '"]');
        if (!head || !head.getClientRects().length) return;
        const r = DOOR_LAST_WGW.rows[k]; const want = r.made ? r.count : r.would;
        const got = (head.querySelector('.door-prow-count') || {}).textContent || '';
        n++;
        if (got !== want + (want === 1 ? ' resident' : ' residents')) bad.push(w + d + per + ':' + k + ':' + got + ' vs ' + want);
      });
      closeMenuEdit();
    }
    REGISTRY_LIST.length = 0; openMenuEdit('2', 'FRIDAY', 'lunch'); updateSlotSummary();
    const nl = [...document.querySelectorAll('.door-prow-head .door-prow-count')].filter((e) => e.getClientRects().length).map((e) => e.textContent);
    closeMenuEdit();
    return { bad, n, nl };
  });
  check('2a the count on a head is the plating engine count (' + t2.n + ' rows)', t2.bad.length === 0 && t2.n >= 5, t2);
  check('2b with no resident list every head says counts are not available', t2.nl.length > 2 && t2.nl.every((x) => x === 'counts not available'), t2.nl);
  await p.close();
  // ── 3, 4, 5 ──
  const s = await boot(1280, true);
  const t3 = await s.evaluate(() => {
    // Re-pinned 2026-12-09 (breakfast rows b1a, plan B3): Wk1 TUE dinner is a pork meal, whose soft residents eat the
    // halal plate when no soft plate is named, so nothing is asked there; Wk2 THU lunch is not pork and names none.
    openMenuEdit('2', 'THURSDAY', 'lunch'); updateSlotSummary();
    const chip = document.querySelector('.door-prow-head[data-prow="soft"] .door-prow-chip');
    const body = document.getElementById('door-prow-body-soft');
    if (!body || typeof doorProwToggle !== 'function') return { missing: true };
    const out = { chip: chip && chip.textContent, lvl: chip && chip.getAttribute('data-door-chip'), open: !body.hidden };
    doorProwToggle('soft');
    out.afterToggle = !body.hidden;
    out.tags = document.querySelectorAll('#mc-alt-meals [data-door-warn="alt-required"]').length;
    out.collected = doorPlateWarnings().other.filter((w) => w.kind === 'alt-required').length;
    closeMenuEdit();
    openMenuEdit('3', 'THURSDAY', 'lunch'); updateSlotSummary();
    out.unknown = (document.querySelector('.door-prow-head[data-prow="soft"] .door-prow-chip') || {}).textContent;
    out.unknownLine = /Allergens to check/.test(document.getElementById('mc-alt-meals').textContent);
    closeMenuEdit();
    return out;
  });
  check('3a a soft plate needed and not named reads red and opens by itself', t3.lvl === 'red' && t3.open && /Needs a plate/.test(t3.chip || ''), t3);
  check('3b it cannot fold while red', t3.afterToggle === true, t3);
  check('3c it is the one element saying alt-required, and the collector counts it once', t3.tags === 1 && t3.collected === 1, t3);
  check('4 a named plate whose allergens are not known reads Check allergens, never Ready', t3.unknown === 'Check allergens' && t3.unknownLine, t3);
  // 7 review fold (P2-1, P2-2): a contained room with the anaphylactic meal not named turns that row red and open, with
  // Show all details off and on (the row the switch showed becomes a real row), and it cannot fold.
  const t7 = await s.evaluate(() => {
    const out = {};
    for (const every of [false, true]) {
      if (doorEveryBoxOn() !== every) doorToggleEveryBox();
      openMenuEdit('1', 'TUESDAY', 'lunch'); updateSlotSummary();
      const cb = document.getElementById('mc-edit-flag-hasPeanuts');
      if (!cb) return { noBox: true };
      cb.checked = true; cb.dispatchEvent(new Event('change', { bubbles: true })); updateSlotSummary();
      const chip = document.querySelector('.door-prow-head[data-prow="anaphAlt"] .door-prow-chip');
      const body = document.getElementById('door-prow-body-anaphAlt');
      doorProwToggle('anaphAlt');
      out[every ? 'every' : 'plain'] = { chip: chip && chip.textContent, lvl: chip && chip.getAttribute('data-door-chip'), open: body && !body.hidden, counted: doorPlateWarnings().other.some((w) => w.kind === 'anaph-missing') };
      _doorMenuDraftBaseline = null; closeMenuEdit(true);
    }
    if (doorEveryBoxOn()) doorToggleEveryBox();
    return out;
  });
  check('7 the anaphylactic meal not named with a room contained: red, open, cannot fold, counted (Show all details off and on)',
    !t7.noBox && ['plain', 'every'].every((k) => t7[k] && t7[k].lvl === 'red' && /Not named/.test(t7[k].chip) && t7[k].open && t7[k].counted), t7);
  // 5: the head by click and by Enter; focus; + Add a plate for
  if (t3.missing) { check('5 the plate row heads exist', false); await s.close(); throw new Error('no plate rows'); }
  await s.evaluate(() => { openMenuEdit('2', 'FRIDAY', 'lunch'); updateSlotSummary(); });
  const tog = s.locator('#door-prow-toggle-diabeticAlt');
  const bodyOpen = () => s.evaluate(() => !document.getElementById('door-prow-body-diabeticAlt').hidden);
  const o0 = await bodyOpen();
  await tog.click(); const o1 = await bodyOpen();
  await s.evaluate(() => document.getElementById('mc-kalt-diabeticAlt').focus());
  await s.evaluate(() => doorProwToggle('diabeticAlt'));
  const o2 = await bodyOpen();
  const f2 = await s.evaluate(() => document.activeElement && document.activeElement.id);
  await s.keyboard.press('Enter'); const o3 = await bodyOpen();
  check('5a the head opens on a click, folds holding the cursor and moves it to the head, opens on Enter', o0 === false && o1 === true && o2 === false && f2 === 'door-prow-toggle-diabeticAlt' && o3 === true, { o0, o1, o2, f2, o3 });
  const t5 = await s.evaluate(() => {
    const b = document.querySelector('.door-add-plate'); if (!b) return { none: true };
    const k = b.getAttribute('data-kalt'); b.click();
    return { k, open: !document.getElementById('door-prow-body-' + k).hidden, focus: document.activeElement && document.activeElement.id };
  });
  check('5b + Add a plate for opens the new row with the cursor in its box', !t5.none && t5.open && t5.focus === 'mc-kalt-' + t5.k, t5);
  await s.close();
} catch (e) { if (!/no plate rows/.test(e.message)) throw e; } finally { await browser.close(); }
check('6 no uncaught browser errors', errors.length === 0, errors.slice(0, 5));
const failed = results.filter((x) => !x.pass).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
