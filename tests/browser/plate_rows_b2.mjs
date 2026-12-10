// tests/browser/plate_rows_b2.mjs — 2026-12-10. Breakfast rows, slice b2: the question at breakfast
// (docs/DOOR_MEAL_PANEL_BREAKFAST_ROWS_PLAN_2026-12-09.md section 5, B4 and B5; Jason, 2026-12-09: "Follow leans on all
// nine"). On screen only. On the frozen publication, made-up residents only:
//   1 at 2000, 390 and 320 px, on every breakfast: every shown plate row but the anaphylactic one asks "What do they
//     get?"; the soft row answers A ready plate, Something else and the not-made one; gluten free only Something else (no
//     breakfast house plate); the other rows Something else and the not-made one; never A house plate or The regular
//     plate, changed; the current answer pressed; the old Stop, They can eat the regular plate and quick picks out of
//     sight, shown with Show all details; opening every question changes nothing; nothing past the screen edge;
//   2 on every breakfast each answer leaves the meal as its old control does: the not-made answer as the old Stop / They
//     can eat the regular plate; a ready plate as the old quick pick of the same plate;
//   3 the ready list holds only the six breakfast plates, each saying what it holds at least; a plate a resident on the
//     row cannot eat is disabled and refused, the others offered;
//   4 a ready plate writes its words only, no ticks, so its chip is not green; Something else on a breakfast storing no
//     soft entry puts the cursor in a words box and writes nothing until words are typed; gluten free Something else puts
//     the cursor in its box; the gluten-free not-made answer does nothing;
//   review fold (2026-12-10): the old quick pick and typed words are refused or held too (red warning, Save holds); the
//     fit line names who to check the labels for; an anaphylactic resident is refused; a pick drops the old plate ticks;
//   5 lunch keeps its four answers;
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
const TAGS = [['Regular'], ['Vegan'], ['Halal'], ['No Pork'], ['GF'], ['No Dairy'], ['No Eggs'], ['No Spicy'], ['Soft Meals'], ['Diabetic'], ['No Processed Food'], ['Halal', 'Soft Meals'], ['Soft Meals', 'No Eggs'], ['GF', 'No Dairy']];
const RES = TAGS.map((tags, i) => ({ room: 'C' + String(100 + i), tags, rawRestriction: tags.join(', '), section: '' }));
RES.push({ room: 'C900', tags: ['Soft Meals'], rawRestriction: 'Soft Meals', section: '', isAnaph: true, anaphTags: ['noEggs'] });   // review fold P3-1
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
    anaphRooms = ['C900'];
    showScreen('menu-config');
  }, RES);
  await p.waitForTimeout(300);
  return p;
}
const DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
const MEALS = []; for (const w of ['1', '2', '3', '4']) for (const d of DAYS) MEALS.push([w, d, 'breakfast']);
try {
  // ── 1 ──
  for (const width of [2000, 390, 320]) {
    const q = await boot(width);
    const r = await q.evaluate((MEALS) => {
      const out = { dirty: [], shape: [], old: [], every: [], wide: [], asked: 0, meals: 0 };
      const shownRow = (k) => { const b = document.getElementById('door-prow-body-' + k); if (!b) return false; for (let e = b; e && e.nodeType === 1; e = e.parentElement) { if (e.style && e.style.display === 'none') return false; } return true; };
      const vis = (e) => !!(e && e.getClientRects().length);
      for (const [w, d, per] of MEALS) {
        const key = w + d.slice(0, 3);
        openMenuEdit(w, d, per); updateSlotSummary(); out.meals++;
        doorProwKeys().forEach((k) => { if (shownRow(k)) DOOR_PROW_OPEN.add(k); }); doorProwRefresh();
        doorProwKeys().forEach((k) => {
          if (!shownRow(k) || k === 'anaphAlt' || (k === 'soft' && ALT_MEALS.length > 1)) return;
          const qel = document.getElementById('door-prow-q-' + k);
          const ans = qel ? [...qel.querySelectorAll('.door-prow-answer')].map((b) => b.getAttribute('data-ans')) : [];
          const want = k === 'soft' ? 'ready,typed,notmade' : k === 'gfAlt' ? 'typed' : 'typed,notmade';
          out.asked++;
          if (ans.join() !== want) { out.shape.push(key + ':' + k + ':' + ans.join()); return; }
          const pr = [...qel.querySelectorAll('.door-prow-answer[aria-pressed="true"]')].map((b) => b.getAttribute('data-ans'));
          const cur = doorProwCurrent(k);
          if (cur !== null && (pr.length !== 1 || pr[0] !== cur)) out.shape.push(key + ':' + k + ': pressed ' + pr + ' current ' + cur);
          const vw = document.documentElement.clientWidth;
          qel.querySelectorAll('.door-prow-answer').forEach((b) => { const bb = b.getBoundingClientRect(); if (bb.width && bb.right > vw + 1) out.wide.push(key + ':' + k); });
        });
        const olds = [...document.querySelectorAll('#mc-alt-meals .door-soft-none-btn, #mc-alt-meals .door-soft-qp, [id^="door-wgw-line-"] .door-wgw-stop')];
        olds.forEach((b) => { const body = b.closest('.door-prow-body'); if (body && !body.hidden && vis(b)) out.old.push(key + ':' + (b.className || '').split(' ').pop()); });
        if (doorMenuDraftIsDirty()) out.dirty.push(key);
        if (!doorEveryBoxOn()) doorToggleEveryBox(); updateSlotSummary(); doorProwRefresh();
        const shownOld = [...document.querySelectorAll('#mc-alt-meals .door-soft-qp, #mc-alt-meals .door-soft-none-btn')].filter(vis).length;
        const hasOld = document.querySelectorAll('#mc-alt-meals .door-soft-qp, #mc-alt-meals .door-soft-none-btn').length;
        if (hasOld && !shownOld) out.every.push(key);
        if (doorEveryBoxOn()) doorToggleEveryBox(); updateSlotSummary();
        if (doorMenuDraftIsDirty()) out.dirty.push(key + ':every');
        closeMenuEdit(true);
      }
      return out;
    }, MEALS);
    check('1a at ' + width + ' px every breakfast opens, and every question opens, with nothing changed (' + r.meals + ')', r.dirty.length === 0 && r.meals === 28, r.dirty);
    check('1b at ' + width + ' px every asked breakfast row offers its breakfast answers, the current one pressed (' + r.asked + ' rows)', r.shape.length === 0 && r.asked >= 56, r.shape.slice(0, 8));
    check('1c at ' + width + ' px the old Stop, They can eat the regular plate and quick picks are out of sight, shown with Show all details', r.old.length === 0 && r.every.length === 0, r);
    check('1d at ' + width + ' px nothing in the question runs past the screen edge', r.wide.length === 0, r.wide);
    await q.close();
  }
  // ── 2: each answer leaves the meal as its old control does ──
  const p = await boot(2000);
  const t2 = await p.evaluate(async (MEALS) => {
    if (typeof doorBreakfastReadyRoster !== 'function') return { tried: 0, diff: ['no breakfast ready list'] };
    const state = () => JSON.stringify({ sig: doorMenuDraftSignature(), snap: _buildSlotSnapshot(), alt: ALT_MEALS.map((a) => [a.type, a.text, a.flags]), none: ALT_MEALS_NONE, kalt: doorKitchenAltInputValues() });
    const shownRow = (k) => { const b = document.getElementById('door-prow-body-' + k); if (!b) return false; for (let e = b; e && e.nodeType === 1; e = e.parentElement) { if (e.style && e.style.display === 'none') return false; } return true; };
    const out = { tried: 0, diff: [] };
    const both = async (key, w, d, k, label, viaNew, viaOld) => {
      openMenuEdit(w, d, 'breakfast'); updateSlotSummary(); await viaNew(); updateSlotSummary(); const a = state(); closeMenuEdit(true);
      openMenuEdit(w, d, 'breakfast'); updateSlotSummary(); await viaOld(); updateSlotSummary(); const b = state(); closeMenuEdit(true);
      out.tried++; if (a !== b) out.diff.push(key + ':' + k + ':' + label);
    };
    const clickOld = (sel, text) => { const b = [...document.querySelectorAll(sel)].find((x) => !text || x.textContent.trim() === text); if (b) b.click(); return !!b; };
    for (const [w, d] of MEALS) {
      const key = w + d.slice(0, 3);
      openMenuEdit(w, d, 'breakfast'); updateSlotSummary();
      const rows = doorProwKeys().filter((k) => shownRow(k) && k !== 'anaphAlt' && k !== 'gfAlt' && !(k === 'soft' && ALT_MEALS.length > 1));
      const cur = {}; rows.forEach((k) => { cur[k] = doorProwCurrent(k); });
      const roster = doorBreakfastReadyRoster(), ok = roster.find((x) => !(x.fit && x.fit.refused) && x.text !== (ALT_MEALS[doorProwSoftTarget()] || {}).text);
      closeMenuEdit(true);
      for (const k of rows) {
        if (cur[k] !== 'notmade') await both(key, w, d, k, 'notmade', () => doorProwAnswer(k, 'notmade'),
          () => k === 'soft' ? clickOld('#mc-alt-meals .door-soft-none-btn') : clickOld('#door-wgw-line-' + k + ' .door-wgw-stop'));
        if (k === 'soft' && ok) await both(key, w, d, k, 'ready', () => { doorProwAnswer('soft', 'ready'); const sel = document.querySelector('#door-prow-q-soft .door-prow-house select'); sel.value = ok.id; sel.dispatchEvent(new Event('change', { bubbles: true })); },
          () => { if (ALT_MEALS_NONE) setAltMealsNone(false); clickOld('#mc-alt-meals .door-soft-qp', ok.text); });
      }
    }
    return out;
  }, MEALS);
  check('2 on every breakfast each answer leaves the meal as its old control does (' + t2.tried + ' tried)', t2.diff.length === 0 && t2.tried >= 40, t2.diff.slice(0, 10));
  // ── 3: the ready list ──
  const t3 = await p.evaluate(() => {
    if (typeof doorBreakfastReadyRoster !== 'function') return null;
    for (const w of ['1', '2', '3', '4']) for (const d of ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']) {
      openMenuEdit(w, d, 'breakfast'); updateSlotSummary();
      const seated = doorPlateRowResidents(doorProwSoftTarget()) || [];
      if (!seated.some((r) => r.room === 'C112') || ALT_MEALS.length > 1) { closeMenuEdit(true); continue; }
      DOOR_PROW_OPEN.add('soft'); doorProwAnswer('soft', 'ready');
      const sel = document.querySelector('#door-prow-q-soft .door-prow-house select');
      const opts = sel ? [...sel.options].filter((o) => o.value).map((o) => ({ id: o.value, text: o.textContent, off: o.disabled })) : [];
      const egg = opts.find((o) => /^Soft Egg & Toast/.test(o.text));
      const before = JSON.stringify(ALT_MEALS);
      const refused = egg ? doorBreakfastReadyPick(egg.id) : null;
      const same = JSON.stringify(ALT_MEALS) === before;
      const out = { key: w + d, opts, refused, same, plates: DOOR_BREAKFAST_READY_PLATES.slice(), anaphSeated: seated.some((r) => r.room === 'C900') };
      // review fold P2-1: the old quick pick (shown with Show all details) refuses it too
      if (!doorEveryBoxOn()) doorToggleEveryBox(); updateSlotSummary();
      const qp = [...document.querySelectorAll('#mc-alt-meals .door-soft-qp')].find((b) => b.textContent.trim() === 'Soft Egg & Toast');
      const was = JSON.stringify(ALT_MEALS);
      if (qp) qp.click();
      out.qp = { shown: !!(qp && qp.getClientRects().length), same: JSON.stringify(ALT_MEALS) === was };
      if (doorEveryBoxOn()) doorToggleEveryBox();
      // typed words: a red warning in the row, its chip red, and Save holds
      DOOR_PROW_OPEN.add('soft'); doorProwRefresh();
      const inp = document.querySelector('#mc-alt-meals .door-soft-classic input');
      updateAltMealText(doorProwSoftTarget(), 'Scrambled eggs and toast'); updateSlotSummary(); doorProwRefresh();   // the words box commit (its onblur)
      out.typed = { warn: [...document.querySelectorAll('#door-alt-feedback-' + doorProwSoftTarget() + ' [data-door-warn="room-conflict"]')].map((e) => e.textContent),
        chip: (document.querySelector('.door-prow-head[data-prow="soft"] .door-prow-chip') || {}).textContent,
        collected: doorPlateWarnings().other.filter((x) => x.kind === 'room-conflict').length };
      const flags = {}; FLAG_DEFS.forEach((f) => { const cb = document.getElementById('mc-flag-' + f.key); if (cb && cb.checked) flags[f.key] = true; });
      out.typed.save = doorCheckNewPlainChoices(DOOR_LAST_ALT_FLAGS || flags);
      out.typed.issue = (document.getElementById('door-alt-save-issue') || {}).textContent;
      closeMenuEdit(true);
      return out;
    }
    return null;
  });
  const egg = (t3 && t3.opts.filter((o) => /Egg/.test(o.text.split(' · ')[0]))) || [];
  check('3a the ready list holds only the six breakfast plates, each saying what it holds', !!t3 && t3.opts.length === 6 && t3.opts.every((o, i) => o.text.startsWith(t3.plates[i] + ' · ')) && !!t3.opts.find((o) => /^Soft Egg/.test(o.text)) && /holds at least Eggs?, Gluten|holds at least Gluten, Eggs?/i.test(t3.opts.find((o) => /^Soft Egg/.test(o.text)).text), t3);
  check('3c the old quick pick, shown with Show all details, refuses it too; typed words naming eggs read red in the row, turn its chip red and Save holds them', !!t3 && t3.qp.shown && t3.qp.same && t3.typed.warn.some((x) => /C112/.test(x)) && /look at/.test(t3.typed.chip || '') && t3.typed.collected > 0 && t3.typed.save === false && /Not saved/.test(t3.typed.issue || ''), t3 && { qp: t3.qp, typed: t3.typed });
  check('3d the fit line never reads as checked: it names the seated residents whose restrictions the words cannot rule out', !!t3 && t3.opts.filter((o) => !o.off).every((o) => /check its labels for room C112 \(No Eggs\)/.test(o.text)), t3 && t3.opts.map((o) => o.text));
  check('3e an anaphylactic resident seated on the row is refused a plate whose words name their allergen', !!t3 && (!t3.anaphSeated || egg.every((o) => /C900/.test(o.text))), t3 && { seated: t3.anaphSeated, egg });
  check('3b a plate a resident on the row cannot eat is disabled and refused (No Eggs); the others are offered', !!t3 && egg.length === 3 && egg.every((o) => o.off && /not for room C112/.test(o.text)) && t3.refused === false && t3.same && t3.opts.filter((o) => !o.off).length === 3, t3);
  // ── 4 ──
  const t4 = await p.evaluate(() => {
    const out = { gf: {} };
    if (typeof doorBreakfastReadyRoster !== 'function') return out;
    // a ready plate writes words only
    for (const w of ['1', '3']) for (const d of ['SUNDAY', 'WEDNESDAY', 'SATURDAY']) {
      if (out.ready) break;
      openMenuEdit(w, d, 'breakfast'); updateSlotSummary();
      if (ALT_MEALS.length > 1) { closeMenuEdit(true); continue; }
      if (ALT_MEALS[doorProwSoftTarget()]) ALT_MEALS[doorProwSoftTarget()].flags = { hasDairy: true };   // review fold P3-3: the old plate ticks go
      const r = doorBreakfastReadyRoster().find((x) => x.text === 'Rice Porridge');
      const ok = doorBreakfastReadyPick(r.id); updateSlotSummary(); doorProwRefresh();
      const chip = document.querySelector('.door-prow-head[data-prow="soft"] .door-prow-chip');
      out.ready = { key: w + d, ok, text: (ALT_MEALS[doorProwSoftTarget()] || {}).text, ticks: ALT_MEALS.some((a) => Object.keys(a.flags || {}).some((f) => a.flags[f])), chip: chip && chip.getAttribute('data-door-chip'), dirty: doorMenuDraftIsDirty(), cur: doorProwCurrent('soft') };
      closeMenuEdit(true);
    }
    // Something else on a breakfast storing no soft entry
    for (const w of ['1', '2', '3', '4']) for (const d of ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']) {
      if (out.typed) break;
      openMenuEdit(w, d, 'breakfast'); updateSlotSummary();
      if (ALT_MEALS.length || ALT_MEALS_NONE) { closeMenuEdit(true); continue; }
      DOOR_PROW_OPEN.add('soft'); doorProwRefresh();
      const writes = () => JSON.stringify({ alts: buildAltMeals(), none: ALT_MEALS_NONE, snap: _buildSlotSnapshot() });
      const w0 = writes();
      doorProwAnswer('soft', 'typed');
      const a = document.activeElement;
      out.typed = { key: w + d, input: !!(a && a.closest && a.closest('#mc-alt-meals .door-soft-classic')), writes: writes() !== w0 };
      a.value = 'Oatmeal'; a.blur(); updateSlotSummary();
      out.typed.after = writes() !== w0;
      closeMenuEdit(true);
    }
    // gluten free
    openMenuEdit('1', 'MONDAY', 'breakfast'); updateSlotSummary();
    const gfWas = document.getElementById('mc-kalt-gfAlt').value;
    out.gf = { notmade: doorProwAnswer('gfAlt', 'notmade'), same: document.getElementById('mc-kalt-gfAlt').value === gfWas };
    doorProwAnswer('gfAlt', 'typed'); out.gf.focus = document.activeElement && document.activeElement.id;
    out.gf.dirty = doorMenuDraftIsDirty(); document.activeElement.blur();
    closeMenuEdit(true);
    return out;
  });
  check('4a a ready plate writes its words only, no ticks, and its chip is not green', !!t4.ready && t4.ready.ok && t4.ready.text === 'Rice Porridge' && !t4.ready.ticks && t4.ready.chip !== 'green' && t4.ready.cur === 'ready', t4.ready);
  check('4b Something else on a breakfast storing no soft entry puts the cursor in a words box and writes nothing until words are typed', !!t4.typed && t4.typed.input && t4.typed.writes === false && t4.typed.after === true, t4.typed);
  check('4c gluten free: Something else puts the cursor in its box; the not-made answer does nothing', t4.gf.notmade === false && t4.gf.same && t4.gf.focus === 'mc-kalt-gfAlt' && t4.gf.dirty === false, t4.gf);
  // ── 5: lunch ──
  const t5 = await p.evaluate(() => {
    openMenuEdit('1', 'MONDAY', 'lunch'); updateSlotSummary();
    DOOR_PROW_OPEN.add('soft'); doorProwRefresh();
    const ans = [...document.querySelectorAll('#door-prow-q-soft .door-prow-answer')].map((b) => b.getAttribute('data-ans')).join();
    const ready = doorProwAnswer('soft', 'ready');
    closeMenuEdit(true);
    return { ans, ready };
  });
  check('5 lunch keeps its four answers and has no ready breakfast answer', t5.ans === 'house,changed,typed,notmade' && t5.ready === false, t5);
  await p.close();
} finally {
  await browser.close();
}
check('6 no uncaught browser errors', errors.length === 0, errors);
const failed = results.filter((r) => !r.pass);
console.log('\n' + (results.length - failed.length) + '/' + results.length + ' passed');
process.exit(failed.length ? 1 : 0);
