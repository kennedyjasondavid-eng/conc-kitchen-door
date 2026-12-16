// D30c slice 2c (Jason, 2026-12-16, as food-safety owner: "sharing a main does not necessarily mean sharing an entire
// plate. A certified main can be prepared once while halal residents receive deliberately different sides, swaps or
// extras"). On a meal whose meat is halal-certified, a halal plate with dishes of its own reaches the plating sheet:
//   1. A side swapped for the halal plate (Gate Butter Rice to Gate Halal Couscous): halal residents are seated on a halal
//      plate "Gate Beef Meatballs, Gate Halal Couscous"; the replaced rice is not on it; its CONTAINS reads the plate
//      (BEEF, WHEAT), not the rice's DAIRY; the regular plate is unchanged; a Halal + GF resident's row says "No gluten".
//   2. A halal extra (Gate Halal Naan) joins the plate with the shared rice.
//   3. A side the halal plate does not get (mode none) is left off it, with its allergen.
//   4. A certified meal with no halal dishes of its own is unchanged: halal residents eat the regular plate.
//   5. A pork meal's halal plate is unchanged.
//   6. With only DOOR's built-in recipe list (offline) the halal plate keeps the copied meal allergens as before (the
//      unanswered-plate protection stays).
//   7. In Edit Menu: choosing the halal version of a side on a certified meal turns the halal plate from "not made" to
//      made, Save writes halal words naming the plate as served, and the sheet prints it.
//   8. A special meal for one date (certified roast beef, a halal side of its own) prints its halal plate on that date;
//      the every-week meal is untouched.
//   9. The routing file (what EXPO reads) counts the halal plate and its dishes for that meal.
//  Review fold (independent review DO NOT SHIP at 0f361bb; Jason: "preserving existing routing and protections"):
//  10. Only Halal residents who would eat the regular plate move to it: a Halal + No Dairy resident keeps the vegan plate.
//  11. An anaphylactic Halal resident is never moved onto it (the anaphylactic check reads the meal, not its own dishes).
//  12. Splitting a typed main into boxes on a certified meal invents no halal plate.
//  13. A main nobody answered, on that plate, is named in its CHECK BEFORE SERVING box.
//  14. A main whose own name says pork, on that plate, is never hidden: the halal plate says PORK (S2b).
//  15. Decisions 73 (Jason, 2026-12-16): a stored "not halal-certified" answer wins over a main named "Halal ...": halal
//      residents get the halal plate (here not named), not the regular plate. With no stored answer the name still fills
//      it, as before.
//  16. A move never brings a new dietary conflict (Jason, 2026-12-16), read from the facts:
//      a. only a wheat halal extra added (the regular plate is halal-suitable): the Halal + GF resident keeps the regular
//         plate; a plain Halal resident moves;
//      b. the rice swapped for wheat couscous (the regular plate is not established as halal-suitable): neither plate
//         suits the Halal + GF resident; they take the halal plate (the halal protection kept, as on a pork day) and its
//         row names the restriction, the sign that it is unresolved.
//      c. (recheck fold P1) a halal extra nobody answered is unknown, never safe: a Halal + GF resident keeps the regular
//         plate known to suit them; a plain Halal resident moves.
//      d. (recheck fold P2-a) a pork halal extra: no Halal resident moves onto it.
//      e. (second recheck fold) a pork dish swapped in for a regular side: no Halal resident moves onto it either.
// Invented residents and menu only; nothing is sent. Authored to fail on main ac04106.
import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
const req = createRequire(import.meta.url);
let pw; try { pw = req('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass ? ' ' + String(JSON.stringify(detail === undefined ? null : detail)).slice(0, 900) : '')); };

const menu = {};
for (const w of [1, 2, 3, 4]) { menu[w] = {}; for (const d of ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']) {
  const day = menu[w][d] = {}; for (const p of ['breakfast', 'lunch', 'dinner']) Object.assign(day, { [p]: 'Plain Rice', [p + '_mainItem']: 'Plain Rice', [p + '_sides']: '', [p + '_veg']: 'Plain Rice', [p + '_flags']: {}, [p + '_altMealsNone']: true });
} }
const beef = (o) => Object.assign({ dinner: 'Gate Beef Meatballs, Gate Butter Rice', dinner_mainItem: 'Gate Beef Meatballs', dinner_sides: 'Gate Butter Rice', dinner_veg: 'Gate Bean Balls',
  dinner_flags: { hasBeef: true, hasDairy: true, halalCertifiedMeat: true }, dinner_anaphAlt: 'Gate Plain Chicken and Rice', dinner_altMealsNone: true }, o);
const slots = (halalLine, extra) => Object.assign({ main: { manual: 'Gate Beef Meatballs', flags: { hasBeef: true }, declared: true },
  starch: Object.assign({ manual: 'Gate Butter Rice', flags: { hasDairy: true }, declared: true }, halalLine ? { lines: { halal: halalLine } } : {}),
  veganalt: { manual: 'Gate Bean Balls', flags: { hasBeans: true }, declared: true } }, extra || {});
const couscous = { mode: 'swap', manual: 'Gate Halal Couscous', flags: { hasGluten: true }, declared: true };
Object.assign(menu[1].MONDAY, beef({ dinner_slots: slots(couscous) }));
Object.assign(menu[1].TUESDAY, beef({ dinner_slots: slots(null, { halalextras: { manual: 'Gate Halal Naan', flags: { hasGluten: true }, declared: true } }) }));
Object.assign(menu[1].WEDNESDAY, beef({ dinner_slots: slots({ mode: 'none' }) }));
Object.assign(menu[1].THURSDAY, beef({ dinner_slots: slots(null) }));
Object.assign(menu[1].SATURDAY, beef({ dinner_slots: slots(null) }));
Object.assign(menu[1].FRIDAY, beef({ dinner: 'Gate Roast Beef, Gate Butter Rice', dinner_mainItem: 'Gate Roast Beef', dinner_slots: Object.assign(slots(null), { main: { manual: 'Gate Roast Beef', flags: { hasBeef: true }, declared: true } }) }));
Object.assign(menu[2].FRIDAY, beef({ dinner: 'Gate Pork Chop, Gate Butter Rice', dinner_mainItem: 'Gate Pork Chop', dinner_halal: 'Gate Halal Chicken, Gate Halal Couscous', dinner_mainAlt: 'Gate Halal Chicken',
  dinner_flags: { hasPork: true, hasDairy: true },
  dinner_slots: Object.assign(slots(couscous), { main: { manual: 'Gate Pork Chop', flags: { hasPork: true }, declared: true }, mainalt: { manual: 'Gate Halal Chicken', flags: { hasChicken: true }, declared: true } }) }));
const res = (room, tags) => ({ room, tags, rawRestriction: tags.join(', '), section: tags[0] });
const residents = [res('R101', ['Regular']), res('R301', ['Halal']), res('R302', ['Halal', 'GF']), res('R303', ['Halal', 'No Dairy']),
  Object.assign(res('R305', ['Halal', 'GF']), { isAnaph: true, anaphylactic: true })];
Object.assign(menu[1].SUNDAY, beef({ dinner: 'Gate Beef Patty, Gate Butter Rice', dinner_mainItem: 'Gate Beef Patty',
  dinner_slots: Object.assign(slots(couscous), { main: { manual: 'Gate Beef Patty', flags: { hasBeef: true } } }) }));
Object.assign(menu[3].MONDAY, beef({ dinner: 'Halal Chicken Curry, Gate Butter Rice', dinner_mainItem: 'Halal Chicken Curry',
  dinner_flags: { hasChicken: true, hasDairy: true, halalCertifiedMeat: false },
  dinner_slots: Object.assign(slots(null), { main: { manual: 'Halal Chicken Curry', flags: { hasChicken: true }, declared: true } }) }));
Object.assign(menu[3].TUESDAY, JSON.parse(JSON.stringify(menu[3].MONDAY)));
delete menu[3].TUESDAY.dinner_flags.halalCertifiedMeat;
Object.assign(menu[3].WEDNESDAY, beef({ dinner_slots: slots(null, { halalextras: { manual: 'Gate Halal Naan', flags: {} } }) }));
Object.assign(menu[3].THURSDAY, beef({ dinner_slots: slots(null, { halalextras: { manual: 'Gate Bacon Bits', flags: { hasPork: true }, declared: true } }) }));
Object.assign(menu[3].FRIDAY, beef({ dinner_slots: slots({ mode: 'swap', manual: 'Gate Pork Fried Rice', flags: { hasPork: true }, declared: true }) }));
Object.assign(menu[2].TUESDAY, beef({ dinner: 'Gate Pork and Beef Meatballs, Gate Butter Rice', dinner_mainItem: 'Gate Pork and Beef Meatballs',
  dinner_slots: Object.assign(slots(couscous), { main: { manual: 'Gate Pork and Beef Meatballs', flags: { hasBeef: true }, declared: true } }) }));
Object.assign(menu[2].MONDAY, beef({ dinner: 'Gate Beef Stew', dinner_mainItem: 'Gate Beef Stew', dinner_sides: '',
  dinner_slots: { main: { manual: 'Gate Beef Stew', flags: { hasBeef: true }, declared: true }, veganalt: { manual: 'Gate Bean Balls', flags: { hasBeans: true }, declared: true } } }));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
page.on('pageerror', (e) => errors.push(e.message));
page.on('dialog', async (d) => { await d.accept(); });
await page.clock.install({ time: new Date('2026-12-20T10:00:00') });
await page.route(/^https?:/, (r) => r.abort());
await page.addInitScript(({ m, residents }) => {
  if (sessionStorage.getItem('_d30c2c')) return; sessionStorage.setItem('_d30c2c', '1');
  localStorage.clear(); localStorage.setItem('concUploadedMenu', JSON.stringify(m)); localStorage.setItem('concMenuBase', '{}');
  localStorage.setItem('concRegistryState', JSON.stringify({ residents, anaphRooms: ['R305'] })); localStorage.setItem('concRegistryProvenance', '2026-12-15T10:00:00Z');
  localStorage.setItem('concAltFlagSweepV1', 'done'); localStorage.setItem('concFirstRunDone', '1'); localStorage.setItem('concOperatorName', 'QA');
  localStorage.setItem('concMealSwaps', '{}'); localStorage.setItem('concSpecialMeals', '{}');
  window.Chart = function () { return { destroy() {}, update() {} }; };
}, { m: menu, residents });
await page.goto(pathToFileURL(source).href);
await page.waitForFunction(() => typeof computePlatingData === 'function' && typeof openMenuEdit === 'function');
await page.evaluate(() => {
  window.publishAndSync = () => {}; window.showToast = () => {};
  window.doorAsk = async () => true;
  new MutationObserver(() => { const y = document.getElementById('_halal-yes'); if (y) y.click(); }).observe(document.body, { childList: true, subtree: true });
  // The recipe list as DOOR has it when CODEX is reachable (the deployed case): a plate can be answered.
  _recipeDataSource = 'live';
  window.__read = (w, d) => {
    const pd = computePlatingData('dinner', w, d);
    const seats = {}; pd.sections.forEach((s) => s.residents.forEach((r) => { seats[r.room] = s.rule.key; }));
    const box = document.createElement('table'); box.innerHTML = buildPlatingHtml(pd, false);
    const rows = [...box.querySelectorAll('tr')].map((t) => t.textContent.replace(/\s+/g, ' ').trim());
    return { seats, rows, halalStr: pd.ctx.halalAllergenStr, dated: !!pd.dated };
  };
});

try {
  const r1 = await page.evaluate(() => window.__read(1, 'MONDAY'));
  const halalLine1 = r1.rows.find((t) => /^Gate Beef Meatballs, Gate Halal Couscous \| CONTAINS:/.test(t));
  check('1a halal residents who would eat the regular plate are seated on a halal plate', r1.seats.R301 === 'halal' && r1.seats.R302 === 'halal' && r1.seats.R101 === 'regular', r1.seats);
  check('10 a Halal + No Dairy resident keeps the vegan plate, as before', r1.seats.R303 === 'vegan', r1.seats);
  check('11 an anaphylactic Halal + GF resident is not moved onto the halal plate with wheat', r1.seats.R305 !== 'halal', r1.seats);
  check('1b the halal plate is the certified main with its own side, the replaced rice left off', !!halalLine1 && !/Butter Rice/.test(halalLine1), r1.rows);
  check('1c its CONTAINS reads the plate (BEEF, WHEAT), not the replaced rice DAIRY', !!halalLine1 && /BEEF/.test(halalLine1) && /WHEAT/.test(halalLine1) && !/DAIRY/.test(halalLine1) && !/DAIRY/.test(r1.halalStr || ''), { halalLine1, halalStr: r1.halalStr });
  check('1d the regular plate is unchanged', r1.rows.some((t) => /^Gate Beef Meatballs, Gate Butter Rice/.test(t)) && r1.rows.some((t) => /CONTAINS: DAIRY, BEEF/.test(t)), r1.rows.slice(0, 4));
  check('1e a Halal + GF resident on the halal plate is told No gluten', r1.rows.some((t) => /R302/.test(t) && /No gluten/.test(t)), r1.rows.filter((t) => /R30/.test(t)));

  const r2 = await page.evaluate(() => window.__read(1, 'TUESDAY'));
  check('2 a halal extra joins the halal plate with the shared rice', r2.seats.R301 === 'halal' && r2.rows.some((t) => /^Gate Beef Meatballs, Gate Butter Rice, Gate Halal Naan \| CONTAINS:.*WHEAT/.test(t)), r2.rows);

  const r3 = await page.evaluate(() => window.__read(1, 'WEDNESDAY'));
  check('3 a side the halal plate does not get is left off it, with its allergen', r3.seats.R301 === 'halal' && r3.rows.some((t) => /^Gate Beef Meatballs \| CONTAINS: BEEF$/.test(t)), r3.rows);

  const r4 = await page.evaluate(() => window.__read(1, 'THURSDAY'));
  check('4 a certified meal with no halal dishes of its own is unchanged: halal residents eat the regular plate', r4.seats.R301 === 'regular' && r4.seats.R302 === 'regular' && !r4.rows.some((t) => /Special Meal \d+ \(Halal\)/.test(t)), r4);

  const r5 = await page.evaluate(() => window.__read(2, 'FRIDAY'));
  check('5 a pork meal halal plate is unchanged', r5.seats.R301 === 'halal' && r5.rows.some((t) => /^Gate Halal Chicken, Gate Halal Couscous \| CONTAINS: WHEAT$/.test(t)), r5.rows.filter((t) => /Halal/.test(t)));

  const r6 = await page.evaluate(() => { const was = _recipeDataSource; _recipeDataSource = 'fallback'; const r = window.__read(1, 'MONDAY'); _recipeDataSource = was; return r; });
  check('6 offline (built-in recipe list), the halal plate keeps the copied meal allergens as before', /DAIRY/.test(r6.halalStr || ''), r6.halalStr);

  const r7 = await page.evaluate(async () => {
    openMenuEdit(1, 'SATURDAY', 'dinner');
    updateSlotSummary();
    const before = (typeof DOOR_LAST_WGW !== 'undefined' && DOOR_LAST_WGW) ? DOOR_LAST_WGW.halalMade : null;
    MEAL_SLOT_STATE.starch = Object.assign({}, MEAL_SLOT_STATE.starch, { lines: { halal: { mode: 'swap', manual: 'Gate Halal Couscous', flags: { hasGluten: true }, declared: true } } });
    renderSlots(); updateSlotSummary();
    const after = (typeof DOOR_LAST_WGW !== 'undefined' && DOOR_LAST_WGW) ? DOOR_LAST_WGW.halalMade : null;
    await Promise.race([saveMenuEdit(), new Promise((r) => setTimeout(r, 5000))]); if (mcMenuEditKey) closeMenuEdit(true);
    const m = getMenuData()['1'].SATURDAY;
    return { before, after, halal: m.dinner_halal, side: ((m.dinner_slots || {}).starch || {}).lines || null, sheet: window.__read(1, 'SATURDAY') };
  });
  check('7a in Edit Menu the halal plate turns from not made to made when a side gets a halal version', r7.before === false && r7.after === true, { before: r7.before, after: r7.after });
  check('7b Save writes halal words naming the plate as served, and keeps the choice', r7.halal === 'Gate Beef Meatballs, Gate Halal Couscous' && r7.side && r7.side.halal && r7.side.halal.manual === 'Gate Halal Couscous', r7);
  check('7c the sheet prints it for halal residents', r7.sheet.seats.R301 === 'halal' && r7.sheet.rows.some((t) => /^Gate Beef Meatballs, Gate Halal Couscous \| CONTAINS:/.test(t)), r7.sheet.rows.filter((t) => /Halal|Meatballs/.test(t)));

  const r8 = await page.evaluate(async () => {
    const weekBefore = JSON.stringify(getMenuData()['1'].FRIDAY.dinner_slots);
    openMenuEdit(1, 'FRIDAY', 'dinner');
    doorJustOnPickDate('2026-12-25');
    await new Promise((r) => setTimeout(r, 50));
    const ev = document.getElementById('mc-event-name'); if (ev) { ev.value = 'Gate Christmas'; ev.dispatchEvent(new Event('input', { bubbles: true })); }
    MEAL_SLOT_STATE.starch = Object.assign({}, MEAL_SLOT_STATE.starch, { lines: { halal: { mode: 'swap', manual: 'Gate Halal Mash', flags: {}, declared: true } } });
    renderSlots(); updateSlotSummary();
    await Promise.race([saveMenuEdit(), new Promise((r) => setTimeout(r, 5000))]); if (mcMenuEditKey) closeMenuEdit(true);
    const entry = loadSpecialMeals()['2026-12-25-dinner'] || null;
    return { entryHalal: entry && entry._meal && entry._meal._halal, sheet: window.__read(1, 'FRIDAY'), weekSame: weekBefore === JSON.stringify(getMenuData()['1'].FRIDAY.dinner_slots) };
  });
  check('8a the special meal halal words name its plate', r8.entryHalal === 'Gate Roast Beef, Gate Halal Mash', r8.entryHalal);
  check('8b on Dec 25 the sheet seats halal residents on that plate', r8.sheet.dated && r8.sheet.seats.R301 === 'halal' && r8.sheet.rows.some((t) => /^Gate Roast Beef, Gate Halal Mash \| CONTAINS:/.test(t)), r8.sheet);
  check('8c the every-week meal is untouched', r8.weekSame, r8.weekSame);

  const r9 = await page.evaluate(() => { const rb = buildRoutingByMealJSON(); const m = (((rb.routing || {})['1'] || {}).MONDAY || {}).dinner || {}; return { halal: m.Halal, comp: m._components || null }; });
  check('9 the routing file counts the halal plate and its own side for that meal', r9.halal === 2 && r9.comp && r9.comp['Gate Halal Couscous'] === 2, r9);

  const r12 = await page.evaluate(async () => {
    openMenuEdit(2, 'MONDAY', 'dinner');
    MEAL_SLOT_STATE.main = { manual: 'Gate Beef Stew, Gate Rice Pilaf, Gate Garden Salad', flags: { hasBeef: true }, declared: true };
    renderSlots(); updateSlotSummary();
    const plan = doorSplitPlan('main'); if (plan) doorSplitApply(plan); renderSlots(); updateSlotSummary();
    const split = !!(MEAL_SLOT_STATE.starch && MEAL_SLOT_STATE.starch.manual);
    const lines = ['starch', 'vegside', 'xtra'].map((id) => (MEAL_SLOT_STATE[id] || {}).lines || null);
    await Promise.race([saveMenuEdit(), new Promise((r) => setTimeout(r, 5000))]); if (mcMenuEditKey) closeMenuEdit(true);
    const m = getMenuData()['2'].MONDAY;
    return { split, lines, halal: m.dinner_halal || '', sheet: window.__read(2, 'MONDAY') };
  });
  check('12 splitting a typed main on a certified meal invents no halal plate', r12.split && !r12.lines.some((l) => l && l.halal) && !r12.halal && r12.sheet.seats.R301 === 'regular', r12);

  const r13 = await page.evaluate(() => { const pd = computePlatingData('dinner', 1, 'SUNDAY'); return { seat: (pd.sections.find((x) => x.residents.some((r) => r.room === 'R301')) || {}).rule, halalDishes: ((pd.plateChecks || {}).halal || {}).dishes || null }; });
  check('13 a main nobody answered, on the halal plate, is named in its CHECK BEFORE SERVING box', r13.seat && r13.seat.key === 'halal' && Array.isArray(r13.halalDishes) && r13.halalDishes.includes('Gate Beef Patty'), r13);
  const r14 = await page.evaluate(() => window.__read(2, 'TUESDAY'));
  check('14 a main named pork on the halal plate is never hidden: the halal plate says PORK', r14.rows.some((t) => /^Gate Pork and Beef Meatballs, Gate Halal Couscous \| CONTAINS:.*PORK/.test(t)), r14.rows.filter((t) => /Meatballs/.test(t)));
  const r15 = await page.evaluate(() => ({ no: window.__read(3, 'MONDAY'), absent: window.__read(3, 'TUESDAY') }));
  check('15a a stored No wins over a main named Halal: halal residents get the halal plate, not the regular plate', r15.no.seats.R301 === 'halal' && r15.no.rows.some((t) => /not named/.test(t)), r15.no.seats);
  check('15b with no stored answer the Halal name still fills it: halal residents eat the regular plate, as before', r15.absent.seats.R301 === 'regular', r15.absent.seats);
  const r16 = await page.evaluate(() => {
    const f = (w, d) => { const pd = computePlatingData('dinner', w, d); return { facts: pd.mealFlags._halalOwnPlateFacts || null, seats: Object.fromEntries(pd.sections.flatMap((s) => s.residents.map((r) => [r.room, s.rule.key]))) }; };
    return { extra: f(1, 'TUESDAY'), swap: f(1, 'MONDAY'), swapRows: window.__read(1, 'MONDAY').rows };
  });
  check('16a facts: a wheat halal extra only, the regular plate halal-suitable', r16.extra.facts && r16.extra.facts.flags.hasGluten === true && r16.extra.facts.replaces === false, r16.extra.facts);
  check('16a a Halal + GF resident keeps the gluten-free regular plate; a plain Halal resident moves', r16.extra.seats.R302 === 'regular' && r16.extra.seats.R301 === 'halal', r16.extra.seats);
  check('16b facts: the swap replaces the regular rice, so the regular plate is not established as halal-suitable', r16.swap.facts && r16.swap.facts.flags.hasGluten === true && r16.swap.facts.replaces === true, r16.swap.facts);
  check('16b neither plate suits the Halal + GF resident: the halal plate, its row naming the restriction', r16.swap.seats.R302 === 'halal' && r16.swapRows.some((t) => /R302/.test(t) && /No gluten/.test(t)), r16.swap.seats);
  const r16cd = await page.evaluate(() => ({ unknown: window.__read(3, 'WEDNESDAY').seats, pork: window.__read(3, 'THURSDAY').seats }));
  check('16c an unanswered halal extra: the Halal + GF resident keeps the regular plate; a plain Halal resident moves', r16cd.unknown.R302 === 'regular' && r16cd.unknown.R301 === 'halal', r16cd.unknown);
  check('16d a pork halal extra: no Halal resident moves onto it', r16cd.pork.R301 === 'regular' && r16cd.pork.R302 === 'regular', r16cd.pork);
  const r16e = await page.evaluate(() => window.__read(3, 'FRIDAY').seats);
  check('16e a pork dish swapped in for a regular side: no Halal resident moves onto it', r16e.R301 === 'regular' && r16e.R302 === 'regular' && r16e.R303 !== 'halal', r16e);
} catch (e) {
  check('the gate ran', false, e && e.stack);
}
check('no page errors', !errors.length, errors);
await browser.close();
const failed = results.filter((r) => !r.pass).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
