// A5 (HOUSE walkthrough fix plan §3 A5, friction log 12, 20, 33; 2026-11-28), in the real page on the published menu,
// overlay and resident list, network blocked. Before A5: the halal box was empty on a pork night whose halal plate is
// named only in words (Wk2 TUE dinner: "Chicken Vindaloo"), that plate printed no CONTAINS line, a new main asked
// nothing about the halal dish, and a chicken change with no halal dish made the sheet invent "Halal Butter Chicken".
//   1  every served vegan and halal plate prints a CONTAINS line or, with nothing recorded, the red "not recorded" line;
//   2  the halal line is read into the halal main box when a meal opens, and opening changes nothing;
//   3  Wk2 SAT lunch: a new main asks about the vegan and halal dishes;
//   4  a one-date chicken change on a meal with no halal dish asks what halal residents get, and the sheet invents no dish.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass ? ' ' + JSON.stringify(detail).slice(0, 900) : '')); };
const menu = JSON.parse(fs.readFileSync('menu_current.json', 'utf8')).menu;
const overlay = JSON.parse(fs.readFileSync('menu_overlay.json', 'utf8'));
const state = JSON.parse(fs.readFileSync('door_state.json', 'utf8'));
const browser = await chromium.launch();
const p = await browser.newPage({ viewport: { width: 1280, height: 900 } });
p.on('pageerror', (e) => errors.push(e.message));
p.on('dialog', async (d) => { await d.accept(); });
await p.route(/^https?:/, (r) => r.abort());
await p.addInitScript(({ m, o, st }) => {
  if (sessionStorage.getItem('_s')) return; sessionStorage.setItem('_s', '1');
  localStorage.setItem('concUploadedMenu', JSON.stringify(m)); localStorage.setItem('concMenuBase', JSON.stringify(o));
  localStorage.setItem('concRegistryState', JSON.stringify({ _meta: { saved: new Date().toISOString() }, residents: st.residents, anaphRooms: st.anaphRooms || [] }));
  localStorage.setItem('conc-door-anaph', JSON.stringify(st.anaphRooms || []));
  localStorage.setItem('concAltFlagSweepV1', 'done'); localStorage.setItem('concOperatorName', 'QA');
  window.Chart = function () { return { destroy() {}, update() {} }; };
}, { m: menu, o: overlay, st: state });
await p.goto(pathToFileURL(source).href);
await p.waitForFunction(() => typeof openMenuEdit === 'function' && typeof computePlatingData === 'function');
try {
  const census = await p.evaluate(() => {
    const out = { served: 0, missing: [], unknown: [], invented: [] };
    for (const wk of ['1', '2', '3', '4']) for (const day of ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']) for (const per of ['lunch', 'dinner']) {
      const meal = (getMenuData()[wk] || {})[day]; if (!meal || !meal[per]) continue;
      const pd = computePlatingData(per, Number(wk), day); if (!pd) continue;
      pd.sections.forEach((s) => {
        if (!s.residents.length || (s.rule.altType !== 'vegan_alt' && s.rule.altType !== 'halal_alt')) return;
        out.served++;
        const str = doorSectionAllergenStr(s, pd), k = wk + ' ' + day.slice(0, 3) + ' ' + per + ' ' + s.rule.altType;
        if (!str) out.missing.push(k); else if (/NOT RECORDED/.test(str)) out.unknown.push(k);
        if (s.rule.altType === 'halal_alt' && /^Halal (?!.*,)/.test(getAltMeal('halal_alt', pd.ctx)) && !(pd.ctx.mealHalal || pd.ctx.mainAlt)) out.invented.push(k);
      });
    }
    return out;
  });
  check('1a every served vegan and halal plate prints a line (' + census.served + ' plates)', census.served > 20 && census.missing.length === 0, census.missing);
  check('1b only the plates with nothing recorded read "not recorded" (the five text-only halal lines)', census.unknown.length === 5 && census.unknown.every((k) => /halal_alt/.test(k)), census.unknown);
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
