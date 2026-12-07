// A5 (HOUSE walkthrough fix plan §3 A5, friction log 12, 20, 33; 2026-11-28), in the real page on the published menu,
// overlay and resident list, network blocked. Before A5: the halal box was empty on a pork night whose halal plate is
// named only in words (Wk2 TUE dinner: "Chicken Vindaloo"), that plate printed no CONTAINS line, a new main asked
// nothing about the halal dish, and a chicken change with no halal dish made the sheet invent "Halal Butter Chicken".
//   1  every served vegan and halal plate prints a CONTAINS line or, with nothing recorded, the red "not recorded" line;
//   2  the halal line is read into the halal main box when a meal opens, and opening changes nothing;
//   3  Wk2 SAT lunch: a new main asks about the vegan and halal dishes;
//   4  a one-date chicken change on a meal with no halal dish asks what halal residents get, and the sheet invents no dish.
// Re-pinned 2026-11-29 (A5 data, publication 64): four of the five text-only halal lines now name their dish; the fifth,
// Wk2 THU dinner, holds Halal beef sausages with its label not checked, so it alone reads not recorded (1b) and lists the
// dish for a label check (1c). 2d strips that box back to the words in the page first, to keep testing a read-in box.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
import { published, live } from '../helpers/published.mjs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass ? ' ' + String(JSON.stringify(detail)).slice(0, 900) : '')); };
// 2026-12-07 (docs/DOOR_LIVE_MENU_TESTS_PLAN_2026-12-04.md §7): 1a to 1c are rules over every published meal, so they
// read the live files (live()); 2 to 6 act on named meals, so they start from the frozen publication (published()).
const page = async ({ m, o, st }) => {
  const pg = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  pg.on('pageerror', (e) => errors.push(e.message));
  pg.on('dialog', async (d) => { await d.accept(); });
  await pg.route(/^https?:/, (r) => r.abort());
  await pg.addInitScript(({ m, o, st }) => {
    if (sessionStorage.getItem('_s')) return; sessionStorage.setItem('_s', '1');
    localStorage.setItem('concUploadedMenu', JSON.stringify(m)); localStorage.setItem('concMenuBase', JSON.stringify(o));
    localStorage.setItem('concRegistryState', JSON.stringify({ _meta: { saved: new Date().toISOString() }, residents: st.residents, anaphRooms: st.anaphRooms || [] }));
    localStorage.setItem('conc-door-anaph', JSON.stringify(st.anaphRooms || []));
    localStorage.setItem('concAltFlagSweepV1', 'done'); localStorage.setItem('concOperatorName', 'QA');
    window.Chart = function () { return { destroy() {}, update() {} }; };
  }, { m, o, st });
  await pg.goto(pathToFileURL(source).href);
  await pg.waitForFunction(() => typeof openMenuEdit === 'function' && typeof computePlatingData === 'function');
  return pg;
};
const browser = await chromium.launch();
const today = await page({ m: live('menu_current.json').menu, o: live('menu_overlay.json'), st: live('door_state.json') });
const menu = published('menu_current.json').menu, overlay = published('menu_overlay.json');
const p = await page({ m: menu, o: overlay, st: published('door_state.json') });
try {
  const census = await today.evaluate(() => {
    const out = { served: 0, missing: [], unknown: [], invented: [] };
    for (const wk of ['1', '2', '3', '4']) for (const day of ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']) for (const per of ['lunch', 'dinner']) {
      const meal = (getMenuData()[wk] || {})[day]; if (!meal || !meal[per]) continue;
      const pd = computePlatingData(per, Number(wk), day); if (!pd) continue;
      pd.sections.forEach((s) => {
        if (!s.residents.length || (s.rule.altType !== 'vegan_alt' && s.rule.altType !== 'halal_alt')) return;
        out.served++;
        const str = doorSectionAllergenStr(s, pd), k = wk + ' ' + day.slice(0, 3) + ' ' + per + ' ' + s.rule.altType;
        if (!str) out.missing.push(k);
        else if (/NOT RECORDED/.test(str)) {
          // 2026-12-04: what the plate's halal dish is, so 1b reads a rule, not a day
          const box = s.rule.altType === 'halal_alt' ? (meal[per + '_slots'] || {}).mainalt : null;
          const pl = doorPlatesLabelUnchecked(meal, per, null, null);
          out.unknown.push({ k, typed: !!box && !box.recipeId && !box.recipeName && !!String(box.manual || '').trim(), name: box ? _slotText(box) : '',
            unchecked: !!box && box.labelUnchecked === true, answered: !!box && box.declared === true,
            listed: pl && pl.halal ? pl.halal.map((x) => x.dish) : [] });
        }
        if (s.rule.altType === 'halal_alt' && /^Halal (?!.*,)/.test(getAltMeal('halal_alt', pd.ctx)) && !(pd.ctx.mealHalal || pd.ctx.mainAlt)) out.invented.push(k);
      });
    }
    return out;
  });
  check('1a every served vegan and halal plate prints a line (' + census.served + ' plates)', census.served > 20 && census.missing.length === 0, census.missing);
  // 2026-12-04 (docs/DOOR_LIVE_MENU_TESTS_PLAN_2026-12-04.md M4; Jason: "Follow lean"): 1b and 1c named Wk2 THU dinner
  // and its Halal beef sausages, so they went red when staff moved or answered that meal. Recorded 2026-12-04 from
  // publication 2026-12-04T14:18:08.992Z (menu_current.json _meta.exported): exactly one plate read not recorded, Wk2 THU
  // dinner halal_alt, its typed Halal beef sausages label not checked and listed for a label check. Now a rule: every plate
  // that reads not recorded is a halal plate whose halal dish is typed with its label not checked (or no answer), and each
  // such dish is named (a label-not-checked dish is listed for the label check).
  const badUnknown = census.unknown.filter((u) => !(/ halal_alt$/.test(u.k) && u.typed && (u.unchecked || !u.answered) && u.name));
  check('1b every plate that reads "not recorded" is a halal plate whose typed halal dish has its label not checked or no answer (' + census.unknown.length + ')', badUnknown.length === 0, census.unknown);
  const unnamed = census.unknown.filter((u) => u.unchecked && !u.listed.some((d) => d.toLowerCase() === u.name.toLowerCase()));
  check('1c each such dish is named: a label-not-checked dish is listed for a label check', unnamed.length === 0, census.unknown);
  const r = await p.evaluate(async () => {
    window.publishAndSync = () => {}; window.showToast = () => {};
    const asked = []; window.doorAsk = async (q) => { asked.push(q); return true; };
    const out = {};
    // 2. read-in
    openMenuEdit(2, 'TUESDAY', 'dinner');
    out.readIn = _slotText(MEAL_SLOT_STATE.mainalt);
    out.dirty = typeof doorMenuDraftIsDirty === 'function' ? doorMenuDraftIsDirty() : null;
    // the sheet line for Wk2 TUE dinner's halal plate
    const pd = computePlatingData('dinner', 2, 'TUESDAY');
    const hs = pd.sections.find((s) => s.rule.altType === 'halal_alt' && s.residents.length);
    out.halalStr = hs ? doorSectionAllergenStr(hs, pd) : null;
    closeMenuEdit(true);
    // 2d (review fold P1, P2): an unrelated Save on Wk2 THU dinner (a Mushroom tick) leaves the read-in halal dish
    // unsaved: the halal plate still reads not recorded, and the regular meal gains no Beef.
    new MutationObserver(() => { const y = document.getElementById('_halal-yes'); if (y) y.click(); }).observe(document.body, { childList: true, subtree: true });
    { // the box back to the words only (as published before 2026-11-29), in this page only
      const strip = (d) => { if (!d) return; if (d.dinner_slots) delete d.dinner_slots.mainalt; d.dinner_mainAlt = ''; if (d.dinner_flags) d.dinner_flags.hasBeef = false; };
      const o = loadMenuBaseOverlay(); strip((o['2'] || {}).THURSDAY); localStorage.setItem('concMenuBase', JSON.stringify(o));
      const u = JSON.parse(localStorage.getItem('concUploadedMenu')); strip((u['2'] || {}).THURSDAY); localStorage.setItem('concUploadedMenu', JSON.stringify(u));
    }
    openMenuEdit(2, 'THURSDAY', 'dinner');
    const box = document.getElementById('mc-edit-flag-hasMushroom');
    if (box && !box.checked) box.click();
    await Promise.race([saveMenuEdit(), new Promise((res) => setTimeout(res, 4000))]);
    if (mcMenuEditKey) closeMenuEdit(true);
    const thu = getMenuData()['2'].THURSDAY;
    const pdT = computePlatingData('dinner', 2, 'THURSDAY');
    const hT = pdT.sections.find((s) => s.rule.altType === 'halal_alt' && s.residents.length);
    out.unrelated = { mushroom: !!(thu.dinner_flags || {}).hasMushroom, beef: !!(thu.dinner_flags || {}).hasBeef,
      mainalt: !!((thu.dinner_slots || {}).mainalt), halal: hT ? doorSectionAllergenStr(hT, pdT) : null };
    // 5 (A5 data, 2026-11-29): a typed bought dish with its label not checked shows the mark and Label read; Label read takes
    // the mark off and keeps the ticks as the answer (in the editor; nothing saved here).
    { const o = JSON.parse(localStorage.getItem('concMenuBase')); const d = o['2'].THURSDAY;
      d.dinner_slots = d.dinner_slots || {}; d.dinner_slots.mainalt = { manual: 'Halal beef sausages', flags: { hasBeef: true, hasProcessedMeat: true }, labelUnchecked: true };
      localStorage.setItem('concMenuBase', JSON.stringify(o)); }
    openMenuEdit(2, 'THURSDAY', 'dinner');
    const btn = document.querySelector('.slot-label-read');
    out.labelRead = { tag: /label not checked/.test(document.getElementById('mc-menu-edit-panel') ? document.getElementById('mc-menu-edit-panel').textContent : document.body.textContent), btn: !!btn };
    const askedBefore = asked.length;
    if (btn) { btn.click(); await new Promise((res) => setTimeout(res, 50)); }
    out.labelRead.after = { mark: MEAL_SLOT_STATE.mainalt.labelUnchecked === true, declared: MEAL_SLOT_STATE.mainalt.declared === true, beef: !!MEAL_SLOT_STATE.mainalt.flags.hasBeef, btn: !!document.querySelector('.slot-label-read'),
      asked: (asked.slice(askedBefore).find((q) => /label list only/.test(q.title || '')) || {}).lines };
    // review fold (P3-4): Save writes the answer, and the plate then prints the ticks, with no label check
    await Promise.race([saveMenuEdit(), new Promise((res) => setTimeout(res, 4000))]);
    if (mcMenuEditKey) closeMenuEdit(true);
    { const pd5 = computePlatingData('dinner', 2, 'THURSDAY'); const h5 = pd5.sections.find((x) => x.rule.altType === 'halal_alt' && x.residents.length);
      const st = getMenuData()['2'].THURSDAY.dinner_slots.mainalt;
      out.labelRead.saved = { mark: !!st.labelUnchecked, declared: st.declared === true, line: h5 ? doorSectionAllergenStr(h5, pd5) : null, listed: !!((pd5.mealFlags._labelUnchecked || {}).halal || []).length }; }
    // 6 (review fold P2): a different dish typed over the box drops the old meat, and with nothing else ticked the plate
    // reads not recorded (meat marks are not an answer)
    { const o = JSON.parse(localStorage.getItem('concMenuBase')); o['2'].THURSDAY.dinner_slots.mainalt = { manual: 'Halal beef sausages', flags: { hasBeef: true, hasProcessedMeat: true }, labelUnchecked: true };
      localStorage.setItem('concMenuBase', JSON.stringify(o)); }
    openMenuEdit(2, 'THURSDAY', 'dinner');
    slotAutoSave('mainalt', 'Halal chicken sausages');
    out.retype = { beef: !!MEAL_SLOT_STATE.mainalt.flags.hasBeef, chicken: !!MEAL_SLOT_STATE.mainalt.flags.hasChicken };
    await Promise.race([saveMenuEdit(), new Promise((res) => setTimeout(res, 4000))]);
    if (mcMenuEditKey) closeMenuEdit(true);
    { const pd6 = computePlatingData('dinner', 2, 'THURSDAY'); const h6 = pd6.sections.find((x) => x.rule.altType === 'halal_alt' && x.residents.length);
      out.retype.slot = getMenuData()['2'].THURSDAY.dinner_slots.mainalt; out.retype.line = h6 ? doorSectionAllergenStr(h6, pd6) : null; }
    // 3. Wk2 SAT lunch: a new main asks about the vegan and halal dishes
    openMenuEdit(2, 'SATURDAY', 'lunch');
    MEAL_SLOT_STATE.main = { manual: 'Fish Tacos', flags: { hasFish: true }, declared: true };
    renderSlots(); updateSlotSummary();
    await Promise.race([saveMenuEdit(), new Promise((res) => setTimeout(res, 4000))]);
    out.platesAsk = asked.find((q) => /Keep the vegan and halal dishes/.test(q.title || '')) || null;
    if (mcMenuEditKey) closeMenuEdit(true);
    return out;
  });
  check('2a the halal line is read into the halal main box (Chicken Vindaloo)', r.readIn === 'Chicken Vindaloo', r.readIn);
  check('2b opening the meal changes nothing', r.dirty === false, r.dirty);
  check('2c Wk2 TUE dinner’s halal plate prints a line', !!r.halalStr, r.halalStr);
  check('2d an unrelated Save keeps the read-in halal dish unsaved: the plate still reads not recorded, no Beef on the meal',
    r.unrelated.mushroom && !r.unrelated.beef && !r.unrelated.mainalt && /NOT RECORDED/.test(r.unrelated.halal || ''), r.unrelated);
  check('5 a typed dish with its label not checked shows Label read, which takes the mark off and keeps the ticks',
    r.labelRead.tag && r.labelRead.btn && !r.labelRead.after.mark && r.labelRead.after.declared && r.labelRead.after.beef && !r.labelRead.after.btn, r.labelRead);
  check('5b Label read asks first, naming what the ticks list', Array.isArray(r.labelRead.after.asked) && /lists: no allergens/.test(r.labelRead.after.asked[0]), r.labelRead.after.asked);
  check('5c after Save the mark is gone and the plate prints its ticks with no label check', !r.labelRead.saved.mark && r.labelRead.saved.declared && !r.labelRead.saved.listed
    && r.labelRead.saved.line && !/NOT RECORDED/.test(r.labelRead.saved.line), r.labelRead.saved);
  check('6 another dish typed over the halal box drops the old meat, and the plate reads not recorded', !r.retype.beef && r.retype.slot && r.retype.slot.manual === 'Halal chicken sausages'
    && !(r.retype.slot.flags || {}).hasBeef && /NOT RECORDED/.test(r.retype.line || ''), r.retype);
  check('3 a new main on Wk2 SAT lunch asks about the vegan and halal dishes', r.platesAsk && r.platesAsk.items.some((i) => /^Halal plate: Halal breaded chicken burgers/i.test(i)), r.platesAsk);
  // 4. a one-date chicken change on a meal with no halal dish (a fresh page, no auto-yes)
  const p2 = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  p2.on('pageerror', (e) => errors.push(e.message));
  await p2.route(/^https?:/, (r2) => r2.abort());
  await p2.addInitScript(({ m, o }) => {
    localStorage.setItem('concUploadedMenu', JSON.stringify(m)); localStorage.setItem('concMenuBase', JSON.stringify(o));
    localStorage.setItem('concAltFlagSweepV1', 'done'); localStorage.setItem('concOperatorName', 'QA');
    window.Chart = function () { return { destroy() {}, update() {} }; };
  }, { m: menu, o: overlay });
  await p2.goto(pathToFileURL(source).href);
  await p2.waitForFunction(() => typeof openMenuEdit === 'function');
  const r4 = await p2.evaluate(async () => {
    window.publishAndSync = () => {}; window.showToast = () => {};
    const asked = []; window.doorAsk = async (q) => { asked.push(q); return true; };
    new MutationObserver(() => { const n = document.getElementById('_halal-no'); if (n) n.click(); }).observe(document.body, { childList: true, subtree: true });
    // a lunch whose halal plate names no dish
    let target = null;
    for (const wk of [1, 2, 3, 4]) { for (const day of ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']) {
      const d = getMenuData()[wk][day]; const sl = d.lunch_slots || {};
      if (d.lunch && !d.lunch_halal && !d.lunch_mainAlt && !(sl.mainalt && (sl.mainalt.recipeName || sl.mainalt.manual)) && !(d.lunch_flags || {}).hasPork && !(d.lunch_flags || {}).halalCertifiedMeat) { target = { wk, day }; break; } }
      if (target) break; }
    if (!target) return { none: true };
    openMenuEdit(target.wk, target.day, 'lunch');
    doorSetSaveWhen('date');
    window.__justOn = doorJustOnTarget(mcMenuEditKey);
    MEAL_SLOT_STATE.main = { manual: 'Butter Chicken', flags: { hasChicken: true, hasDairy: true }, declared: true };
    renderSlots(); updateSlotSummary();
    await Promise.race([saveMenuEdit(), new Promise((res) => setTimeout(res, 4000))]);
    const q = asked.find((x) => /What do halal residents get/.test(x.title || ''));
    const pd = { ctx: { _period: 'lunch', mealName: 'Butter Chicken, Rice', sides: 'Rice' } };
    // a breakfast keeps its halal version of the meal (no halal box to name one in yet)
    const bf = getAltMeal('halal_alt', { _period: 'breakfast', mealName: 'Scrambled eggs & sausage, roll', sides: '' });
    return { bf, target, just: window.__justOn, asked: asked.map(x => x.title), when: _doorSaveWhen, q: q || null, invented: getAltMeal('halal_alt', pd.ctx) };
  });
  check('4a a one-date chicken change on a meal with no halal dish asks what halal residents get', r4.q && /halal plate has no dish named/.test(r4.q.lines[0]), r4);
  check('4b the sheet invents no halal dish', !/^Halal /.test(r4.invented) && /not named/.test(r4.invented), r4.invented);
  check('4c a breakfast keeps its halal version of the meal', r4.bf === 'Halal Scrambled eggs & sausage, roll', r4.bf);
  check('no uncaught browser errors', errors.length === 0, errors);
} finally { await browser.close(); }
const failed = results.filter((x) => !x.pass).length;
console.log((results.length - failed) + '/' + results.length + ' passed');
if (failed) process.exit(1);
