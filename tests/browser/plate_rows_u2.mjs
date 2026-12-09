// tests/browser/plate_rows_u2.mjs — 2026-12-09. The one question, slice u2 of the plate rows line
// (docs/DOOR_MEAL_PANEL_PLATE_ROWS_PLAN_2026-12-09.md section 5; Jason, 2026-12-09: "Follow leans on all six"). On screen
// only: an open plate row asks "What do they get?" with four answers, each calling the writer the old control called.
// On the frozen publication, made-up residents only:
//   1 at 2000, 820, 390 and 320 px, on every published lunch and dinner: every shown plate row (not the anaphylactic
//     one, not a soft row holding two plates) has the question with its four answers, the current one pressed (none on a
//     soft plate needed and not named); the fourth answer says where they eat (No dairy: The vegan plate; gluten free:
//     Keep the house default, first); the old Stop and Start from controls are in the page and out of sight, and shown
//     with Show all details; opening every question changes nothing; nothing past the screen edge;
//   2 on every published meal, each answer leaves the meal as its old control does (the draft signature, the Save
//     snapshot, the alternative plates): the fourth answer as Stop making this plate / Use the house default / They can
//     eat the regular plate; The regular plate, changed as Start from the regular plate (soft); A house plate as the
//     old house plate list;
//   3 a soft row with two plates offers no question, so no answer can add a third plate (review P1-1);
//   4 Something else puts the cursor in the words box; The regular plate, changed on a kitchen row writes nothing until
//     an item changes and opens its items; the outcome line says so;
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
const RES = TAGS.map((tags, i) => ({ room: 'V' + String(100 + i), tags, rawRestriction: tags.join(', '), section: '' }));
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
  // ── 1 ──
  for (const width of [2000, 820, 390, 320]) {
    const q = await boot(width);
    const r = await q.evaluate((MEALS) => {
      if (typeof doorProwAnswer !== 'function') return { missing: true };
      const out = { dirty: [], shape: [], label: [], old: [], every: [], wide: [], asked: 0 };
      const shownRow = (k) => { const b = document.getElementById('door-prow-body-' + k); if (!b) return false; for (let e = b; e && e.nodeType === 1; e = e.parentElement) { if (e.style && e.style.display === 'none') return false; } return true; };
      for (const [w, d, per] of MEALS) {
        const key = w + d.slice(0, 3) + per[0];
        openMenuEdit(w, d, per); updateSlotSummary();
        doorProwKeys().forEach((k) => { if (shownRow(k)) DOOR_PROW_OPEN.add(k); });
        doorProwRefresh();
        if (doorMenuDraftIsDirty()) out.dirty.push(key);
        doorProwKeys().forEach((k) => {
          if (!shownRow(k)) return;
          const qn = document.getElementById('door-prow-q-' + k);
          const two = k === 'soft' && ALT_MEALS.length > 1;
          if (k === 'anaphAlt' || two) { if (qn && qn.textContent.trim()) out.shape.push(key + ':' + k + ' asks'); return; }
          out.asked++;
          const ans = qn ? [...qn.querySelectorAll('.door-prow-answer')] : [];
          if (ans.length !== 4 || !/What do they get\?/.test(qn.textContent)) { out.shape.push(key + ':' + k + ':' + ans.length); return; }
          const pressed = ans.filter((a) => a.getAttribute('aria-pressed') === 'true').map((a) => a.getAttribute('data-ans'));
          const want = doorProwCurrent(k);
          if (want === null ? pressed.length !== 0 : (pressed.length !== 1 || pressed[0] !== want)) out.shape.push(key + ':' + k + ' pressed ' + pressed + ' want ' + want);
          const nm = ans.find((a) => a.getAttribute('data-ans') === 'notmade');
          const wantNm = { noDairyAlt: 'The vegan plate', gfAlt: 'Keep the house default', noEggAlt: 'The house default', noProcessedAlt: 'The house default', soft: 'The plate their line gets, noted' }[k] || 'The regular plate, noted';
          if (!nm || nm.textContent !== wantNm) out.label.push(key + ':' + k + ':' + (nm && nm.textContent));
          if (k === 'gfAlt' && ans[0].getAttribute('data-ans') !== 'notmade') out.label.push(key + ':gf not first');
          const body = document.getElementById('door-prow-body-' + k);
          body.querySelectorAll('.door-wgw-stop, .door-soft-start, .door-soft-none-btn, .door-soft-add-btn').forEach((e) => { if (e.getClientRects().length) out.old.push(key + ':' + k + ':' + e.className); });
          const vw = document.documentElement.clientWidth; ans.forEach((a) => { const b = a.getBoundingClientRect(); if (b.width && b.right > vw + 1) out.wide.push(key + ':' + k); });
        });
        doorToggleEveryBox();
        doorProwKeys().forEach((k) => { const b = document.getElementById('door-prow-body-' + k); if (b && shownRow(k) && b.querySelector('.door-wgw-stop') && !b.querySelector('.door-wgw-stop').getClientRects().length) out.every.push(key + ':' + k); });
        doorToggleEveryBox();
        if (doorMenuDraftIsDirty()) out.dirty.push(key + ' after');
        closeMenuEdit(true);
      }
      return out;
    }, MEALS);
    if (r.missing) { check('1 at ' + width + ' px the question exists', false, 'no doorProwAnswer'); await q.close(); break; }
    check('1a at ' + width + ' px every published meal opens, and every question opens, with nothing changed', r.dirty.length === 0, r.dirty);
    check('1b at ' + width + ' px every asked row has four answers, the current one pressed (' + r.asked + ' rows)', r.shape.length === 0 && r.asked > 100, r.shape.slice(0, 8));
    check('1c at ' + width + ' px the fourth answer says where they eat; gluten free offers Keep the house default first', r.label.length === 0, r.label.slice(0, 8));
    check('1d at ' + width + ' px the old Stop and Start from controls are out of sight, and shown with Show all details', r.old.length === 0 && r.every.length === 0, r);
    check('1e at ' + width + ' px nothing in the question runs past the screen edge', r.wide.length === 0, r.wide);
    await q.close();
  }
  // ── 2: each answer leaves the meal as its old control does ──
  const p = await boot(2000);
  const t2 = await p.evaluate(async (MEALS) => {
    window.pressedNow = (k) => [...document.querySelectorAll('#door-prow-q-' + k + ' .door-prow-answer[aria-pressed="true"]')].map((b) => b.getAttribute('data-ans'));
    const state = () => JSON.stringify({ sig: doorMenuDraftSignature(), snap: _buildSlotSnapshot(), alt: ALT_MEALS.map((a) => [a.type, a.text]), none: ALT_MEALS_NONE, kalt: doorKitchenAltInputValues() });
    const shownRow = (k) => { const b = document.getElementById('door-prow-body-' + k); if (!b) return false; for (let e = b; e && e.nodeType === 1; e = e.parentElement) { if (e.style && e.style.display === 'none') return false; } return true; };
    const out = { tried: 0, same: 0, diff: [], pressed: [], again: [] };
    // Review fold: after each answer the pressed button is the current answer, and pressing it again writes nothing.
    const pressedNow = (k) => [...document.querySelectorAll('#door-prow-q-' + k + ' .door-prow-answer[aria-pressed="true"]')].map((b) => b.getAttribute('data-ans'));
    const both = async (key, w, d, per, k, label, viaNew, viaOld) => {
      openMenuEdit(w, d, per); updateSlotSummary(); await viaNew(); updateSlotSummary(); DOOR_PROW_OPEN.add(k); doorProwRefresh(); const a = state();
      const cur = doorProwCurrent(k), pr = pressedNow(k);
      if (cur !== null && (pr.length !== 1 || pr[0] !== cur)) out.pressed.push(key + ':' + k + ':' + label + ' pressed ' + pr + ' current ' + cur);
      if (cur && cur !== 'house' && cur !== 'typed') { await doorProwAnswer(k, cur); updateSlotSummary(); if (state() !== a) out.again.push(key + ':' + k + ':' + cur); }
      closeMenuEdit(true);
      openMenuEdit(w, d, per); updateSlotSummary(); await viaOld(); updateSlotSummary(); DOOR_PROW_OPEN.add(k); doorProwRefresh(); const b = state(); closeMenuEdit(true);
      out.tried++; if (a === b) out.same++; else out.diff.push(key + ':' + k + ':' + label);
    };
    for (const [w, d, per] of MEALS) {
      const key = w + d.slice(0, 3) + per[0];
      openMenuEdit(w, d, per); updateSlotSummary();
      const rows = doorProwKeys().filter((k) => shownRow(k) && k !== 'anaphAlt' && !(k === 'soft' && ALT_MEALS.length > 1));
      const cur = {}; rows.forEach((k) => { cur[k] = doorProwCurrent(k); });
      closeMenuEdit(true);
      for (const k of rows) {
        // The old controls by their buttons where they have one: Stop / Use the house default (the wgw line button), They
        // can eat the regular plate, Start from: The regular plate (the hidden controls still work when clicked).
        const clickOld = (sel, text) => { const b = [...document.querySelectorAll(sel)].find((x) => !text || x.textContent.trim() === text); if (b) b.click(); return !!b; };
        if (cur[k] !== 'notmade') await both(key, w, d, per, k, 'notmade', () => doorProwAnswer(k, 'notmade'),
          () => k === 'soft' ? clickOld('#mc-alt-meals .door-soft-none-btn') : clickOld('#door-wgw-line-' + k + ' .door-wgw-stop'));
        if (k === 'soft') await both(key, w, d, per, k, 'changed', () => doorProwAnswer(k, 'changed'), () => { if (ALT_MEALS_NONE) clickOld('#mc-alt-meals .door-soft-add-btn'); clickOld('#mc-alt-meals .door-soft-from-regular'); });
        // A house plate: the first one the old list offers, through both lists.
        const pickNew = () => { doorProwAnswer(k, 'house'); const sel = document.querySelector('#door-prow-q-' + k + ' .door-prow-house select'); const o = sel && [...sel.options].find((x) => x.value && !x.disabled); if (o) { sel.value = o.value; sel.dispatchEvent(new Event('change', { bubbles: true })); } return o && o.value; };
        let id = null;
        openMenuEdit(w, d, per); updateSlotSummary(); id = pickNew(); closeMenuEdit(true);
        // The soft row old visible house plate control was Start from: A ready plate (doorSoftStart ready, review fold).
        if (id) await both(key, w, d, per, k, 'house', pickNew, () => { if (k === 'soft') { if (ALT_MEALS_NONE) setAltMealsNone(false); doorSoftStart('ready', id); } else doorUsePlainPlate(k, id); });
      }
    }
    return out;
  }, MEALS);
  check('2 each answer leaves the meal as its old control does (' + t2.tried + ' tried on every published meal)', t2.diff.length === 0 && t2.tried > 100, t2.diff.slice(0, 10));
  check('2b after each answer the pressed button is the current answer, and pressing it again writes nothing', t2.pressed.length === 0 && t2.again.length === 0, { pressed: t2.pressed.slice(0, 6), again: t2.again.slice(0, 6) });
  // Review fold P1: a typed soft plate reads Something else; pressing The regular plate, changed asks before replacing it.
  const t2c = await p.evaluate(async () => {
    openMenuEdit('2', 'SUNDAY', 'dinner'); updateSlotSummary();
    await doorProwAnswer('soft', 'typed');
    document.getElementById('door-soft-type-input').value = 'Plain chicken, mashed potato';
    doorSoftStart('typed'); updateSlotSummary(); DOOR_PROW_OPEN.add('soft'); doorProwRefresh();
    const out = { cur: doorProwCurrent('soft'), pressed: window.pressedNow('soft'), text: doorProwPlateText('soft') };
    let asked = 0; const was = window.doorAsk; window.doorAsk = async () => { asked++; return false; };
    await doorProwAnswer('soft', 'changed'); window.doorAsk = was;
    out.asked = asked; out.after = doorProwPlateText('soft');
    closeMenuEdit(true);
    return out;
  });
  check('2c a typed soft plate reads Something else; The regular plate, changed asks first and Go back keeps the words', t2c.cur === 'typed' && t2c.pressed.join() === 'typed' && t2c.asked === 1 && t2c.after === t2c.text && /Plain chicken/.test(t2c.text), t2c);
  // ── 3: two soft plates offer no question ──
  const t3 = await p.evaluate(() => {
    openMenuEdit('2', 'FRIDAY', 'lunch'); updateSlotSummary();
    if (ALT_MEALS_NONE) setAltMealsNone(false);
    addAltMeal('plain'); updateSlotSummary();
    DOOR_PROW_OPEN.add('soft'); doorProwRefresh();
    const n = ALT_MEALS.length;
    const qn = document.getElementById('door-prow-q-soft');
    const out = { n, q: !!(qn && qn.textContent.trim()), answers: document.querySelectorAll('#mc-alt-meals .door-prow-answer').length };
    closeMenuEdit(true);
    return out;
  });
  check('3 a soft row with two plates offers no question, so nothing can add a third', t3.n === 2 && !t3.q && t3.answers === 0, t3);
  // ── 4 ──
  const t4 = await p.evaluate(() => {
    openMenuEdit('2', 'FRIDAY', 'lunch'); updateSlotSummary();
    doorProwAnswer('gfAlt', 'typed');
    const f = document.activeElement && document.activeElement.id;
    closeMenuEdit(true);
    openMenuEdit('4', 'SUNDAY', 'lunch'); updateSlotSummary();
    doorAddPlateRow('diabeticAlt'); updateSlotSummary();
    const before = JSON.stringify({ s: doorMenuDraftSignature(), k: doorKitchenAltInputValues() });
    doorProwAnswer('diabeticAlt', 'changed'); updateSlotSummary();
    const after = JSON.stringify({ s: doorMenuDraftSignature(), k: doorKitchenAltInputValues() });
    const card = document.querySelector('#door-alt-plate-diabeticAlt .door-alt-plate');
    const out = { f, same: before === after, open: !!card && !card.classList.contains('door-alt-folded'), line: (document.querySelector('#door-prow-q-diabeticAlt .door-prow-outcome') || {}).textContent };
    closeMenuEdit(true);
    return out;
  });
  check('4a Something else puts the cursor in the words box', t4.f === 'mc-kalt-gfAlt', t4);
  check('4b The regular plate, changed writes nothing until an item changes, opens its items, and says so', t4.same && t4.open && /Nothing is written until an item changes/.test(t4.line || ''), t4);
  await p.close();
} finally { await browser.close(); }
check('5 no uncaught browser errors', errors.length === 0, errors.slice(0, 5));
const failed = results.filter((x) => !x.pass).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
