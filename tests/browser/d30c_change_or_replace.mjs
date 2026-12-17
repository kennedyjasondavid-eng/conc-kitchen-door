// D30c slice 2b (HOUSE register D30c; Jason, 2026-12-17, rulings index: questions 1 to 3 ruled as leaned): changing a
// meal for one date, or serving a different meal, and reopening a dated meal.
//   1. "Just on <date>" offers "Change this meal" (the default) and "Serve a different meal".
//   2. Serve a different meal takes off what the every-week meal brought and nobody touched: its dishes and links, the
//      plate ticks no dish names, the meal marks (Halal-Certified Meat included), the kitchen plates (the anaphylactic
//      meal included) and the soft plate with its "no soft plate needed" answer. What was entered stays: a new main, an
//      added dish, an allergen ticked by hand, the event name.
//   3. Change this meal gives the untouched boxes back; switching back and forth again and again loses nothing.
//   4. A box emptied on purpose stays empty in both modes.
//   5. Saved as a different meal, the dated meal holds nothing of the every-week meal; Save asks nothing about the
//      every-week allergens or marks coming off; the every-week meal is unchanged.
//   6. A saved dated meal opens as itself (from its week grid cell, after Save, and from its date), with no mode choice,
//      "Open the every-week meal", and More offering the every-week meal on that date.
//   7. Save changes it in place: one entry, the every-week meal unchanged.
//   8. Taking the event name off moves it whole to the one-date changes, and back; never in both.
//   9. A save that fails on this computer changes nothing: the meal is not lost and not in both stores.
//  10. Another date copies it: the line says so before Save, the copy is the whole saved meal (not the other date own
//      dishes), and the first date stays as saved.
//  11. Picking a date that holds another dated meal opens that meal; work for another date never writes over it.
//  12. Changing the date of a new one-date meal carries what was entered, and the other date own meal fills the rest; an
//      emptied box and a mark taken off stay with the dish they were about. In Serve a different meal the other date
//      meal is cleared too.
//  13. Back to Every week from Serve a different meal brings the every-week meal back.
//  14. More: Serve the every-week meal on <date> takes the dated meal off its date.
//  15. An older dated meal held only as words opens with its words; an older one-date change saved whole keeps a halal
//      main held only in its field when it is saved again in place.
// Invented menu and dates only; nothing is sent; no resident list. Authored to fail on main 1144fc0.
import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
const req = createRequire(import.meta.url);
let pw; try { pw = req('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass ? ' ' + String(JSON.stringify(detail === undefined ? null : detail)).slice(0, 900) : '')); };

// ── the invented menu ──────────────────────────────────────────────────────────────────────────────────────────────
const menu = {};
for (const w of [1, 2, 3, 4]) { menu[w] = {}; for (const d of ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']) {
  const day = menu[w][d] = {}; for (const p of ['breakfast', 'lunch', 'dinner']) Object.assign(day, { [p]: 'Plain Rice', [p + '_mainItem']: 'Plain Rice', [p + '_sides']: '', [p + '_veg']: 'Plain Rice', [p + '_flags']: {}, [p + '_altMealsNone']: true });
} }
// Wk1 FRI (Dec 25): the Adobo, spicy, a plate tick no dish names (Coconut), an anaphylactic meal and a gluten-free plate.
Object.assign(menu[1].FRIDAY, { dinner: 'Gate Pork Adobo, Gate Rice', dinner_mainItem: 'Gate Pork Adobo', dinner_sides: 'Gate Rice', dinner_veg: 'Gate Tofu Adobo, Gate Rice',
  dinner_halal: 'Gate Halal Chicken Adobo', dinner_mainAlt: 'Gate Halal Chicken Adobo', dinner_flags: { hasPork: true, hasSoy: true, isSpicy: true, hasCoconut: true },
  dinner_anaphAlt: 'Gate Plain Chicken Leg', dinner_gfAlt: 'Gate GF Adobo', dinner_altMealsNone: true,
  dinner_slots: { main: { manual: 'Gate Pork Adobo', flags: { hasPork: true, hasSoy: true }, declared: true }, starch: { manual: 'Gate Rice', flags: {}, declared: true },
    mainalt: { manual: 'Gate Halal Chicken Adobo', flags: { hasChicken: true, hasSoy: true }, declared: true },
    veganalt: { manual: 'Gate Tofu Adobo', flags: { hasSoy: true }, declared: true },
    platextras: { items: [{ manual: 'Gate Pickled Papaya', flags: {}, declared: true }] }, plate: { flags: { hasCoconut: true } } } });
// Wk1 SAT (Dec 26): a certified chicken curry with its own anaphylactic meal.
Object.assign(menu[1].SATURDAY, { dinner: 'Gate Chicken Curry, Gate Naan', dinner_mainItem: 'Gate Chicken Curry', dinner_sides: 'Gate Naan', dinner_veg: 'Gate Chickpea Curry',
  dinner_flags: { hasChicken: true, halalCertifiedMeat: true, hasGluten: true }, dinner_anaphAlt: 'Gate Plain Fish', dinner_altMealsNone: true,
  dinner_slots: { main: { manual: 'Gate Chicken Curry', flags: { hasChicken: true }, declared: true }, starch: { manual: 'Gate Naan', flags: { hasGluten: true }, declared: true },
    veganalt: { manual: 'Gate Chickpea Curry', flags: {}, declared: true } } });
// Wk3 MON (Jan 4) and TUE (Jan 5): two meals for the date change.
Object.assign(menu[3].MONDAY, { dinner: 'Gate Pork Chop, Gate Mash', dinner_mainItem: 'Gate Pork Chop', dinner_sides: 'Gate Mash', dinner_veg: 'Gate Bean Chop',
  dinner_halal: 'Gate Halal Lamb Chop', dinner_mainAlt: 'Gate Halal Lamb Chop', dinner_flags: { hasPork: true, isSpicy: true }, dinner_altMealsNone: true,
  dinner_slots: { main: { manual: 'Gate Pork Chop', flags: { hasPork: true }, declared: true }, starch: { manual: 'Gate Mash', flags: {}, declared: true },
    mainalt: { manual: 'Gate Halal Lamb Chop', flags: {}, declared: true }, veganalt: { manual: 'Gate Bean Chop', flags: {}, declared: true } } });
Object.assign(menu[3].TUESDAY, { dinner: 'Gate Pork Stew, Gate Bread', dinner_mainItem: 'Gate Pork Stew', dinner_sides: 'Gate Bread', dinner_veg: 'Gate Lentil Stew',
  dinner_halal: 'Gate Halal Beef Stew', dinner_mainAlt: 'Gate Halal Beef Stew', dinner_flags: { hasPork: true, isSpicy: true, hasGluten: true }, dinner_anaphAlt: 'Gate Plain Turkey', dinner_altMealsNone: true,
  dinner_slots: { main: { manual: 'Gate Pork Stew', flags: { hasPork: true }, declared: true }, starch: { manual: 'Gate Bread', flags: { hasGluten: true }, declared: true },
    mainalt: { manual: 'Gate Halal Beef Stew', flags: { hasBeef: true }, declared: true }, veganalt: { manual: 'Gate Lentil Stew', flags: {}, declared: true } } });
const EVERY_WEEK = JSON.stringify(menu[1].FRIDAY);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
page.on('pageerror', (e) => errors.push(e.message));
page.on('dialog', async (d) => { await d.accept(); });
await page.clock.install({ time: new Date('2026-12-17T10:00:00') });
await page.route(/^https?:/, (r) => r.abort());
await page.addInitScript(({ m }) => {
  if (sessionStorage.getItem('_d30c2b')) return; sessionStorage.setItem('_d30c2b', '1');
  localStorage.clear(); localStorage.setItem('concUploadedMenu', JSON.stringify(m)); localStorage.setItem('concMenuBase', '{}');
  localStorage.setItem('concAltFlagSweepV1', 'done'); localStorage.setItem('concFirstRunDone', '1'); localStorage.setItem('concOperatorName', 'QA');
  localStorage.setItem('concMealSwaps', '{}'); localStorage.setItem('concSpecialMeals', '{}');
  window.Chart = function () { return { destroy() {}, update() {} }; };
}, { m: menu });
await page.goto(pathToFileURL(source).href);
await page.waitForFunction(() => typeof openMenuEdit === 'function' && typeof saveMenuEdit === 'function' && typeof doorJustOnTarget === 'function');
await page.evaluate(() => {
  window.publishAndSync = () => {}; window.showToast = () => {}; showScreen('menu-config');
  window.__asks = []; window.__answer = () => true;
  window.doorAsk = async (q) => { window.__asks.push(JSON.parse(JSON.stringify(q))); return window.__answer(q); };
  // The halal question for a meat main with no halal dish is answered: not halal-certified.
  new MutationObserver(() => { const y = document.getElementById('_halal-no'); if (y) { window.__halalAsked = (window.__halalAsked || 0) + 1; y.click(); } }).observe(document.body, { childList: true, subtree: true });
  window.__save = async () => Promise.race([saveMenuEdit(), new Promise((r) => setTimeout(() => r('timeout'), 8000))]);
  window.__meal = (w, d) => JSON.parse(JSON.stringify((getMenuData()[String(w)] || {})[d] || {}));
  const txt = (s) => s ? String(s.displayText || s.recipeName || s.manual || (s.items || []).map((i) => i.manual || i.recipeName).join(', ')) : '';
  window.__ed = () => {
    const grid = {}; document.querySelectorAll('#mc-edit-flag-grid input[type="checkbox"][id^="mc-edit-flag-"]').forEach((cb) => { grid[cb.id.slice(13)] = cb.checked; });
    const slots = {}; Object.keys(MEAL_SLOT_STATE).forEach((k) => { if (MEAL_SLOT_STATE[k]) slots[k] = txt(MEAL_SLOT_STATE[k]); });
    return { key: mcMenuEditKey, when: _doorSaveWhen, date: _doorJustOnDate, mode: typeof _doorDateMode === 'undefined' ? null : _doorDateMode, dated: typeof _doorDatedOpen !== 'undefined' && _doorDatedOpen ? _doorDatedOpen.key : null, event: _doorEventName,
      slots, kalt: doorKitchenAltInputValues(), none: ALT_MEALS_NONE, grid,
      row: (document.getElementById('mc-when-choice') || {}).textContent || '',
      modeRow: !!document.querySelector('#mc-when-choice .door-date-mode'), everyWeekBtn: !!document.querySelector('#mc-when-choice .door-when-everyweek'),
      more: (() => { const b = document.getElementById('mc-menu-dated-back-btn'); return b && b.style.display !== 'none' ? b.textContent : ''; })() };
  };
  window.__stores = () => ({ s: JSON.parse(localStorage.getItem('concSpecialMeals') || '{}'), w: JSON.parse(localStorage.getItem('concMealSwaps') || '{}') });
});

try {
  // 1 ── Just on Dec 25 offers the choice; Change this meal is the default
  const r1 = await page.evaluate(() => {
    openMenuEdit(1, 'FRIDAY', 'dinner'); doorJustOnPickDate('2026-12-25');
    return window.__ed();
  });
  check('1a Just on Fri Dec 25 shows Change this meal and Serve a different meal', r1.modeRow && /Change this meal/.test(r1.row) && /Serve a different meal/.test(r1.row), r1.row);
  check('1b Change this meal is the default: the every-week dishes are in the boxes', r1.mode === 'change' && r1.slots.main === 'Gate Pork Adobo' && r1.slots.mainalt === 'Gate Halal Chicken Adobo' && r1.kalt.anaphAlt === 'Gate Plain Chicken Leg', r1);

  // 2 ── entered work, then Serve a different meal
  const r2 = await page.evaluate(() => {
    MEAL_SLOT_STATE.main = { manual: 'Gate Roast Turkey', flags: { hasTurkey: true }, declared: true };
    MEAL_SLOT_STATE.xtra = { manual: 'Gate Yule Log', flags: { hasGluten: true, hasDairy: true }, declared: true };
    renderSlots(); updateSlotSummary();
    const cb = document.getElementById('mc-edit-flag-hasSesame'); cb.checked = true; updateSlotSummary();
    doorSetEventName('Gate Christmas Dinner');
    doorSetDateMode('different');
    const out = window.__ed();
    const wc = document.querySelector('.door-what-changes, #mc-what-changes'); out.preview = wc ? wc.textContent : '';
    out.askedOff = (window.__DOOR_ASKED_OFF__ || []).slice();
    out.summary = window.__DOOR_PLATE_SUMMARY__ ? window.__DOOR_PLATE_SUMMARY__.allergenStr || '' : null;
    return out;
  });
  check('2f the preview reads the different meal: Save asks nothing of the every-week ticks, and the plate is the new dishes', r2.askedOff.length === 0 && !/Save will ask about/.test(r2.preview)
    && r2.summary !== null && !/Soy|Coconut|Spicy/i.test(r2.summary), { askedOff: r2.askedOff, summary: r2.summary, preview: r2.preview.slice(0, 400) });
  check('2a the entered main, added dish, hand tick and event name stay', r2.slots.main === 'Gate Roast Turkey' && r2.slots.xtra === 'Gate Yule Log' && r2.grid.hasSesame && r2.event === 'Gate Christmas Dinner', r2);
  check('2b the every-week dishes nobody touched come off (halal, vegan, side, plate item)', !r2.slots.mainalt && !r2.slots.veganalt && !r2.slots.starch && !r2.slots.platextras, r2.slots);
  check('2c the kitchen plates come off, the anaphylactic meal included', r2.kalt.anaphAlt === '' && r2.kalt.gfAlt === '', r2.kalt);
  check('2d the meal marks and the plate tick no dish names come off; "no soft plate needed" is asked again', !r2.grid.isSpicy && !r2.grid.hasCoconut && r2.none === false, { grid: r2.grid, none: r2.none });
  check('2e Serve a different meal is pressed', r2.mode === 'different' && /Serve a different meal/.test(r2.row), r2.mode);

  // 3 ── back and forth, again and again
  const r3 = await page.evaluate(() => {
    doorSetDateMode('change'); const back = window.__ed();
    doorSetDateMode('different'); const diff2 = window.__ed();
    doorSetDateMode('change'); const back2 = window.__ed();
    doorSetDateMode('different'); const diff3 = window.__ed();
    return { back, diff2, back2, diff3 };
  });
  const same = (a, b) => JSON.stringify([a.slots, a.kalt, a.grid, a.none, a.event]) === JSON.stringify([b.slots, b.kalt, b.grid, b.none, b.event]);
  check('3a Change this meal gives the untouched boxes back and keeps the entered work', r3.back.slots.mainalt === 'Gate Halal Chicken Adobo' && r3.back.slots.starch === 'Gate Rice' && r3.back.slots.platextras === 'Gate Pickled Papaya'
    && r3.back.kalt.anaphAlt === 'Gate Plain Chicken Leg' && r3.back.grid.isSpicy && r3.back.grid.hasCoconut && r3.back.none === true
    && r3.back.slots.main === 'Gate Roast Turkey' && r3.back.slots.xtra === 'Gate Yule Log' && r3.back.grid.hasSesame, r3.back);
  check('3b switching again and again lands on the same two states', same(r3.back, r3.back2) && same(r2, r3.diff2) && same(r2, r3.diff3), { back: r3.back.slots, back2: r3.back2.slots, diff2: r3.diff2.slots });

  // 4 ── a box emptied on purpose stays empty in both modes
  const r4 = await page.evaluate(() => {
    doorSetDateMode('change'); slotClear('veganalt'); const cleared = window.__ed();
    doorSetDateMode('different'); doorSetDateMode('change');
    return { cleared, after: window.__ed() };
  });
  check('4 the vegan dish emptied on purpose stays empty after Different and back', !r4.cleared.slots.veganalt && !r4.after.slots.veganalt && r4.after.slots.mainalt === 'Gate Halal Chicken Adobo', r4.after.slots);

  // 5 ── save as a different meal
  const r5 = await page.evaluate(async () => {
    doorSetDateMode('different'); window.__asks = []; window.__answer = () => true;
    const ok = await window.__save();
    const st = window.__stores();
    return { halalAsked: window.__halalAsked || 0, ok, entry: st.s['2026-12-25-dinner'] || null, swap: st.w['2026-12-25-dinner'] || null, asks: window.__asks.map((q) => q.title), every: JSON.stringify(window.__meal(1, 'FRIDAY')), ed: window.__ed() };
  });
  const m5 = r5.entry && r5.entry._meal ? r5.entry._meal : {};
  const m5s = JSON.stringify(m5);
  check('5a saved as a special meal for Dec 25, not as a one-date change', r5.ok === true && !!r5.entry && !r5.swap && r5.entry.eventName === 'Gate Christmas Dinner', r5);
  check('5b the dated meal holds none of the every-week dishes or plates', !/Adobo|Pickled Papaya|Gate Rice|Plain Chicken Leg|GF Adobo/.test(m5s) && /Gate Roast Turkey/.test(m5s) && /Gate Yule Log/.test(m5s), m5);
  check('5c no every-week mark or plate tick (Spicy, Carb-swap, Coconut, Soy); the hand tick kept', !(m5._flags || {}).isSpicy && !(m5._flags || {}).isCarb && !(m5._flags || {}).hasCoconut && !(m5._flags || {}).hasSoy && (m5._flags || {}).hasSesame === true, m5._flags);
  check('5c2 the soft plate question was asked again, once, for the new meal', r5.asks.filter((t) => /soft or plain/i.test(t)).length === 1, r5.asks);
  check('5f the protections run on the new dishes: the halal question asks about the turkey, and the unnamed halal plate is said', r5.halalAsked >= 1 && r5.asks.some((t) => /What do halal residents get/.test(t)), { halal: r5.halalAsked, asks: r5.asks });
  check('5d Save asked nothing about the every-week allergens or marks coming off', !r5.asks.some((t) => /off the meal/i.test(t)), r5.asks);
  check('5e the every-week meal is unchanged', JSON.parse(r5.every).dinner === menu[1].FRIDAY.dinner && JSON.parse(r5.every).dinner_mainAlt === menu[1].FRIDAY.dinner_mainAlt, r5.every.slice(0, 300));

  // 6 ── reopening
  check('6a after Save the dated meal stays open as itself, with no mode choice', r5.ed.dated === '2026-12-25-dinner' && r5.ed.slots.main === 'Gate Roast Turkey' && !r5.ed.slots.mainalt && !r5.ed.modeRow, r5.ed);
  check('6b it offers Open the every-week meal, and More the every-week meal on its date', r5.ed.everyWeekBtn && /Serve the every-week meal on .*Dec.* 25/.test(r5.ed.more), { more: r5.ed.more, row: r5.ed.row });
  const r6 = await page.evaluate(() => {
    closeMenuEdit(true);
    mcWeek = 1; renderMenuConfig();
    const td = document.querySelector('#mc-grid-body td[data-mc-slot="1-FRIDAY-dinner"]');
    const shows = td ? td.textContent : '';
    if (td) td.click();
    const fromGrid = window.__ed();
    closeMenuEdit(true);
    openMenuEdit(1, 'FRIDAY', 'dinner'); doorJustOnPickDate('2026-12-25');
    return { shows, fromGrid, fromDate: window.__ed() };
  });
  check('6c the grid cell that shows the dated meal opens it as itself', /Gate Roast Turkey/.test(r6.shows) && r6.fromGrid.dated === '2026-12-25-dinner' && r6.fromGrid.slots.main === 'Gate Roast Turkey', { shows: r6.shows.slice(0, 200), ed: r6.fromGrid });
  check('6d picking its date opens it as itself', r6.fromDate.dated === '2026-12-25-dinner' && r6.fromDate.slots.main === 'Gate Roast Turkey' && r6.fromDate.event === 'Gate Christmas Dinner', r6.fromDate);

  // 7 ── edit in place
  const r7 = await page.evaluate(async () => {
    const before = window.__stores().s['2026-12-25-dinner'];
    MEAL_SLOT_STATE.xtra = { manual: 'Gate Trifle', flags: { hasDairy: true, hasEgg: true }, declared: true }; renderSlots(); updateSlotSummary();
    const ok = await window.__save();
    const st = window.__stores();
    return { ok, before, after: st.s['2026-12-25-dinner'], keys: Object.keys(st.s).concat(Object.keys(st.w)), every: window.__meal(1, 'FRIDAY').dinner };
  });
  check('7a Save changes the Dec 25 meal in place: one entry, the new dish in it', r7.ok === true && /Gate Trifle/.test(JSON.stringify(r7.after._meal)) && !/Yule Log/.test(JSON.stringify(r7.after._meal)) && r7.keys.length === 1, r7.keys);
  check('7b the every-week meal is still the Adobo', r7.every === menu[1].FRIDAY.dinner, r7.every);

  // 8 ── the event name off and on: moved whole
  const r8 = await page.evaluate(async () => {
    const was = window.__stores().s['2026-12-25-dinner'];
    doorSetEventName(''); const ok1 = await window.__save(); const a = window.__stores();
    doorSetEventName('Gate Christmas Dinner'); const ok2 = await window.__save(); const b = window.__stores();
    return { ok1, ok2, was, a, b, removed: REMOVED_SPECIAL_KEYS.has('2026-12-25-dinner') };
  });
  // The meal itself: its dishes, its ticks, its plates and its soft answer (a reopen may move a meal tick into the plate box).
  const on = (f) => Object.keys(f || {}).filter((k) => f[k] === true).sort();
  const parts = (e) => e && e._meal ? JSON.stringify([e.specialName, (e._meal._slots || {}).main, (e._meal._slots || {}).xtra, on(e._meal._flags), e._meal._anaphAlt || '', e._meal._gfAlt || '', e._meal._altMeals || [], !!e._meal._altMealsNone, e._meal._mainAlt || '']) : null;
  check('8a without the event name it is a one-date change, whole, and not a special meal', r8.ok1 === true && !r8.a.s['2026-12-25-dinner'] && parts(r8.a.w['2026-12-25-dinner']) === parts(r8.was), { a: Object.keys(r8.a.s).concat(Object.keys(r8.a.w)) });
  const r8c = await page.evaluate(async (was) => {
    // The files as published before each move, merged back in (another computer, or the next sync): never brought back.
    doorApplyRemoteSpecials({ '2026-12-25-dinner': was }, null);
    const sAfter = !!loadSpecialMeals()['2026-12-25-dinner'], wAfter = !!loadMealSwaps()['2026-12-25-dinner'];
    return { sAfter, wAfter };
  }, r8.was);
  check('8c after the moves, merging the older published special meal back in leaves one copy, as a special meal', r8c.sAfter && !r8c.wAfter, r8c);
  const r8d = await page.evaluate(async () => {
    // A one-date change saved on a computer whose clock is ahead (createdAt after this computer now) moved to a special.
    closeMenuEdit(true);
    const w = loadMealSwaps(); const old = { specialName: 'Gate Fast Clock Meal', veg: '', allergens: [], _flagsRaw: {}, createdAt: '2026-12-18T09:00:00.000Z', _oneDate: true,
      _meal: { '': 'Gate Fast Clock Meal', _flags: {}, _slots: { main: { manual: 'Gate Fast Clock Meal', flags: {}, declared: true } } } };
    w['2026-12-30-dinner'] = old; saveMealSwaps(w, true);
    doorOpenDatedMeal('2026-12-30-dinner'); doorSetEventName('Gate New Year Eve'); const ok = await window.__save();
    doorApplyRemoteSwaps({ '2026-12-30-dinner': old }, null);
    const stamp = REVERTED_SWAP_KEYS.toPublished()['2026-12-30-dinner'];
    return { ok, special: !!loadSpecialMeals()['2026-12-30-dinner'], swapBack: !!loadMealSwaps()['2026-12-30-dinner'], stamp };
  });
  check('8d a move from a one-date change saved under a faster clock is stamped after it: the old copy never comes back', r8d.ok === true && r8d.special && !r8d.swapBack && r8d.stamp > '2026-12-18T09:00:00.000Z', r8d);
  check('8b with it again it is a special meal, whole, and not a one-date change', r8.ok2 === true && !r8.b.w['2026-12-25-dinner'] && parts(r8.b.s['2026-12-25-dinner']) === parts(r8.was), { b: Object.keys(r8.b.s).concat(Object.keys(r8.b.w)) });

  // 9 ── a save that fails changes nothing
  const r9 = await page.evaluate(async () => {
    closeMenuEdit(true); doorOpenDatedMeal('2026-12-25-dinner');
    const before = JSON.stringify(window.__stores()), marksBefore = JSON.stringify([REMOVED_SPECIAL_KEYS.toPublished(), REVERTED_SWAP_KEYS.toPublished()]);
    window.doorDatedSaveFault = () => { throw new Error('gate: storage full'); };
    doorSetEventName(''); const ok = await window.__save();
    delete window.doorDatedSaveFault;
    const after = JSON.stringify(window.__stores());
    const marksSame = marksBefore === JSON.stringify([REMOVED_SPECIAL_KEYS.toPublished(), REVERTED_SWAP_KEYS.toPublished()]);
    return { ok, marksSame, same: before === after, open: mcMenuEditKey, dated: _doorDatedOpen && _doorDatedOpen.key };
  });
  check('9 a failed move changes nothing: the meal is kept, in one store, its removal lists as they were, and still open', r9.ok === false && r9.same && r9.marksSame && r9.dated === '2026-12-25-dinner', r9);

  // 10 ── another date copies it
  const r10 = await page.evaluate(async () => {
    doorSetEventName('Gate Christmas Dinner');
    doorJustOnPickDate('2026-12-26');
    const ed = window.__ed();
    const ok = await window.__save();
    const st = window.__stores();
    return { ed, ok, d25: st.s['2026-12-25-dinner'], d26: st.s['2026-12-26-dinner'] || st.w['2026-12-26-dinner'] || null, satEvery: window.__meal(1, 'SATURDAY').dinner };
  });
  check('10a the line says it is a copy before Save', /Copying to .*Dec.* 26\. .*Dec.* 25 will stay as saved\./.test(r10.ed.row), r10.ed.row);
  check('10b the copy is the saved meal, not the Saturday curry or its plates', r10.ed.slots.main === 'Gate Roast Turkey' && r10.ed.slots.xtra === 'Gate Trifle' && r10.ed.kalt.anaphAlt === '' && !/Curry|Naan/.test(JSON.stringify(r10.ed.slots)), r10.ed);
  check('10c saved to Dec 26; Dec 25 stays as saved; Saturday every week unchanged', r10.ok === true && /Gate Trifle/.test(JSON.stringify((r10.d26 || {})._meal)) && /Gate Trifle/.test(JSON.stringify(r10.d25._meal)) && r10.satEvery === menu[1].SATURDAY.dinner,
    { d26: !!r10.d26, sat: r10.satEvery });

  const r10e = await page.evaluate(() => {
    // Recheck fold (P3): from a copy on another slot back to the saved date, the meal is itself again.
    closeMenuEdit(true); doorOpenDatedMeal('2026-12-25-dinner'); doorJustOnPickDate('2026-12-27'); const away = window.__ed();
    const ctxAway = document.getElementById('mc-menu-edit-context').textContent;
    doorJustOnPickDate('2026-12-25'); const home = window.__ed();
    return { away: { more: away.more, row: away.row, ctx: ctxAway }, home: { key: home.key, more: home.more, ctx: document.getElementById('mc-menu-edit-context').textContent, row: home.row } };
  });
  check('10e back on its own date the copy is the saved meal again: its heading, More and the in-place line', /a copy of/.test(r10e.away.ctx) && !r10e.away.more && r10e.home.key === '1-FRIDAY-dinner'
    && /Dec.* 25 only/.test(r10e.home.ctx) && /Serve the every-week meal on/.test(r10e.home.more) && /Save changes it on/.test(r10e.home.row), r10e);
  // 11 ── a date holding another dated meal is opened, never written over
  const r11 = await page.evaluate(async () => {
    closeMenuEdit(true);
    const before = JSON.stringify(window.__stores().s['2026-12-25-dinner']);
    openMenuEdit(1, 'FRIDAY', 'dinner'); doorSetSaveWhen('date');   // the next Friday is Dec 25, which holds the special meal
    const refused = doorJustOnTarget(mcMenuEditKey).refused || '';
    openMenuEdit(2, 'TUESDAY', 'dinner'); doorJustOnPickDate('2026-12-29');
    MEAL_SLOT_STATE.main = { manual: 'Gate Party Pizza', flags: { hasGluten: true, hasDairy: true }, declared: true }; renderSlots(); updateSlotSummary();
    window.__answer = () => true;   // Save changes at the leave question: the draft is saved to its own date
    doorJustOnPickDate('2026-12-25');
    await new Promise((r) => setTimeout(r, 2500));
    const ed = window.__ed();
    window.__answer = () => true;
    return { refused, ed, same: before === JSON.stringify(window.__stores().s['2026-12-25-dinner']), d29: window.__stores().w['2026-12-29-dinner'] || null };
  });
  check('11a a new one-date change for a date that holds a special meal is refused, saying how to open it', /already set/.test(r11.refused) && /Pick that date to open it/.test(r11.refused), r11.refused);
  check('11b picking that date opens the saved meal; the work typed for Dec 29 is saved to Dec 29, never over Dec 25', r11.ed.dated === '2026-12-25-dinner' && r11.ed.slots.main === 'Gate Roast Turkey' && r11.same
    && !!r11.d29 && /Gate Party Pizza/.test(JSON.stringify(r11.d29._meal || {})), { ed: r11.ed.dated, same: r11.same, d29: r11.d29 && r11.d29.specialName });

  // 12 ── a new one-date meal changes date: what was entered goes, the other date own meal fills the rest
  const r12 = await page.evaluate(() => {
    closeMenuEdit(true);
    openMenuEdit(3, 'MONDAY', 'dinner'); doorJustOnPickDate('2027-01-04');
    MEAL_SLOT_STATE.main = { manual: 'Gate Party Lasagna', flags: { hasGluten: true, hasDairy: true }, declared: true };
    renderSlots(); updateSlotSummary();
    slotClear('mainalt');
    const s = document.getElementById('mc-edit-flag-hasSesame'); s.checked = true;
    const sp = document.getElementById('mc-edit-flag-isSpicy'); sp.checked = false; updateSlotSummary();
    doorJustOnPickDate('2027-01-05');
    const change = window.__ed();
    closeMenuEdit(true);
    openMenuEdit(3, 'MONDAY', 'dinner'); doorJustOnPickDate('2027-01-04');
    MEAL_SLOT_STATE.main = { manual: 'Gate Party Lasagna', flags: { hasGluten: true, hasDairy: true }, declared: true }; renderSlots(); updateSlotSummary();
    doorSetDateMode('different');
    doorJustOnPickDate('2027-01-05');
    const diff = window.__ed();
    return { change, diff };
  });
  check('12a Change: the entered main and hand tick go to Jan 5; Tuesday own halal dish, plates and mark fill the rest', r12.change.key === '3-TUESDAY-dinner' && r12.change.slots.main === 'Gate Party Lasagna' && r12.change.grid.hasSesame
    && r12.change.slots.mainalt === 'Gate Halal Beef Stew' && r12.change.kalt.anaphAlt === 'Gate Plain Turkey' && r12.change.grid.isSpicy && r12.change.slots.starch === 'Gate Bread' && /carried/.test(r12.change.row), r12.change);
  check('12b Different stays different on Jan 5: Tuesday own dishes, plates and marks are cleared too', r12.diff.mode === 'different' && r12.diff.slots.main === 'Gate Party Lasagna'
    && !r12.diff.slots.mainalt && !r12.diff.slots.starch && r12.diff.kalt.anaphAlt === '' && !r12.diff.grid.isSpicy, r12.diff);

  // 2i–2k, 12d (Jason, 2026-12-17) ── ticks a typed dish kept from the dish it replaced are the every-week dish's
  const r2i = await page.evaluate(() => {
    const on = (x) => Object.keys((x && x.flags) || {}).filter((k) => x.flags[k] === true).sort();
    const begin = () => { closeMenuEdit(true); openMenuEdit(1, 'FRIDAY', 'dinner'); doorJustOnPickDate('2027-01-22'); };
    begin(); slotAutoSave('main', 'Gate Roast Turkey', 'enter'); const typed = on(MEAL_SLOT_STATE.main), carriedMark = MEAL_SLOT_STATE.main._carried === true;
    doorSetDateMode('different'); const a = on(MEAL_SLOT_STATE.main), aMark = !!MEAL_SLOT_STATE.main._carried;
    doorSetDateMode('change'); const back = on(MEAL_SLOT_STATE.main), backMark = MEAL_SLOT_STATE.main._carried === true;
    begin(); doorSetDateMode('different'); slotAutoSave('main', 'Gate Roast Turkey', 'enter'); const b = on(MEAL_SLOT_STATE.main);
    begin(); slotAutoSave('main', 'Gate Roast Turkey', 'enter'); MEAL_SLOT_STATE.main.declared = true; delete MEAL_SLOT_STATE.main._carried; delete MEAL_SLOT_STATE.main._carriedTicks; /* as doorDishConfirmYes does */ doorSetDateMode('different'); const confirmed = on(MEAL_SLOT_STATE.main);
    // Review fold (P1): ticked by hand through the box's own allergen button, the way staff tick it.
    begin(); slotAutoSave('main', 'Gate Roast Turkey', 'enter'); slotToggleFlag('main', 'hasMustard');
    doorSetDateMode('different'); const hand = on(MEAL_SLOT_STATE.main), handDeclared = MEAL_SLOT_STATE.main.declared === true;
    doorSetDateMode('change'); const handBack = on(MEAL_SLOT_STATE.main);
    // Recheck folds: pressing one tick while carried ones remain does not answer the dish; once they are off it does, as
    // pressing it on a dish typed after switching does (P1). A tick pressed again after they came off survives a round
    // trip (P2).
    begin(); slotAutoSave('main', 'Gate Roast Turkey', 'enter'); slotToggleFlag('main', 'hasMustard');
    const pressedChange = { declared: MEAL_SLOT_STATE.main.declared === true, unanswered: doorTypedDishUnanswered(MEAL_SLOT_STATE.main, 'main') };
    doorSetDateMode('different'); const pressedDiff = { ticks: on(MEAL_SLOT_STATE.main), declared: MEAL_SLOT_STATE.main.declared === true };
    begin(); doorSetDateMode('different'); slotAutoSave('main', 'Gate Roast Turkey', 'enter'); slotToggleFlag('main', 'hasMustard');
    const pressedFirst = { ticks: on(MEAL_SLOT_STATE.main), declared: MEAL_SLOT_STATE.main.declared === true };
    begin(); slotAutoSave('main', 'Gate Roast Turkey', 'enter'); doorSetDateMode('different'); slotToggleFlag('main', 'hasSoy');
    doorSetDateMode('change'); const retickChange = { ticks: on(MEAL_SLOT_STATE.main), unanswered: doorTypedDishUnanswered(MEAL_SLOT_STATE.main, 'main') };
    doorSetDateMode('different'); const retick = on(MEAL_SLOT_STATE.main);
    // Third recheck (P1): nothing pressed, Different, Change, Different: still not answered.
    begin(); slotAutoSave('main', 'Gate Roast Turkey', 'enter'); doorSetDateMode('different'); doorSetDateMode('change'); doorSetDateMode('different');
    const untouchedRound = { ticks: on(MEAL_SLOT_STATE.main), unanswered: doorTypedDishUnanswered(MEAL_SLOT_STATE.main, 'main'), declared: MEAL_SLOT_STATE.main.declared === true };
    // Review fold (P2): held words typed, switched, then entered: the same box as switching first.
    begin(); SLOT_OFFERED.main = ['Gate Roast Turkey Crown']; slotAutoSave('main', 'Gate Roast Turkey');
    doorSetDateMode('different'); slotAutoSave('main', 'Gate Roast Turkey', 'enter'); const held = on(MEAL_SLOT_STATE.main);
    closeMenuEdit(true); openMenuEdit(3, 'MONDAY', 'dinner'); doorJustOnPickDate('2027-01-04'); slotAutoSave('main', 'Gate Party Lasagna', 'enter'); const before = on(MEAL_SLOT_STATE.main);
    doorJustOnPickDate('2027-01-05'); const moved = { main: (MEAL_SLOT_STATE.main || {}).manual, ticks: on(MEAL_SLOT_STATE.main) };
    closeMenuEdit(true);
    return { typed, carriedMark, a, aMark, back, backMark, b, confirmed, hand, handDeclared, handBack, held, before, moved, pressedChange, pressedDiff, pressedFirst, retick, retickChange, untouchedRound };
  });
  check('2i the ticks a typed main kept from the Adobo come off in Serve a different meal; both orders give the same box; Change puts them back',
    r2i.carriedMark && r2i.typed.includes('hasSoy') && !r2i.a.includes('hasSoy') && !r2i.aMark && JSON.stringify(r2i.a) === JSON.stringify(r2i.b) && r2i.back.includes('hasSoy') && r2i.backMark, r2i);
  check('2j a typed dish someone confirmed keeps its ticks', r2i.confirmed.includes('hasSoy'), r2i.confirmed);
  check('2k a tick pressed on the typed dish stays and the kept ones still go (pressing one never confirms the rest); Change puts them back',
    r2i.hand.includes('hasMustard') && !r2i.hand.includes('hasSoy') && !r2i.hand.includes('hasPork') && r2i.handBack.includes('hasSoy') && r2i.handBack.includes('hasMustard'), { hand: r2i.hand, back: r2i.handBack });
  check('2m pressing one tick while carried ones remain leaves the dish not answered; once they are off it is answered, the same as pressing it after switching',
    !r2i.pressedChange.declared && r2i.pressedChange.unanswered && JSON.stringify(r2i.pressedDiff) === JSON.stringify(r2i.pressedFirst) && r2i.pressedFirst.declared, { c: r2i.pressedChange, d: r2i.pressedDiff, f: r2i.pressedFirst });
  check('2n a tick pressed again after the carried ones came off survives Change and back', r2i.retick.includes('hasSoy'), r2i.retick);
  check('2p with nothing pressed, Different, Change and Different again leave the dish not answered', r2i.untouchedRound.unanswered && !r2i.untouchedRound.declared && r2i.untouchedRound.ticks.length === 0, r2i.untouchedRound);
  check('2o back in Change, with the carried Pork on it again, the dish reads not answered (carried ticks never read as confirmed)', r2i.retickChange.ticks.includes('hasPork') && r2i.retickChange.unanswered, r2i.retickChange);
  check('2l held words entered after switching give the same box as switching first', JSON.stringify(r2i.held) === JSON.stringify(r2i.b), { held: r2i.held, b: r2i.b });
  check('12d a typed main carried to another date goes without the ticks it kept from its every-week dish', r2i.before.includes('hasPork') && r2i.moved.main === 'Gate Party Lasagna' && !r2i.moved.ticks.includes('hasPork'), { before: r2i.before, moved: r2i.moved });

  // 13 ── back to Every week from Different brings the every-week meal back
  const r13 = await page.evaluate(() => { doorSetSaveWhen('week'); return window.__ed(); });
  check('13 Every week after Serve a different meal shows the every-week meal again, with the entered main', r13.when === 'week' && r13.mode === 'change' && r13.slots.mainalt === 'Gate Halal Beef Stew' && r13.kalt.anaphAlt === 'Gate Plain Turkey' && r13.slots.main === 'Gate Party Lasagna', r13);

  // 12c, 2g (review fold P1-1) ── a meal mark goes with the main it describes
  const r12c = await page.evaluate(() => {
    const tick = (k, v) => { const cb = document.getElementById('mc-edit-flag-' + k); cb.checked = v; updateSlotSummary(); };
    closeMenuEdit(true); openMenuEdit(3, 'MONDAY', 'dinner'); doorJustOnPickDate('2027-01-04');
    tick('halalCertifiedMeat', true); doorJustOnPickDate('2027-01-05');
    const untouched = window.__ed();
    closeMenuEdit(true); openMenuEdit(3, 'MONDAY', 'dinner'); doorJustOnPickDate('2027-01-04');
    MEAL_SLOT_STATE.main = { manual: 'Gate Halal Beef Kebab', flags: { hasBeef: true }, declared: true }; renderSlots(); updateSlotSummary();
    tick('halalCertifiedMeat', true); doorJustOnPickDate('2027-01-05');
    const entered = window.__ed();
    closeMenuEdit(true); openMenuEdit(3, 'MONDAY', 'dinner'); doorJustOnPickDate('2027-01-04');
    tick('halalCertifiedMeat', true); doorSetDateMode('different'); const diff = window.__ed(); doorSetDateMode('change'); const back = window.__ed();
    MEAL_SLOT_STATE.main = { manual: 'Gate Halal Beef Kebab', flags: { hasBeef: true }, declared: true }; renderSlots(); updateSlotSummary();
    doorSetDateMode('different'); const typedThenDiff = window.__ed();
    return { untouched, entered, diff, back, typedThenDiff };
  });
  check('12c a hand-set Halal-Certified mark on an untouched main stays behind when the date changes; with the main entered it goes with it',
    !r12c.untouched.grid.halalCertifiedMeat && r12c.untouched.slots.main === 'Gate Pork Stew' && r12c.entered.grid.halalCertifiedMeat && r12c.entered.slots.main === 'Gate Halal Beef Kebab', { u: r12c.untouched.grid.halalCertifiedMeat, e: r12c.entered.grid.halalCertifiedMeat });
  check('2g Serve a different meal takes a hand mark off with the main it was set against, and Change gives both back',
    !r12c.diff.grid.halalCertifiedMeat && !r12c.diff.slots.main && r12c.back.grid.halalCertifiedMeat && r12c.back.slots.main === 'Gate Pork Chop', { d: r12c.diff.grid.halalCertifiedMeat, b: r12c.back.grid.halalCertifiedMeat });
  check('2h a mark set while an entered main is in the box stays with it in Serve a different meal', r12c.typedThenDiff.grid.halalCertifiedMeat && r12c.typedThenDiff.slots.main === 'Gate Halal Beef Kebab', r12c.typedThenDiff.grid.halalCertifiedMeat);

  // 14 ── More: the every-week meal on Dec 26
  const r14 = await page.evaluate(async () => {
    closeMenuEdit(true);
    doorOpenDatedMeal('2026-12-26-dinner');
    window.__answer = () => true;
    await doorDatedServeEveryWeek();
    const st = window.__stores();
    return { gone: !st.s['2026-12-26-dinner'] && !st.w['2026-12-26-dinner'], d25: !!st.s['2026-12-25-dinner'], ed: window.__ed() };
  });
  check('14 Serve the every-week meal on Dec 26 takes the copy off; Dec 25 stays; the every-week meal opens', r14.gone && r14.d25 && !r14.ed.dated && r14.ed.slots.main === 'Gate Chicken Curry', r14);

  // 15 ── older dated meals
  const r15 = await page.evaluate(async () => {
    closeMenuEdit(true);
    const w = loadMealSwaps();
    w['2026-12-31-dinner'] = { specialName: 'Gate Old Words Meal', veg: 'Gate Old Veg', allergens: ['hasFish'], _flagsRaw: { hasFish: true }, createdAt: '2026-12-01T10:00:00.000Z', notes: 'older' };
    w['2027-01-01-dinner'] = { specialName: 'Gate Pork Roast', veg: 'Gate Veg Roast', allergens: ['hasPork'], _flagsRaw: { hasPork: true }, createdAt: '2026-12-01T10:00:00.000Z', _oneDate: true,
      _meal: { '': 'Gate Pork Roast', _veg: 'Gate Veg Roast', _flags: { hasPork: true }, _mainAlt: 'Gate Halal Old Chicken', _halal: 'Gate Halal Old Chicken',
        _slots: { main: { manual: 'Gate Pork Roast', flags: { hasPork: true }, declared: true }, veganalt: { manual: 'Gate Veg Roast', flags: {}, declared: true } } } };
    saveMealSwaps(w, true);
    doorOpenDatedMeal('2026-12-31-dinner'); const words = window.__ed();
    closeMenuEdit(true);
    doorOpenDatedMeal('2027-01-01-dinner');
    MEAL_SLOT_STATE.xtra = { manual: 'Gate Fruit Cup', flags: {}, declared: true }; renderSlots(); updateSlotSummary();
    const ok = await window.__save();
    return { words, ok, entry: window.__stores().w['2027-01-01-dinner'] };
  });
  check('15a an older dated meal held only as words opens with its words', r15.words.dated === '2026-12-31-dinner' && /Gate Old Words Meal/.test(JSON.stringify(r15.words.slots)), r15.words);
  check('15b an older one-date change saved again in place keeps its halal main held only in its field', r15.ok === true && r15.entry && r15.entry._meal._mainAlt === 'Gate Halal Old Chicken' && /Gate Fruit Cup/.test(JSON.stringify(r15.entry._meal._slots)),
    r15.entry && r15.entry._meal);

  // 14b ── the same for a one-date change: the existing Revert
  const r14b = await page.evaluate(async () => {
    closeMenuEdit(true); doorOpenDatedMeal('2026-12-31-dinner');
    await doorDatedServeEveryWeek();
    return { gone: !loadMealSwaps()['2026-12-31-dinner'], reverted: REVERTED_SWAP_KEYS.has('2026-12-31-dinner'), dated: _doorDatedOpen ? _doorDatedOpen.key : null };
  });
  check('14b Serve the every-week meal on a one-date change reverts it, and the revert is recorded', r14b.gone && r14b.reverted && !r14b.dated, r14b);

  // 16 (review fold P2-1) ── the cook-time check: a saved dated meal own dishes on its date are known; on a copy they are checked
  const r16 = await page.evaluate(() => {
    closeMenuEdit(true);
    const w = loadMealSwaps();
    w['2027-01-06-dinner'] = { specialName: 'Gate Long Braise', veg: '', allergens: [], _flagsRaw: {}, createdAt: '2026-12-10T10:00:00.000Z', _oneDate: true,
      _meal: { '': 'Gate Long Braise', _flags: {}, _slots: { main: { recipeName: 'Gate Long Braise', recipeId: 'gate-r9', flags: {} } } } };
    saveMealSwaps(w, true);
    _doorHubLeads = { state: 'ok', at: Date.now() + 3600000, board: '2026-12-16T10:00:00.000Z', leads: { 'gate-r9': 14 } };
    doorOpenDatedMeal('2027-01-06-dinner');
    const own = doorLeadState(doorJustOnTarget(mcMenuEditKey)).check;
    doorJustOnPickDate('2026-12-23');
    const copy = doorLeadState(doorJustOnTarget(mcMenuEditKey)).check;
    return { own: own && own.late.map((x) => x.dish), copy: copy && copy.late.map((x) => x.dish), key: doorJustOnTarget(mcMenuEditKey).key };
  });
  check('16 on its own date the saved dishes are known; copied to Dec 23 the 14-day braise is late and asked about', r16.own && r16.own.length === 0 && r16.copy && r16.copy.indexOf('Gate Long Braise') >= 0 && r16.key === '2026-12-23-dinner', r16);

  // 17 (Jason, 2026-12-17) ── Undo Last: a true undo for a new one-date change; none after an edit in place
  // The page clock is frozen and a change-log entry's id is the time it was saved, so the clock moves on a minute between
  // saves here (two entries with one id are one entry to the log), as a real kitchen's saves are apart.
  const tick = () => page.clock.fastForward(60000);
  await tick();
  const r17a = await page.evaluate(async () => {
    closeMenuEdit(true); window.__asks = []; window.__answer = () => true;
    openMenuEdit(2, 'MONDAY', 'dinner'); doorJustOnPickDate('2026-12-28');
    MEAL_SLOT_STATE.main = { manual: 'Gate Boxing Day Ham', flags: { hasPork: true }, declared: true }; renderSlots(); updateSlotSummary();
    await window.__save(); closeMenuEdit(true);
    const made = !!loadMealSwaps()['2026-12-28-dinner'];
    await revertLastChange(); const undone = !loadMealSwaps()['2026-12-28-dinner'];
    return { made, undone };
  });
  await tick();
  await page.evaluate(async () => {
    openMenuEdit(2, 'MONDAY', 'dinner'); doorJustOnPickDate('2026-12-28');
    MEAL_SLOT_STATE.main = { manual: 'Gate Boxing Day Ham', flags: { hasPork: true }, declared: true }; renderSlots(); updateSlotSummary();
    await window.__save(); closeMenuEdit(true);
  });
  await tick();
  const r17b = await page.evaluate(async () => {
    doorOpenDatedMeal('2026-12-28-dinner'); MEAL_SLOT_STATE.xtra = { manual: 'Gate Mince Pie', flags: { hasGluten: true }, declared: true }; renderSlots(); updateSlotSummary();
    await window.__save(); closeMenuEdit(true);
    const before = JSON.stringify(loadMealSwaps()['2026-12-28-dinner']); window.__asks = [];
    await revertLastChange();
    return { asked: window.__asks.map((q) => q.title + ': ' + (q.lines || []).join(' ')), kept: JSON.stringify(loadMealSwaps()['2026-12-28-dinner']) === before };
  });
  await tick();
  const r17c = await page.evaluate(async () => {
    doorOpenDatedMeal('2026-12-25-dinner'); MEAL_SLOT_STATE.xtra = { manual: 'Gate Christmas Pudding', flags: { hasGluten: true, hasDairy: true }, declared: true }; renderSlots(); updateSlotSummary();
    await window.__save(); closeMenuEdit(true);
    const sBefore = JSON.stringify(loadSpecialMeals()['2026-12-25-dinner']); window.__asks = [];
    await revertLastChange();
    return { kept: JSON.stringify(loadSpecialMeals()['2026-12-25-dinner']) === sBefore, asked: window.__asks.map((q) => q.title) };
  });
  const r17 = { made: r17a.made, undone: r17a.undone, asked: r17b.asked, kept: r17b.kept, special: r17c };
  check('17a Undo Last still undoes a new one-date change', r17.made && r17.undone, r17);
  check('17c a special meal edited in place: Undo Last says it cannot undo it and changes nothing', r17.special.kept && r17.special.asked.length === 1 && /Can.t undo/.test(r17.special.asked[0]), r17.special);
  check('17b after an edit in place Undo Last says it cannot undo it, names Open and More, and changes nothing', r17.kept && r17.asked.length === 1 && /Can.t undo this change/.test(r17.asked[0]) && /Serve the every-week meal on/.test(r17.asked[0]), r17);
} catch (e) {
  errors.push('gate: ' + (e && e.stack || e));
  check('the scenario ran to the end', false, String(e && e.message || e).slice(0, 200));
}
await browser.close();
const pageErrors = errors.filter((e) => !/Chart|ResizeObserver/.test(e));
check('no page errors', pageErrors.length === 0, pageErrors.slice(0, 3));
const passed = results.filter((r) => r.pass).length;
console.log(passed + '/' + results.length + ' passed');
process.exit(passed === results.length ? 0 : 1);
